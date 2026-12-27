const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');
const { CHAVES_PERMISSAO } = require('../../utils/permissoesConfig');

const router = express.Router();
router.use(autenticar);

router.get(
  '/',
  asyncHandler((req, res) => {
    res.json(db.prepare('SELECT id, nome, descricao FROM perfis ORDER BY nome').all());
  })
);

router.get(
  '/chaves-permissao',
  requerPermissao('perfis.gerenciar'),
  asyncHandler((req, res) => {
    res.json(CHAVES_PERMISSAO);
  })
);

router.get(
  '/:id/permissoes',
  requerPermissao('perfis.gerenciar'),
  asyncHandler((req, res) => {
    const perfil = db.prepare('SELECT id, nome FROM perfis WHERE id = ?').get(req.params.id);
    if (!perfil) throw new AppError('Perfil nao encontrado.', 404);
    const permissoes = db
      .prepare('SELECT chave_permissao, permitido FROM permissoes WHERE perfil_id = ?')
      .all(req.params.id);
    const concedidas = new Set(permissoes.filter((p) => p.permitido).map((p) => p.chave_permissao));
    res.json({
      perfil,
      permissoes: CHAVES_PERMISSAO.map((chave) => ({ chave, permitido: concedidas.has(chave) })),
    });
  })
);

// Substitui a matriz de permissoes de um perfil pela lista enviada (RF20).
router.put(
  '/:id/permissoes',
  requerPermissao('perfis.gerenciar'),
  asyncHandler((req, res) => {
    const perfil = db.prepare('SELECT id FROM perfis WHERE id = ?').get(req.params.id);
    if (!perfil) throw new AppError('Perfil nao encontrado.', 404);

    const { chaves } = req.body || {};
    if (!Array.isArray(chaves)) {
      throw new AppError('Informe "chaves" como lista de chave_permissao concedidas.', 400);
    }
    const invalidas = chaves.filter((c) => !CHAVES_PERMISSAO.includes(c));
    if (invalidas.length) {
      throw new AppError(`Chaves de permissao invalidas: ${invalidas.join(', ')}`, 400);
    }

    const atualizar = db.transaction(() => {
      db.prepare('DELETE FROM permissoes WHERE perfil_id = ?').run(req.params.id);
      const inserir = db.prepare(
        'INSERT INTO permissoes (perfil_id, chave_permissao, permitido) VALUES (?, ?, 1)'
      );
      for (const chave of chaves) inserir.run(req.params.id, chave);
    });
    atualizar();

    res.json({ ok: true });
  })
);

module.exports = router;
