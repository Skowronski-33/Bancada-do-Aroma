const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');
const { criarProducao, liberarProducao } = require('../../utils/producaoService');
const { executarComIdempotencia } = require('../../utils/idempotencia');

const router = express.Router();
router.use(autenticar);

router.get(
  '/',
  requerPermissao('producao.ler'),
  asyncHandler((req, res) => {
    const { status } = req.query;
    let sql = `
      SELECT p.*, r.nome AS receita_nome, pr.nome AS produto_nome
      FROM producoes p
      JOIN receitas r ON r.id = p.receita_id
      JOIN produtos pr ON pr.id = p.produto_id
      WHERE 1=1`;
    const params = [];
    if (status) {
      sql += ' AND p.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY p.criado_em DESC';
    res.json(db.prepare(sql).all(...params));
  })
);

// RF10: historico de producao com snapshot de consumo preservado.
router.get(
  '/:id',
  requerPermissao('producao.ler'),
  asyncHandler((req, res) => {
    const producao = db
      .prepare(
        `SELECT p.*, r.nome AS receita_nome, pr.nome AS produto_nome
         FROM producoes p
         JOIN receitas r ON r.id = p.receita_id
         JOIN produtos pr ON pr.id = p.produto_id
         WHERE p.id = ?`
      )
      .get(req.params.id);
    if (!producao) throw new AppError('Producao nao encontrada.', 404);

    const insumos = db
      .prepare(
        `SELECT pi.*, i.nome AS insumo_nome
         FROM producao_insumos pi JOIN insumos i ON i.id = pi.insumo_id
         WHERE pi.producao_id = ?`
      )
      .all(req.params.id);

    res.json({ ...producao, insumos_consumidos: insumos });
  })
);

// RF06/RF14/RF19/RF24: cria a producao (status "em_preparo"), debitando insumos
// em uma unica transacao atomica. Rota critica: exige Idempotency-Key.
router.post(
  '/',
  requerPermissao('producao.criar'),
  asyncHandler((req, res) => {
    const chave = req.header('Idempotency-Key');
    if (!chave) throw new AppError('Header Idempotency-Key e obrigatorio nesta rota.', 400);

    const { receita_id, produto_id, quantidade_desejada, unidade_desejada, aditivos_escolhidos, estoque_intermediario_usado } =
      req.body || {};
    if (!receita_id || !produto_id || !quantidade_desejada) {
      throw new AppError('Informe receita_id, produto_id e quantidade_desejada.', 400);
    }
    if (Number(quantidade_desejada) <= 0) {
      throw new AppError('quantidade_desejada deve ser maior que zero.', 400);
    }

    const { status, body } = executarComIdempotencia(db, { chave, rota: 'POST /producoes' }, () =>
      criarProducao(db, {
        receitaId: receita_id,
        produtoId: produto_id,
        quantidadeDesejada: Number(quantidade_desejada),
        unidadeDesejada: unidade_desejada,
        aditivosEscolhidos: aditivos_escolhidos,
        estoqueIntermediarioUsado: estoque_intermediario_usado,
        usuarioId: req.usuario.id,
      })
    );

    res.status(status).json(body);
  })
);

// RF27/RF28: libera a producao, credita estoque do produto e registra sobra/perda/excedente.
router.post(
  '/:id/liberar',
  requerPermissao('producao.liberar'),
  asyncHandler((req, res) => {
    const chave = req.header('Idempotency-Key');
    if (!chave) throw new AppError('Header Idempotency-Key e obrigatorio nesta rota.', 400);

    const { rendimento_real_unidades, diferenca_tipo } = req.body || {};
    if (rendimento_real_unidades === undefined) {
      throw new AppError('Informe rendimento_real_unidades.', 400);
    }

    const { status, body } = executarComIdempotencia(
      db,
      { chave, rota: `POST /producoes/${req.params.id}/liberar`, statusSucesso: 200 },
      () =>
        liberarProducao(db, {
          producaoId: Number(req.params.id),
          rendimentoRealUnidades: rendimento_real_unidades,
          diferencaTipo: diferenca_tipo,
          usuarioId: req.usuario.id,
        })
    );

    res.status(status).json(body);
  })
);

// RF28/RF31: sobras a granel disponiveis para uso em futuras producoes da mesma receita.
router.get(
  '/estoque-intermediario/disponivel',
  requerPermissao('producao.ler'),
  asyncHandler((req, res) => {
    const { receita_id } = req.query;
    let sql = `
      SELECT ei.*, r.nome AS receita_nome
      FROM estoque_intermediario ei
      LEFT JOIN receitas r ON r.id = ei.receita_compativel_id
      WHERE ei.status = 'disponivel'`;
    const params = [];
    if (receita_id) {
      sql += ' AND ei.receita_compativel_id = ?';
      params.push(receita_id);
    }
    sql += ' ORDER BY ei.criado_em';
    res.json(db.prepare(sql).all(...params));
  })
);

module.exports = router;
