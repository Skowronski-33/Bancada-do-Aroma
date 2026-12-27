const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');

const router = express.Router();
router.use(autenticar);

const LISTAR = db.prepare(`
  SELECT u.id, u.nome, u.login, u.ativo, u.perfil_id, p.nome AS perfil_nome, u.criado_em
  FROM usuarios u JOIN perfis p ON p.id = u.perfil_id
  ORDER BY u.nome
`);

router.get(
  '/',
  requerPermissao('usuarios.gerenciar'),
  asyncHandler((req, res) => {
    res.json(LISTAR.all());
  })
);

router.post(
  '/',
  requerPermissao('usuarios.gerenciar'),
  asyncHandler((req, res) => {
    const { nome, login, senha, perfil_id } = req.body || {};
    if (!nome || !login || !senha || !perfil_id) {
      throw new AppError('Informe nome, login, senha e perfil_id.', 400);
    }
    if (senha.length < 8) {
      throw new AppError('A senha deve ter no minimo 8 caracteres.', 400);
    }
    const perfil = db.prepare('SELECT id FROM perfis WHERE id = ?').get(perfil_id);
    if (!perfil) {
      throw new AppError('Perfil informado nao existe.', 400);
    }
    const jaExiste = db.prepare('SELECT id FROM usuarios WHERE login = ?').get(login);
    if (jaExiste) {
      throw new AppError('Ja existe um usuario com este login.', 409);
    }
    const hash = bcrypt.hashSync(senha, 10);
    const info = db
      .prepare('INSERT INTO usuarios (nome, login, senha_hash, perfil_id) VALUES (?, ?, ?, ?)')
      .run(nome, login, hash, perfil_id);
    res.status(201).json({ id: info.lastInsertRowid });
  })
);

router.patch(
  '/:id',
  requerPermissao('usuarios.gerenciar'),
  asyncHandler((req, res) => {
    const { id } = req.params;
    const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
    if (!usuario) {
      throw new AppError('Usuario nao encontrado.', 404);
    }
    const { nome, perfil_id, ativo, senha } = req.body || {};

    if (perfil_id) {
      const perfil = db.prepare('SELECT id FROM perfis WHERE id = ?').get(perfil_id);
      if (!perfil) throw new AppError('Perfil informado nao existe.', 400);
    }
    if (senha && senha.length < 8) {
      throw new AppError('A senha deve ter no minimo 8 caracteres.', 400);
    }

    db.prepare(
      `UPDATE usuarios SET
        nome = COALESCE(?, nome),
        perfil_id = COALESCE(?, perfil_id),
        ativo = COALESCE(?, ativo),
        senha_hash = COALESCE(?, senha_hash),
        atualizado_em = datetime('now')
      WHERE id = ?`
    ).run(
      nome ?? null,
      perfil_id ?? null,
      ativo === undefined ? null : ativo ? 1 : 0,
      senha ? bcrypt.hashSync(senha, 10) : null,
      id
    );

    if (ativo === false || ativo === 0) {
      db.prepare('UPDATE tokens_sessao SET revogado = 1 WHERE usuario_id = ?').run(id);
    }

    res.json({ ok: true });
  })
);

module.exports = router;
