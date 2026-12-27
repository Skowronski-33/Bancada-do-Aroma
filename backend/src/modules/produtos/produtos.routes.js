const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');
const { montarKit } = require('../../utils/kitService');
const { executarComIdempotencia } = require('../../utils/idempotencia');

const router = express.Router();
router.use(autenticar);

function validarCorpoProduto(body) {
  const { nome, tipo, modo_kit, preco_venda, componentes } = body;
  if (!nome || !tipo) throw new AppError('Informe nome e tipo.', 400);
  if (!['simples', 'composto_kit'].includes(tipo)) {
    throw new AppError('tipo deve ser "simples" ou "composto_kit".', 400);
  }
  if (preco_venda === undefined || Number(preco_venda) < 0) {
    throw new AppError('Informe preco_venda numerico >= 0.', 400);
  }

  if (tipo === 'composto_kit') {
    if (!['montado', 'virtual'].includes(modo_kit)) {
      throw new AppError('Para produto composto/kit, modo_kit deve ser "montado" ou "virtual".', 400);
    }
    if (!Array.isArray(componentes) || componentes.length === 0) {
      throw new AppError('Um kit precisa de ao menos um componente.', 400);
    }
    for (const c of componentes) {
      if (!['produto', 'insumo'].includes(c.componente_tipo)) {
        throw new AppError(`componente_tipo invalido: ${c.componente_tipo}`, 400);
      }
      if (!c.quantidade || Number(c.quantidade) <= 0) {
        throw new AppError('Cada componente de kit precisa de quantidade > 0.', 400);
      }
      if (!c.unidade) throw new AppError('Cada componente de kit precisa de unidade.', 400);

      if (c.componente_tipo === 'produto') {
        const p = db.prepare('SELECT id, tipo FROM produtos WHERE id = ?').get(c.produto_componente_id);
        if (!p) throw new AppError(`Produto componente ${c.produto_componente_id} nao encontrado.`, 400);
        if (p.tipo !== 'simples') {
          throw new AppError('Um kit so pode conter produtos simples como componente (sem kit aninhado).', 400);
        }
      } else {
        const i = db.prepare('SELECT id FROM insumos WHERE id = ?').get(c.insumo_componente_id);
        if (!i) throw new AppError(`Insumo componente ${c.insumo_componente_id} nao encontrado.`, 400);
      }
    }
  } else if (modo_kit) {
    throw new AppError('modo_kit so se aplica a produtos do tipo composto_kit.', 400);
  }

  if (body.receita_id && tipo !== 'simples') {
    throw new AppError('receita_id (origem) so se aplica a produtos simples.', 400);
  }
  if (body.receita_id && !db.prepare('SELECT id FROM receitas WHERE id = ?').get(body.receita_id)) {
    throw new AppError(`Receita ${body.receita_id} nao encontrada.`, 400);
  }
  if (body.linha_produto_id && !db.prepare('SELECT id FROM linhas_produto WHERE id = ?').get(body.linha_produto_id)) {
    throw new AppError(`Linha de produto ${body.linha_produto_id} nao encontrada.`, 400);
  }
}

router.get(
  '/',
  requerPermissao('produtos.ler'),
  asyncHandler((req, res) => {
    const { tipo, ativo } = req.query;
    let sql = `
      SELECT produtos.*, linhas_produto.nome AS linha_produto_nome
      FROM produtos LEFT JOIN linhas_produto ON linhas_produto.id = produtos.linha_produto_id
      WHERE 1=1`;
    const params = [];
    if (tipo) {
      sql += ' AND tipo = ?';
      params.push(tipo);
    }
    if (ativo !== undefined) {
      sql += ' AND ativo = ?';
      params.push(ativo === 'true' || ativo === '1' ? 1 : 0);
    }
    sql += ' ORDER BY nome';
    res.json(db.prepare(sql).all(...params));
  })
);

router.get(
  '/:id',
  requerPermissao('produtos.ler'),
  asyncHandler((req, res) => {
    const produto = db
      .prepare(
        `SELECT produtos.*, linhas_produto.nome AS linha_produto_nome
         FROM produtos LEFT JOIN linhas_produto ON linhas_produto.id = produtos.linha_produto_id
         WHERE produtos.id = ?`
      )
      .get(req.params.id);
    if (!produto) throw new AppError('Produto nao encontrado.', 404);

    let componentes = [];
    if (produto.tipo === 'composto_kit') {
      componentes = db
        .prepare(
          `SELECT kc.*, p.nome AS produto_nome, i.nome AS insumo_nome
           FROM kit_componentes kc
           LEFT JOIN produtos p ON p.id = kc.produto_componente_id
           LEFT JOIN insumos i ON i.id = kc.insumo_componente_id
           WHERE kc.produto_kit_id = ?`
        )
        .all(req.params.id);
    }
    res.json({ ...produto, componentes });
  })
);

