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
    const { status } = req.query;
    let sql = 'SELECT * FROM combinacoes WHERE 1=1';
    const params = [];
    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    sql += ' ORDER BY criado_em DESC';
    res.json(db.prepare(sql).all(...params));
  })
);

router.get(
  '/:id',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const combinacao = db.prepare('SELECT * FROM combinacoes WHERE id = ?').get(req.params.id);
    if (!combinacao) throw new AppError('Combinacao nao encontrada.', 404);
    const insumos = db
      .prepare('SELECT ci.insumo_id, i.nome FROM combinacao_insumos ci JOIN insumos i ON i.id = ci.insumo_id WHERE ci.combinacao_id = ?')
      .all(req.params.id);
    res.json({ ...combinacao, insumos });
  })
);

// RF16: anota uma combinacao/teste (lista de insumos OU um blend percentual), sem baixa de estoque.
router.post(
  '/',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const { descricao, insumo_ids, blend_id } = req.body || {};
    if (!descricao) throw new AppError('Informe descricao.', 400);
    if (blend_id && !db.prepare('SELECT id FROM blends WHERE id = ?').get(blend_id)) {
      throw new AppError(`Blend ${blend_id} nao encontrado.`, 400);
    }
    if (!blend_id && (!Array.isArray(insumo_ids) || insumo_ids.length === 0)) {
      throw new AppError('Informe insumo_ids (lista) ou blend_id.', 400);
    }

    const criar = db.transaction(() => {
      const info = db
        .prepare("INSERT INTO combinacoes (descricao, status, blend_id) VALUES (?, 'em_teste', ?)")
        .run(descricao, blend_id ?? null);
      const combinacaoId = info.lastInsertRowid;
      if (Array.isArray(insumo_ids)) {
        const inserir = db.prepare('INSERT INTO combinacao_insumos (combinacao_id, insumo_id) VALUES (?, ?)');
        for (const insumoId of insumo_ids) {
          if (!db.prepare('SELECT id FROM insumos WHERE id = ?').get(insumoId)) {
            throw new AppError(`Insumo ${insumoId} nao encontrado.`, 400);
          }
          inserir.run(combinacaoId, insumoId);
        }
      }
      return combinacaoId;
    });

    res.status(201).json({ id: criar() });
  })
);

// Marca a combinacao como convertida, linkando a receita que nasceu dela.
router.post(
  '/:id/converter-em-receita',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const combinacao = db.prepare('SELECT * FROM combinacoes WHERE id = ?').get(req.params.id);
    if (!combinacao) throw new AppError('Combinacao nao encontrada.', 404);
    const { receita_id } = req.body || {};
    if (!receita_id || !db.prepare('SELECT id FROM receitas WHERE id = ?').get(receita_id)) {
      throw new AppError('Informe um receita_id valido.', 400);
    }
    db.prepare("UPDATE combinacoes SET status = 'convertida', receita_gerada_id = ? WHERE id = ?").run(receita_id, req.params.id);
    res.json({ ok: true });
  })
);

module.exports = router;
