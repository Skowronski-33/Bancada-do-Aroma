const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');
const { registrarVenda } = require('../../utils/vendaService');
const { executarComIdempotencia } = require('../../utils/idempotencia');

const router = express.Router();
router.use(autenticar);

// RF09 (+ base para RF13): lista vendas, com filtro opcional por periodo.
router.get(
  '/',
  requerPermissao('vendas.ler'),
  asyncHandler((req, res) => {
    const { data_inicio, data_fim } = req.query;
    let sql = 'SELECT * FROM vendas WHERE 1=1';
    const params = [];
    if (data_inicio) {
      sql += ' AND data >= ?';
      params.push(data_inicio);
    }
    if (data_fim) {
      sql += ' AND data <= ?';
      params.push(data_fim);
    }
    sql += ' ORDER BY data DESC, id DESC';
    const vendas = db.prepare(sql).all(...params);
    const totalPeriodo = vendas.reduce((soma, v) => soma + v.valor_total, 0);
    res.json({ vendas, total_periodo: totalPeriodo, quantidade_vendas: vendas.length });
  })
);

// RF13: total vendido (quantidade e valor) por dia/semana/mes, num intervalo.
router.get(
  '/relatorio',
  requerPermissao('vendas.ler'),
  asyncHandler((req, res) => {
    const { data_inicio, data_fim, agrupar_por = 'dia' } = req.query;
    const formatos = { dia: '%Y-%m-%d', semana: '%Y-%W', mes: '%Y-%m' };
    if (!formatos[agrupar_por]) {
      throw new AppError('agrupar_por deve ser "dia", "semana" ou "mes".', 400);
    }

    let sql = `
      SELECT strftime('${formatos[agrupar_por]}', data) AS periodo,
             COUNT(*) AS quantidade_vendas,
             SUM(valor_total) AS valor_total
      FROM vendas WHERE 1=1`;
    const params = [];
    if (data_inicio) {
      sql += ' AND data >= ?';
      params.push(data_inicio);
    }
    if (data_fim) {
      sql += ' AND data <= ?';
      params.push(data_fim);
    }
    sql += ' GROUP BY periodo ORDER BY periodo';

    const linhas = db.prepare(sql).all(...params);
    res.json({
      agrupar_por,
      periodos: linhas,
      total_geral: linhas.reduce((acc, l) => acc + l.valor_total, 0),
      quantidade_total: linhas.reduce((acc, l) => acc + l.quantidade_vendas, 0),
    });
  })
);

router.get(
  '/:id',
  requerPermissao('vendas.ler'),
  asyncHandler((req, res) => {
    const venda = db.prepare('SELECT * FROM vendas WHERE id = ?').get(req.params.id);
    if (!venda) throw new AppError('Venda nao encontrada.', 404);

    const itens = db
      .prepare(
        `SELECT vi.*, p.nome AS produto_nome
         FROM venda_itens vi JOIN produtos p ON p.id = vi.produto_id
         WHERE vi.venda_id = ?`
      )
      .all(req.params.id)
      .map((item) => ({
        ...item,
        snapshot_componentes: item.snapshot_componentes ? JSON.parse(item.snapshot_componentes) : null,
      }));

    res.json({ ...venda, itens });
  })
);

// RF09/RF19/RF21/RF22: registra a venda e debita estoque (produto, kit ou
// componentes de kit virtual) em uma unica transacao. Rota critica: exige Idempotency-Key.
router.post(
  '/',
  requerPermissao('vendas.criar'),
  asyncHandler((req, res) => {
    const chave = req.header('Idempotency-Key');
    if (!chave) throw new AppError('Header Idempotency-Key e obrigatorio nesta rota.', 400);

    const { forma_pagamento, cliente_nome, itens } = req.body || {};

    const { status, body } = executarComIdempotencia(db, { chave, rota: 'POST /vendas' }, () =>
      registrarVenda(db, { forma_pagamento, cliente_nome, itens, usuarioId: req.usuario.id })
    );

    res.status(status).json(body);
  })
);

module.exports = router;
