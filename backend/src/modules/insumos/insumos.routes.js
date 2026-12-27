const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');
const { ajustarEstoqueInsumo } = require('../../utils/estoqueService');
const { executarComIdempotencia } = require('../../utils/idempotencia');

const router = express.Router();
router.use(autenticar);

const CATEGORIAS = [
  'materia_prima',
  'embalagem_primaria',
  'embalagem_secundaria',
  'acabamento_decorativo',
  'rotulo',
  'erva_seca',
  'corante',
  'outro',
];

const TIPOS_MOVIMENTO_MANUAL = ['entrada_compra', 'ajuste_manual', 'perda_quebra', 'devolucao_correcao'];

// RF03 + RF12 (estoque baixo via query param): listar insumos
router.get(
  '/',
  requerPermissao('insumos.ler'),
  asyncHandler((req, res) => {
    const { categoria, ativo, estoque_baixo } = req.query;
    let sql = 'SELECT * FROM insumos WHERE 1=1';
    const params = [];
    if (categoria) {
      sql += ' AND categoria = ?';
      params.push(categoria);
    }
    if (ativo !== undefined) {
      sql += ' AND ativo = ?';
      params.push(ativo === 'true' || ativo === '1' ? 1 : 0);
    }
    if (estoque_baixo === 'true') {
      sql += ' AND estoque_atual < estoque_minimo';
    }
    sql += ' ORDER BY nome';
    res.json(db.prepare(sql).all(...params));
  })
);

router.get(
  '/:id',
  requerPermissao('insumos.ler'),
  asyncHandler((req, res) => {
    const insumo = db.prepare('SELECT * FROM insumos WHERE id = ?').get(req.params.id);
    if (!insumo) throw new AppError('Insumo nao encontrado.', 404);
    res.json(insumo);
  })
);

router.get(
  '/:id/movimentos',
  requerPermissao('estoque.ler'),
  asyncHandler((req, res) => {
    const movimentos = db
      .prepare('SELECT * FROM movimentos_estoque WHERE insumo_id = ? ORDER BY criado_em DESC, id DESC')
      .all(req.params.id);
    res.json(movimentos);
  })
);

// RF03: cadastrar insumo. Estoque inicial vira um MovimentoEstoque "saldo_inicial".
router.post(
  '/',
  requerPermissao('insumos.escrever'),
  asyncHandler((req, res) => {
    const {
      nome,
      categoria,
      unidade_estoque,
      unidade_uso,
      fator_conversao_uso_para_estoque,
      densidade_g_ml,
      fator_perda,
      custo_unitario,
      estoque_minimo,
      estoque_inicial,
      observacao,
    } = req.body || {};

    if (!nome || !categoria || !unidade_estoque || !unidade_uso) {
      throw new AppError('Informe nome, categoria, unidade_estoque e unidade_uso.', 400);
    }
    if (!CATEGORIAS.includes(categoria)) {
      throw new AppError(`Categoria invalida. Use uma de: ${CATEGORIAS.join(', ')}`, 400);
    }
    const custoInicial = Number(custo_unitario) || 0;
    const estoqueInicial = Number(estoque_inicial) || 0;
    if (estoqueInicial < 0) {
      throw new AppError('estoque_inicial nao pode ser negativo.', 400);
    }

    const criar = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO insumos
            (nome, categoria, unidade_estoque, unidade_uso, fator_conversao_uso_para_estoque,
             densidade_g_ml, fator_perda, custo_unitario, estoque_minimo, estoque_atual, observacao)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
        )
        .run(
          nome,
          categoria,
          unidade_estoque,
          unidade_uso,
          Number(fator_conversao_uso_para_estoque) || 1,
          densidade_g_ml ?? null,
          fator_perda ?? null,
          custoInicial,
          Number(estoque_minimo) || 0,
          observacao ?? null
        );

      const insumoId = info.lastInsertRowid;

      if (estoqueInicial > 0) {
        ajustarEstoqueInsumo(db, {
          insumoId,
          tipo: 'saldo_inicial',
          delta: estoqueInicial,
          motivo: 'Estoque inicial no cadastro do insumo.',
          usuarioId: req.usuario.id,
        });
      }

      return db.prepare('SELECT * FROM insumos WHERE id = ?').get(insumoId);
    });

    res.status(201).json(criar());
  })
);

