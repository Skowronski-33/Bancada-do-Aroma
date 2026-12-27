const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');

const router = express.Router();
router.use(autenticar);

// Linha/marca de produto (ex.: "Bem-me-quer"): cadastro proprio, usada para
// categorizar produtos e identificar a marca no rotulo tecnico (RF30).
router.get(
  '/',
  requerPermissao('produtos.ler'),
  asyncHandler((req, res) => {
    res.json(db.prepare('SELECT * FROM linhas_produto ORDER BY nome').all());
  })
);

router.post(
  '/',
  requerPermissao('produtos.escrever'),
  asyncHandler((req, res) => {
    const { nome, descricao } = req.body || {};
    if (!nome) throw new AppError('Informe nome.', 400);
    const existente = db.prepare('SELECT id FROM linhas_produto WHERE nome = ?').get(nome);
    if (existente) throw new AppError('Ja existe uma linha com este nome.', 409);

    const info = db.prepare('INSERT INTO linhas_produto (nome, descricao) VALUES (?, ?)').run(nome, descricao ?? null);
    res.status(201).json({ id: info.lastInsertRowid });
  })
);

router.patch(
  '/:id',
  requerPermissao('produtos.escrever'),
  asyncHandler((req, res) => {
    const linha = db.prepare('SELECT id FROM linhas_produto WHERE id = ?').get(req.params.id);
    if (!linha) throw new AppError('Linha nao encontrada.', 404);
    const { nome, descricao } = req.body || {};
    db.prepare('UPDATE linhas_produto SET nome = COALESCE(?, nome), descricao = COALESCE(?, descricao) WHERE id = ?').run(
      nome ?? null,
      descricao ?? null,
      req.params.id
    );
    res.json({ ok: true });
  })
);

module.exports = router;
