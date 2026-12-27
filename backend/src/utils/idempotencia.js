const { AppError } = require('./erros');

// Marcador interno usado para sinalizar que a resposta veio de uma replay idempotente.
const REPLAY = Symbol('idempotent-replay');

/**
 * Executa `fn` protegida por uma chave de idempotencia, dentro de UMA transacao
 * atomica do SQLite (RF19, RNF06).
 *
 * - Sem chave: executa fn() direto dentro de uma transacao (sem cache de replay).
 * - Com chave inedita: registra a chave, executa fn(); se fn() for bem-sucedida,
 *   a resposta e' cacheada e tudo e' commitado junto. Se fn() lancar erro, a
 *   transacao inteira (incluindo o registro da chave) e' revertida, liberando
 *   a chave para uma nova tentativa legitima (ex.: estoque ficou disponivel depois).
 * - Com chave ja concluida: retorna a resposta cacheada, sem executar fn() de novo.
 * - Com chave em processamento (outra requisicao concorrente com a mesma chave):
 *   rejeita com 409, pois o Node e' single-thread e synchronous, entao isso so'
 *   pode significar uma chamada reentrante indevida.
 */
function executarComIdempotencia(db, { chave, rota, statusSucesso = 201 }, fn) {
  if (!chave) {
    return { status: statusSucesso, body: db.transaction(fn)() };
  }

  const existente = db.prepare('SELECT * FROM idempotencia WHERE chave = ? AND rota = ?').get(chave, rota);
  if (existente) {
    if (existente.status === 'concluido') {
      return { status: existente.resposta_status, body: JSON.parse(existente.resposta_body), [REPLAY]: true };
    }
    throw new AppError('Ja existe uma operacao em processamento com esta chave de idempotencia.', 409);
  }

  const executarTudo = db.transaction(() => {
    db.prepare('INSERT INTO idempotencia (chave, rota, status) VALUES (?, ?, ?)').run(chave, rota, 'processando');
    const resultado = fn();
    db.prepare(
      'UPDATE idempotencia SET status = ?, resposta_status = ?, resposta_body = ? WHERE chave = ? AND rota = ?'
    ).run('concluido', statusSucesso, JSON.stringify(resultado), chave, rota);
    return resultado;
  });

  const body = executarTudo();
  return { status: statusSucesso, body };
}

module.exports = { executarComIdempotencia, REPLAY };