// Atualiza apenas dados cadastrais (nunca o saldo de estoque diretamente - RF04/RF18).
router.patch(
  '/:id',
  requerPermissao('insumos.escrever'),
  asyncHandler((req, res) => {
    const insumo = db.prepare('SELECT * FROM insumos WHERE id = ?').get(req.params.id);
    if (!insumo) throw new AppError('Insumo nao encontrado.', 404);

    const {
      nome,
      categoria,
      custo_unitario,
      estoque_minimo,
      densidade_g_ml,
      fator_perda,
      fator_conversao_uso_para_estoque,
      observacao,
      ativo,
    } = req.body || {};

    if (categoria && !CATEGORIAS.includes(categoria)) {
      throw new AppError(`Categoria invalida. Use uma de: ${CATEGORIAS.join(', ')}`, 400);
    }

    const custoMudou = custo_unitario !== undefined && Number(custo_unitario) !== insumo.custo_unitario;

    db.prepare(
      `UPDATE insumos SET
        nome = COALESCE(?, nome),
        categoria = COALESCE(?, categoria),
        custo_unitario = COALESCE(?, custo_unitario),
        custo_atualizado_em = CASE WHEN ? THEN datetime('now') ELSE custo_atualizado_em END,
        estoque_minimo = COALESCE(?, estoque_minimo),
        densidade_g_ml = COALESCE(?, densidade_g_ml),
        fator_perda = COALESCE(?, fator_perda),
        fator_conversao_uso_para_estoque = COALESCE(?, fator_conversao_uso_para_estoque),
        observacao = COALESCE(?, observacao),
        ativo = COALESCE(?, ativo),
        atualizado_em = datetime('now')
      WHERE id = ?`
    ).run(
      nome ?? null,
      categoria ?? null,
      custo_unitario === undefined ? null : Number(custo_unitario),
      custoMudou ? 1 : 0,
      estoque_minimo === undefined ? null : Number(estoque_minimo),
      densidade_g_ml ?? null,
      fator_perda ?? null,
      fator_conversao_uso_para_estoque ?? null,
      observacao ?? null,
      ativo === undefined ? null : ativo ? 1 : 0,
      req.params.id
    );

    res.json(db.prepare('SELECT * FROM insumos WHERE id = ?').get(req.params.id));
  })
);

// RF18 + RF19: registrar movimentacao manual de entrada/ajuste/perda/devolucao.
// Rota critica: exige Idempotency-Key para que um retry de rede nao duplique a baixa/credito.
router.post(
  '/:id/movimentos',
  requerPermissao('estoque.ajustar'),
  asyncHandler((req, res) => {
    const { tipo, quantidade, motivo } = req.body || {};
    const chave = req.header('Idempotency-Key');

    if (!chave) {
      throw new AppError('Header Idempotency-Key e obrigatorio nesta rota.', 400);
    }
    if (!TIPOS_MOVIMENTO_MANUAL.includes(tipo)) {
      throw new AppError(`tipo invalido. Use um de: ${TIPOS_MOVIMENTO_MANUAL.join(', ')}`, 400);
    }
    const qtd = Number(quantidade);
    if (!qtd || Number.isNaN(qtd)) {
      throw new AppError('Informe quantidade numerica diferente de zero.', 400);
    }
    if ((tipo === 'ajuste_manual' || tipo === 'perda_quebra') && !motivo) {
      throw new AppError('motivo e obrigatorio para ajuste_manual e perda_quebra.', 400);
    }

    let delta;
    if (tipo === 'entrada_compra') delta = Math.abs(qtd);
    else if (tipo === 'perda_quebra') delta = -Math.abs(qtd);
    else delta = qtd; // ajuste_manual e devolucao_correcao: sinal informado pelo usuario

    const { status, body } = executarComIdempotencia(
      db,
      { chave, rota: `POST /insumos/${req.params.id}/movimentos` },
      () => {
        const insumo = db.prepare('SELECT id FROM insumos WHERE id = ?').get(req.params.id);
        if (!insumo) throw new AppError('Insumo nao encontrado.', 404);

        const resultado = ajustarEstoqueInsumo(db, {
          insumoId: req.params.id,
          tipo,
          delta,
          motivo,
          usuarioId: req.usuario.id,
        });
        return { insumo_id: Number(req.params.id), tipo, delta, ...resultado };
      }
    );

    res.status(status).json(body);
  })
);

// RF26: unidades caseiras equivalentes (ex.: 1 colher de sopa = 15ml), usadas
// para converter quantidades de receita para a unidade de estoque do insumo.
router.get(
  '/:id/conversoes',
  requerPermissao('insumos.ler'),
  asyncHandler((req, res) => {
    res.json(db.prepare('SELECT * FROM conversoes_unidade WHERE insumo_id = ?').all(req.params.id));
  })
);

router.post(
  '/:id/conversoes',
  requerPermissao('insumos.escrever'),
  asyncHandler((req, res) => {
    const insumo = db.prepare('SELECT id FROM insumos WHERE id = ?').get(req.params.id);
    if (!insumo) throw new AppError('Insumo nao encontrado.', 404);

    const { unidade_caseira, equivalente_quantidade, equivalente_unidade } = req.body || {};
    if (!unidade_caseira || !equivalente_quantidade || !equivalente_unidade) {
      throw new AppError('Informe unidade_caseira, equivalente_quantidade e equivalente_unidade.', 400);
    }

    const info = db
      .prepare(
        'INSERT INTO conversoes_unidade (insumo_id, unidade_caseira, equivalente_quantidade, equivalente_unidade) VALUES (?, ?, ?, ?)'
      )
      .run(req.params.id, unidade_caseira, Number(equivalente_quantidade), equivalente_unidade);
    res.status(201).json({ id: info.lastInsertRowid });
  })
);

module.exports = router;
