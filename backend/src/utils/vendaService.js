const { AppError } = require('./erros');
const { debitarParaVenda } = require('./kitService');

/**
 * RF09/RF19: registra uma venda com um ou mais itens, debitando o estoque de
 * cada produto (ou dos componentes, no caso de kit virtual) em UMA transacao
 * atomica. So' confirma se houver saldo suficiente de TODOS os itens - se
 * qualquer item falhar, a venda inteira e' revertida (nada fica "meio vendido").
 * Deve ser chamada dentro de db.transaction (feito pela idempotencia).
 */
function registrarVenda(db, { forma_pagamento, cliente_nome, itens, usuarioId }) {
  if (!forma_pagamento) throw new AppError('Informe forma_pagamento.', 400);
  if (!Array.isArray(itens) || itens.length === 0) {
    throw new AppError('A venda precisa de ao menos um item.', 400);
  }

  const infoVenda = db
    .prepare('INSERT INTO vendas (forma_pagamento, cliente_nome, valor_total, usuario_id) VALUES (?, ?, 0, ?)')
    .run(forma_pagamento, cliente_nome ?? null, usuarioId);
  const vendaId = infoVenda.lastInsertRowid;

  let valorTotal = 0;
  const inserirItem = db.prepare(
    `INSERT INTO venda_itens (venda_id, produto_id, quantidade, preco_unitario, desconto, total_item, snapshot_componentes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  for (const item of itens) {
    const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(item.produto_id);
    if (!produto) throw new AppError(`Produto ${item.produto_id} nao encontrado.`, 404);
    if (!item.quantidade || Number(item.quantidade) <= 0) {
      throw new AppError('Cada item precisa de quantidade numerica maior que zero.', 400);
    }

    const quantidade = Number(item.quantidade);
    const precoUnitario = item.preco_unitario === undefined ? produto.preco_venda : Number(item.preco_unitario);
    const desconto = Number(item.desconto) || 0;
    const totalItem = precoUnitario * quantidade - desconto;

    const { snapshotComponentes } = debitarParaVenda(db, {
      produtoId: produto.id,
      quantidade,
      usuarioId,
      referenciaTipo: 'venda',
      referenciaId: vendaId,
      motivo: `Venda #${vendaId}`,
    });

    inserirItem.run(
      vendaId,
      produto.id,
      quantidade,
      precoUnitario,
      desconto,
      totalItem,
      snapshotComponentes ? JSON.stringify(snapshotComponentes) : null
    );

    valorTotal += totalItem;
  }

  db.prepare('UPDATE vendas SET valor_total = ? WHERE id = ?').run(valorTotal, vendaId);

  return db.prepare('SELECT * FROM vendas WHERE id = ?').get(vendaId);
}

module.exports = { registrarVenda };