// RF07/RF21: cadastrar produto simples ou composto/kit.
router.post(
  '/',
  requerPermissao('produtos.escrever'),
  asyncHandler((req, res) => {
    const body = req.body || {};
    validarCorpoProduto(body);

    const criar = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO produtos
            (nome, linha_produto_id, tipo, modo_kit, receita_id, preco_venda, unidade_venda,
             conteudo_liquido_quantidade, conteudo_liquido_unidade,
             capacidade_embalagem_quantidade, capacidade_embalagem_unidade,
             validade_dias, estoque_minimo)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          body.nome,
          body.linha_produto_id ?? null,
          body.tipo,
          body.tipo === 'composto_kit' ? body.modo_kit : null,
          body.receita_id ?? null,
          Number(body.preco_venda),
          body.unidade_venda || 'un',
          body.conteudo_liquido_quantidade ?? null,
          body.conteudo_liquido_unidade ?? null,
          body.capacidade_embalagem_quantidade ?? null,
          body.capacidade_embalagem_unidade ?? null,
          body.validade_dias ?? null,
          Number(body.estoque_minimo) || 0
        );
      const produtoId = info.lastInsertRowid;

      if (body.tipo === 'composto_kit') {
        const inserirComponente = db.prepare(
          `INSERT INTO kit_componentes
            (produto_kit_id, componente_tipo, produto_componente_id, insumo_componente_id, quantidade, unidade)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const c of body.componentes) {
          inserirComponente.run(
            produtoId,
            c.componente_tipo,
            c.componente_tipo === 'produto' ? c.produto_componente_id : null,
            c.componente_tipo === 'insumo' ? c.insumo_componente_id : null,
            Number(c.quantidade),
            c.unidade
          );
        }
      }
      return produtoId;
    });

    res.status(201).json({ id: criar() });
  })
);

router.patch(
  '/:id',
  requerPermissao('produtos.escrever'),
  asyncHandler((req, res) => {
    const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(req.params.id);
    if (!produto) throw new AppError('Produto nao encontrado.', 404);

    const {
      nome,
      linha_produto_id,
      preco_venda,
      conteudo_liquido_quantidade,
      conteudo_liquido_unidade,
      capacidade_embalagem_quantidade,
      capacidade_embalagem_unidade,
      validade_dias,
      estoque_minimo,
      ativo,
    } = req.body || {};

    if (linha_produto_id && !db.prepare('SELECT id FROM linhas_produto WHERE id = ?').get(linha_produto_id)) {
      throw new AppError(`Linha de produto ${linha_produto_id} nao encontrada.`, 400);
    }

    db.prepare(
      `UPDATE produtos SET
        nome = COALESCE(?, nome),
        linha_produto_id = COALESCE(?, linha_produto_id),
        preco_venda = COALESCE(?, preco_venda),
        conteudo_liquido_quantidade = COALESCE(?, conteudo_liquido_quantidade),
        conteudo_liquido_unidade = COALESCE(?, conteudo_liquido_unidade),
        capacidade_embalagem_quantidade = COALESCE(?, capacidade_embalagem_quantidade),
        capacidade_embalagem_unidade = COALESCE(?, capacidade_embalagem_unidade),
        validade_dias = COALESCE(?, validade_dias),
        estoque_minimo = COALESCE(?, estoque_minimo),
        ativo = COALESCE(?, ativo),
        atualizado_em = datetime('now')
      WHERE id = ?`
    ).run(
      nome ?? null,
      linha_produto_id ?? null,
      preco_venda === undefined ? null : Number(preco_venda),
      conteudo_liquido_quantidade ?? null,
      conteudo_liquido_unidade ?? null,
      capacidade_embalagem_quantidade ?? null,
      capacidade_embalagem_unidade ?? null,
      validade_dias ?? null,
      estoque_minimo === undefined ? null : Number(estoque_minimo),
      ativo === undefined ? null : ativo ? 1 : 0,
      req.params.id
    );

    res.json(db.prepare('SELECT * FROM produtos WHERE id = ?').get(req.params.id));
  })
);

// RF22, modo "montado": monta N kits, debitando componentes e creditando o estoque do kit.
router.post(
  '/:id/montar-kit',
  requerPermissao('produtos.escrever'),
  asyncHandler((req, res) => {
    const { quantidade, motivo } = req.body || {};
    const chave = req.header('Idempotency-Key');
    if (!chave) throw new AppError('Header Idempotency-Key e obrigatorio nesta rota.', 400);

    const qtd = Number(quantidade);
    if (!qtd || qtd <= 0) throw new AppError('Informe quantidade numerica maior que zero.', 400);

    const { status, body } = executarComIdempotencia(
      db,
      { chave, rota: `POST /produtos/${req.params.id}/montar-kit` },
      () =>
        montarKit(db, {
          produtoKitId: Number(req.params.id),
          quantidade: qtd,
          usuarioId: req.usuario.id,
          motivo,
        })
    );

    res.status(status).json(body);
  })
);

// RF30: campos especificos do rotulo tecnico de um produto (modo de uso, precaucoes etc.).
router.put(
  '/:id/rotulo',
  requerPermissao('produtos.escrever'),
  asyncHandler((req, res) => {
    const produto = db.prepare('SELECT id FROM produtos WHERE id = ?').get(req.params.id);
    if (!produto) throw new AppError('Produto nao encontrado.', 404);

    const { modo_uso, precaucoes, numero_aplicacoes } = req.body || {};
    const existente = db.prepare('SELECT id FROM rotulos WHERE produto_id = ?').get(req.params.id);
    if (existente) {
      db.prepare(
        `UPDATE rotulos SET modo_uso = COALESCE(?, modo_uso), precaucoes = COALESCE(?, precaucoes),
          numero_aplicacoes = COALESCE(?, numero_aplicacoes), atualizado_em = datetime('now')
         WHERE produto_id = ?`
      ).run(modo_uso ?? null, precaucoes ?? null, numero_aplicacoes ?? null, req.params.id);
    } else {
      db.prepare('INSERT INTO rotulos (produto_id, modo_uso, precaucoes, numero_aplicacoes) VALUES (?, ?, ?, ?)').run(
        req.params.id,
        modo_uso ?? null,
        precaucoes ?? null,
        numero_aplicacoes ?? null
      );
    }
    res.json({ ok: true });
  })
);

// RF30: monta o rotulo tecnico completo, pronto para impressao, a partir dos dados cadastrados.
router.get(
  '/:id/rotulo',
  requerPermissao('produtos.ler'),
  asyncHandler((req, res) => {
    const produto = db
      .prepare(
        `SELECT produtos.*, linhas_produto.nome AS linha_produto_nome
         FROM produtos LEFT JOIN linhas_produto ON linhas_produto.id = produtos.linha_produto_id
         WHERE produtos.id = ?`
      )
      .get(req.params.id);
    if (!produto) throw new AppError('Produto nao encontrado.', 404);

    const rotulo = db.prepare('SELECT * FROM rotulos WHERE produto_id = ?').get(req.params.id);
    const negocio = db.prepare('SELECT * FROM configuracao_negocio ORDER BY id DESC LIMIT 1').get();

    let composicao = [];
    if (produto.receita_id) {
      composicao = db
        .prepare(
          `SELECT DISTINCT i.nome
           FROM receita_componentes rc JOIN insumos i ON i.id = rc.insumo_id
           WHERE rc.receita_id = ? AND rc.tipo_componente = 'insumo'`
        )
        .all(produto.receita_id)
        .map((r) => r.nome);
    }

    res.json({
      produto_nome: produto.nome,
      linha_produto_nome: produto.linha_produto_nome,
      composicao,
      modo_uso: rotulo?.modo_uso ?? null,
      precaucoes: rotulo?.precaucoes ?? null,
      peso_liquido: produto.conteudo_liquido_quantidade,
      unidade_peso_liquido: produto.conteudo_liquido_unidade,
      numero_aplicacoes: rotulo?.numero_aplicacoes ?? null,
      validade_dias: produto.validade_dias,
      contato: { nome_negocio: negocio?.nome_negocio ?? null, whatsapp: negocio?.whatsapp ?? null, instagram: negocio?.instagram ?? null },
      // preenchidos a mao a cada lote:
      campos_em_branco: { lote: null, data_fabricacao: null, data_validade: null },
    });
  })
);

module.exports = router;
