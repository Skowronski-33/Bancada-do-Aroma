const db = require('../db/connection');
const { ErroNaoAutenticado } = require('../utils/erros');

const SELECT_SESSAO = db.prepare(`
  SELECT t.token, t.expira_em, t.revogado, u.id AS usuario_id, u.nome, u.login, u.ativo, u.perfil_id, p.nome AS perfil_nome
  FROM tokens_sessao t
  JOIN usuarios u ON u.id = t.usuario_id
  JOIN perfis p ON p.id = u.perfil_id
  WHERE t.token = ?
`);

function autenticar(req, res, next) {
  const header = req.headers.authorization || '';
  const [tipo, token] = header.split(' ');
  if (tipo !== 'Bearer' || !token) {
    return next(new ErroNaoAutenticado());
  }

  const sessao = SELECT_SESSAO.get(token);
  if (!sessao || sessao.revogado) {
    return next(new ErroNaoAutenticado('Sessao invalida. Faca login novamente.'));
  }
  if (new Date(sessao.expira_em) < new Date()) {
    return next(new ErroNaoAutenticado('Sessao expirada. Faca login novamente.'));
  }
  if (!sessao.ativo) {
    return next(new ErroNaoAutenticado('Usuario inativo.'));
  }

  req.usuario = {
    id: sessao.usuario_id,
    nome: sessao.nome,
    login: sessao.login,
    perfil_id: sessao.perfil_id,
    perfil_nome: sessao.perfil_nome,
  };
  req.token = token;
  next();
}

module.exports = { autenticar };
