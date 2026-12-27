const { ErroEstoqueInsuficiente, AppError } = require('./erros');

/**
 * Aplica um delta de estoque a um insumo dentro da transacao corrente, gravando
 * o MovimentoEstoque correspondente. Lanca ErroEstoqueInsuficiente se o saldo
 * resultante ficar negativo (RF04, RF19) - nunca permite saldo negativo.
 *
 * Deve ser chamada de dentro de um db.transaction(...) (do caller), para que
 * varios ajustes (ex.: todos os insumos de uma producao) sejam tudo-ou-nada.
 */
function ajustarEstoqueInsumo(db, { insumoId, tipo, delta, motivo, usuarioId, referenciaTipo, referenciaId }) {
  const insumo = db.prepare('SELECT id, nome, estoque_atual FROM insumos WHERE id = ?').get(insumoId);
  if (!insumo) {
    throw new AppError(`Insumo ${insumoId} nao encontrado.`, 404);
  }

  const saldoAnterior = insumo.estoque_atual;
  const saldoPosterior = saldoAnterior + delta;

  if (saldoPosterior < -1e-9) {
    throw new ErroEstoqueInsuficiente({
      insumo_id: insumoId,
      insumo_nome: insumo.nome,
      saldo_atual: saldoAnterior,
      quantidade_requerida: -delta,
    });
  }

  db.prepare('UPDATE insumos SET estoque_atual = ?, atualizado_em = datetime(\'now\') WHERE id = ?').run(
    saldoPosterior,
    insumoId
  );

  db.prepare(
    `INSERT INTO movimentos_estoque
      (insumo_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, usuario_id, referencia_tipo, referencia_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(insumoId, tipo, delta, saldoAnterior, saldoPosterior, motivo || null, usuarioId, referenciaTipo || null, referenciaId || null);

  return { saldoAnterior, saldoPosterior };
}

/**
 * Mesma logica de ajustarEstoqueInsumo, mas para o estoque proprio de um Produto
 * (produto simples, ou kit no modo "montado"). RF08, RF19.
 */
function ajustarEstoqueProduto(db, { produtoId, tipo, delta, motivo, usuarioId, referenciaTipo, referenciaId }) {
  const produto = db.prepare('SELECT id, nome, estoque_atual FROM produtos WHERE id = ?').get(produtoId);
  if (!produto) {
    throw new AppError(`Produto ${produtoId} nao encontrado.`, 404);
  }

  const saldoAnterior = produto.estoque_atual;
  const saldoPosterior = saldoAnterior + delta;

  if (saldoPosterior < -1e-9) {
    throw new ErroEstoqueInsuficiente({
      produto_id: produtoId,
      produto_nome: produto.nome,
      saldo_atual: saldoAnterior,
      quantidade_requerida: -delta,
    });
  }

  db.prepare('UPDATE produtos SET estoque_atual = ?, atualizado_em = datetime(\'now\') WHERE id = ?').run(
    saldoPosterior,
    produtoId
  );

  db.prepare(
    `INSERT INTO movimentos_estoque
      (produto_id, tipo, quantidade, saldo_anterior, saldo_posterior, motivo, usuario_id, referencia_tipo, referencia_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(produtoId, tipo, delta, saldoAnterior, saldoPosterior, motivo || null, usuarioId, referenciaTipo || null, referenciaId || null);

  return { saldoAnterior, saldoPosterior };
}

module.exports = { ajustarEstoqueInsumo, ajustarEstoqueProduto };
