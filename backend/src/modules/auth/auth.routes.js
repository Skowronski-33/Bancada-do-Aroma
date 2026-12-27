const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError, ErroNaoAutenticado } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');

const router = express.Router();

const TOKEN_EXPIRA_HORAS = Number(process.env.TOKEN_EXPIRA_HORAS || 168);

const SELECT_USUARIO_POR_LOGIN = db.prepare(`
  SELECT u.id, u.nome, u.login, u.senha_hash, u.ativo, u.perfil_id, p.nome AS perfil_nome
  FROM usuarios u JOIN perfis p ON p.id = u.perfil_id
  WHERE u.login = ?
`);

const INSERIR_TENTATIVA = db.prepare('INSERT INTO tentativas_login (login, sucesso, ip) VALUES (?, ?, ?)');
const INSERIR_TOKEN = db.prepare(
  'INSERT INTO tokens_sessao (usuario_id, token, expira_em) VALUES (?, ?, ?)'
);
const REVOGAR_TOKEN = db.prepare('UPDATE tokens_sessao SET revogado = 1 WHERE token = ?');

// RF01: login
router.post(
  '/login',
  asyncHandler((req, res) => {
    const { login, senha } = req.body || {};
    if (!login || !senha) {
      throw new AppError('Informe login e senha.', 400);
    }

    const usuario = SELECT_USUARIO_POR_LOGIN.get(login);
    const senhaConfere = usuario ? bcrypt.compareSync(senha, usuario.senha_hash) : false;

    INSERIR_TENTATIVA.run(login, senhaConfere && usuario?.ativo ? 1 : 0, req.ip);

    if (!usuario || !senhaConfere) {
      throw new ErroNaoAutenticado('Login ou senha invalidos.');
    }
    if (!usuario.ativo) {
      throw new ErroNaoAutenticado('Usuario inativo. Fale com a proprietaria.');
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiraEm = new Date(Date.now() + TOKEN_EXPIRA_HORAS * 3600 * 1000).toISOString();
    INSERIR_TOKEN.run(usuario.id, token, expiraEm);

    res.status(200).json({
      token,
      expira_em: expiraEm,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        login: usuario.login,
        perfil_id: usuario.perfil_id,
        perfil_nome: usuario.perfil_nome,
      },
    });
  })
);

router.post(
  '/logout',
  autenticar,
  asyncHandler((req, res) => {
    REVOGAR_TOKEN.run(req.token);
    res.status(204).send();
  })
);

router.get(
  '/me',
  autenticar,
  asyncHandler((req, res) => {
    res.json({ usuario: req.usuario });
  })
);

module.exports = router;
