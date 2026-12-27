const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');

const router = express.Router();
router.use(autenticar);

// RF24: catalogo de bases para receitas parametricas (ex.: "Base Transparente/Cristal").
router.get(
  '/',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    res.json(db.prepare('SELECT * FROM tipos_base ORDER BY nome').all());
  })
);

router.get(
  '/:id',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const tipoBase = db.prepare('SELECT * FROM tipos_base WHERE id = ?').get(req.params.id);
    if (!tipoBase) throw new AppError('Tipo de base nao encontrado.', 404);
    const regras = db.prepare('SELECT * FROM regras_base WHERE tipo_base_id = ?').all(req.params.id);
    res.json({ ...tipoBase, regras });
  })
);

router.post(
  '/',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const { nome, limite_total_percentual_aditivos } = req.body || {};
    if (!nome) throw new AppError('Informe nome.', 400);
    const info = db
      .prepare('INSERT INTO tipos_base (nome, limite_total_percentual_aditivos) VALUES (?, ?)')
      .run(nome, limite_total_percentual_aditivos ?? null);
    res.status(201).json({ id: info.lastInsertRowid });
  })
);

// Regra de bloqueio/limite para um insumo dentro de uma base (ex.: bloquear manteiga em base transparente).
router.post(
  '/:id/regras',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const tipoBase = db.prepare('SELECT id FROM tipos_base WHERE id = ?').get(req.params.id);
    if (!tipoBase) throw new AppError('Tipo de base nao encontrado.', 404);

    const { insumo_id, tipo_regra, descricao, valor } = req.body || {};
    if (!['bloqueio', 'limite'].includes(tipo_regra)) {
      throw new AppError('tipo_regra deve ser "bloqueio" ou "limite".', 400);
    }
    const info = db
      .prepare('INSERT INTO regras_base (tipo_base_id, insumo_id, tipo_regra, descricao, valor) VALUES (?, ?, ?, ?, ?)')
      .run(req.params.id, insumo_id ?? null, tipo_regra, descricao ?? null, valor ?? null);
    res.status(201).json({ id: info.lastInsertRowid });
  })
);

module.exports = router;
