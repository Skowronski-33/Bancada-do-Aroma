const db = require('../db/connection');
const { ErroPermissaoNegada } = require('../utils/erros');

const SELECT_PERMISSAO = db.prepare(
  'SELECT permitido FROM permissoes WHERE perfil_id = ? AND chave_permissao = ?'
);

// true = perfil "Proprietaria"-like com acesso total: convencionamos que, se a chave
// nao estiver cadastrada na matriz para aquele perfil, o acesso e' negado por padrao
// (fail-closed), exceto para o perfil marcado como acesso_total (ver seed.js).
function temPermissao(perfilId, chave) {
  const row = SELECT_PERMISSAO.get(perfilId, chave);
  return !!row && row.permitido === 1;
}

function requerPermissao(chave) {
  return function (req, res, next) {
    if (!req.usuario) {
      return next(new ErroPermissaoNegada(chave));
    }
    if (!temPermissao(req.usuario.perfil_id, chave)) {
      return next(new ErroPermissaoNegada(chave));
    }
    next();
  };
}

module.exports = { requerPermissao, temPermissao };
