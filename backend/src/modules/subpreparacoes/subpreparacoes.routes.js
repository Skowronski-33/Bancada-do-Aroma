const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');

const router = express.Router();
router.use(autenticar);

router.get(
  '/',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    res.json(db.prepare('SELECT * FROM subpreparacoes ORDER BY nome').all());
  })
);

router.get(
  '/:id',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const sub = db.prepare('SELECT * FROM subpreparacoes WHERE id = ?').get(req.params.id);
    if (!sub) throw new AppError('Subpreparacao nao encontrada.', 404);
    const itens = db
      .prepare('SELECT si.*, i.nome AS insumo_nome FROM subpreparacao_itens si JOIN insumos i ON i.id = si.insumo_id WHERE si.subpreparacao_id = ?')
      .all(req.params.id);
    res.json({ ...sub, itens });
  })
);

// RF26: subpreparacao (ex.: corante diluido) = insumos convertidos que rendem uma quantidade de saida.
router.post(
  '/',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const { nome, descricao, unidade_saida, rendimento_quantidade, itens } = req.body || {};
    if (!nome || !unidade_saida || !rendimento_quantidade) {
      throw new AppError('Informe nome, unidade_saida e rendimento_quantidade.', 400);
    }
    if (!Array.isArray(itens) || itens.length === 0) {
      throw new AppError('Informe ao menos um item (insumo + quantidade) que compoe a subpreparacao.', 400);
    }
    for (const i of itens) {
      if (!i.insumo_id || !db.prepare('SELECT id FROM insumos WHERE id = ?').get(i.insumo_id)) {
        throw new AppError(`Insumo ${i.insumo_id} nao encontrado.`, 400);
      }
      if (!i.quantidade || Number(i.quantidade) <= 0) throw new AppError('Cada item precisa de quantidade > 0.', 400);
      if (!i.unidade) throw new AppError('Cada item precisa de unidade.', 400);
    }

    const criar = db.transaction(() => {
      const info = db
        .prepare('INSERT INTO subpreparacoes (nome, descricao, unidade_saida, rendimento_quantidade) VALUES (?, ?, ?, ?)')
        .run(nome, descricao ?? null, unidade_saida, Number(rendimento_quantidade));
      const subId = info.lastInsertRowid;
      const inserirItem = db.prepare(
        'INSERT INTO subpreparacao_itens (subpreparacao_id, insumo_id, quantidade, unidade) VALUES (?, ?, ?, ?)'
      );
      for (const i of itens) inserirItem.run(subId, i.insumo_id, Number(i.quantidade), i.unidade);
      return subId;
    });

    res.status(201).json({ id: criar() });
  })
);

module.exports = router;
