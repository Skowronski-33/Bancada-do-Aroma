const path = require('path');
const { DatabaseSync } = require('node:sqlite');

// Usa o modulo nativo embutido do Node (node:sqlite) em vez de um addon nativo
// (better-sqlite3/sqlite3): evita qualquer compilacao (node-gyp/Visual Studio/clang),
// o que importa tanto no PC de desenvolvimento quanto no deploy via Termux no celular.
// Requer Node >= 22.5 (ainda marcado experimental pelo proprio Node).

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'bemmequer.sqlite');

const db = new DatabaseSync(DB_PATH);

// Mantido em modo de journal padrao (rollback journal), nao WAL: o requisito de
// backup e' copiar um unico arquivo .sqlite (rclone -> Google Drive), e WAL
// deixaria dados recentes em um arquivo -wal separado do arquivo principal.
db.exec('PRAGMA journal_mode = DELETE');
db.exec('PRAGMA foreign_keys = ON');

// Compatibilidade com a API de transacao do better-sqlite3: db.transaction(fn)
// retorna uma funcao que, ao ser chamada, executa fn() dentro de BEGIN IMMEDIATE/
// COMMIT, revertendo tudo com ROLLBACK se fn() lancar um erro.
db.transaction = function transaction(fn) {
  return function (...args) {
    db.exec('BEGIN IMMEDIATE');
    let resultado;
    try {
      resultado = fn(...args);
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch (_) {
        /* ja revertido/fechado, ignora */
      }
      throw err;
    }
    db.exec('COMMIT');
    return resultado;
  };
};

module.exports = db;
