const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');

const router = express.Router();
router.use(autenticar);

function validarItens(itens) {
  if (!Array.isArray(itens) || itens.length < 2) {
    throw new AppError('Um blend precisa de ao menos 2 essencias/insumos.', 400);
  }
  const soma = itens.reduce((acc, i) => acc + Number(i.percentual || 0), 0);
  if (Math.abs(soma - 100) > 0.01) {
    throw new AppError(`A soma dos percentuais deve ser 100%. Recebido: ${soma}%.`, 400);
  }
  for (const i of itens) {
    if (!i.insumo_id || !db.prepare('SELECT id FROM insumos WHERE id = ?').get(i.insumo_id)) {
      throw new AppError(`Insumo ${i.insumo_id} nao encontrado.`, 400);
    }
    if (!(Number(i.percentual) > 0)) {
      throw new AppError('Cada item do blend precisa de percentual > 0.', 400);
    }
  }
}

router.get(
  '/',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    res.json(db.prepare('SELECT * FROM blends ORDER BY nome').all());
  })
);

router.get(
  '/:id',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const blend = db.prepare('SELECT * FROM blends WHERE id = ?').get(req.params.id);
    if (!blend) throw new AppError('Blend nao encontrado.', 404);
    const itens = db
      .prepare('SELECT bi.*, i.nome AS insumo_nome FROM blend_itens bi JOIN insumos i ON i.id = bi.insumo_id WHERE bi.blend_id = ?')
      .all(req.params.id);
    res.json({ ...blend, itens });
  })
);

// RF25: cadastra um blend com proporcao percentual (soma deve ser 100%).
router.post(
  '/',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const { nome, descricao, itens } = req.body || {};
    if (!nome) throw new AppError('Informe nome.', 400);
    validarItens(itens);

    const criar = db.transaction(() => {
      const info = db.prepare('INSERT INTO blends (nome, descricao) VALUES (?, ?)').run(nome, descricao ?? null);
      const blendId = info.lastInsertRowid;
      const inserirItem = db.prepare('INSERT INTO blend_itens (blend_id, insumo_id, percentual) VALUES (?, ?, ?)');
      for (const i of itens) inserirItem.run(blendId, i.insumo_id, Number(i.percentual));
      return blendId;
    });

    res.status(201).json({ id: criar() });
  })
);

// Substitui os itens de um blend existente (mantem o id para nao quebrar receitas que o referenciam).
router.put(
  '/:id/itens',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const blend = db.prepare('SELECT id FROM blends WHERE id = ?').get(req.params.id);
    if (!blend) throw new AppError('Blend nao encontrado.', 404);
    validarItens(req.body?.itens);

    const atualizar = db.transaction(() => {
      db.prepare('DELETE FROM blend_itens WHERE blend_id = ?').run(req.params.id);
      const inserirItem = db.prepare('INSERT INTO blend_itens (blend_id, insumo_id, percentual) VALUES (?, ?, ?)');
      for (const i of req.body.itens) inserirItem.run(req.params.id, i.insumo_id, Number(i.percentual));
    });
    atualizar();

    res.json({ ok: true });
  })
);

module.exports = router;
