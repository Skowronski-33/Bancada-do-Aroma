const db = require('../db/connection');
const { AppError } = require('./erros');
const { ajustarEstoqueInsumo, ajustarEstoqueProduto } = require('./estoqueService');

function obterKitComponentes(produtoKitId) {
  return db.prepare('SELECT * FROM kit_componentes WHERE produto_kit_id = ?').all(produtoKitId);
}

// RF22, modo "montado": debita cada componente e credita o estoque proprio do kit.
// Deve ser chamada de dentro de um db.transaction (idempotencia faz isso no caller).
function montarKit(db_, { produtoKitId, quantidade, usuarioId, motivo }) {
  const kit = db_.prepare('SELECT * FROM produtos WHERE id = ?').get(produtoKitId);
  if (!kit || kit.tipo !== 'composto_kit') throw new AppError('Produto informado nao e um kit.', 400);
  if (kit.modo_kit !== 'montado') throw new AppError('Este kit opera no modo "virtual"; nao ha montagem previa.', 400);

  const componentes = obterKitComponentes(produtoKitId);
  if (componentes.length === 0) throw new AppError('Kit sem componentes cadastrados.', 400);

  for (const c of componentes) {
    const delta = -(c.quantidade * quantidade);
    if (c.componente_tipo === 'produto') {
      ajustarEstoqueProduto(db_, {
        produtoId: c.produto_componente_id,
        tipo: 'montagem_kit_consumo',
        delta,
        motivo: motivo || `Montagem de ${quantidade}x kit #${produtoKitId}`,
        usuarioId,
        referenciaTipo: 'kit',
        referenciaId: produtoKitId,
      });
    } else {
      ajustarEstoqueInsumo(db_, {
        insumoId: c.insumo_componente_id,
        tipo: 'montagem_kit_consumo',
        delta,
        motivo: motivo || `Montagem de ${quantidade}x kit #${produtoKitId}`,
        usuarioId,
        referenciaTipo: 'kit',
        referenciaId: produtoKitId,
      });
    }
  }

  const resultado = ajustarEstoqueProduto(db_, {
    produtoId: produtoKitId,
    tipo: 'montagem_kit_credito',
    delta: quantidade,
    motivo: motivo || 'Credito de montagem de kit.',
    usuarioId,
    referenciaTipo: 'kit',
    referenciaId: produtoKitId,
  });

  return resultado;
}

/**
 * RF09/RF21/RF22: debita o estoque correto para a venda de `quantidade` unidades
 * de um Produto, qualquer que seja seu tipo:
 *  - simples: debita o proprio estoque do produto.
 *  - composto_kit modo "montado": debita so' o estoque do kit (componentes ja'
 *    foram debitados na montagem).
 *  - composto_kit modo "virtual": debita diretamente cada componente, na
 *    proporcao definida, e retorna um snapshot dos componentes/custos usados
 *    naquele momento (RNF15), para o VendaItem gravar.
 * Nunca debita duas vezes o mesmo componente (RF22).
 */
function debitarParaVenda(db_, { produtoId, quantidade, usuarioId, referenciaTipo, referenciaId, motivo }) {
  const produto = db_.prepare('SELECT * FROM produtos WHERE id = ?').get(produtoId);
  if (!produto) throw new AppError(`Produto ${produtoId} nao encontrado.`, 404);

  if (produto.tipo === 'simples' || produto.modo_kit === 'montado') {
    ajustarEstoqueProduto(db_, {
      produtoId,
      tipo: 'venda',
      delta: -quantidade,
      motivo,
      usuarioId,
      referenciaTipo,
      referenciaId,
    });
    return { snapshotComponentes: null };
  }

  // kit virtual: debita componentes diretamente, sem estoque proprio do kit.
  const componentes = obterKitComponentes(produtoId);
  if (componentes.length === 0) throw new AppError('Kit virtual sem componentes cadastrados.', 400);

  const snapshot = [];
  for (const c of componentes) {
    const delta = -(c.quantidade * quantidade);
    if (c.componente_tipo === 'produto') {
      const componenteProduto = db_.prepare('SELECT nome, preco_venda FROM produtos WHERE id = ?').get(c.produto_componente_id);
      ajustarEstoqueProduto(db_, {
        produtoId: c.produto_componente_id,
        tipo: 'venda',
        delta,
        motivo,
        usuarioId,
        referenciaTipo,
        referenciaId,
      });
      snapshot.push({
        componente_tipo: 'produto',
        produto_componente_id: c.produto_componente_id,
        nome: componenteProduto?.nome,
        quantidade: -delta,
        unidade: c.unidade,
        custo_referencia: componenteProduto?.preco_venda ?? null,
      });
    } else {
      const insumo = db_.prepare('SELECT nome, custo_unitario FROM insumos WHERE id = ?').get(c.insumo_componente_id);
      ajustarEstoqueInsumo(db_, {
        insumoId: c.insumo_componente_id,
        tipo: 'venda',
        delta,
        motivo,
        usuarioId,
        referenciaTipo,
        referenciaId,
      });
      snapshot.push({
        componente_tipo: 'insumo',
        insumo_componente_id: c.insumo_componente_id,
        nome: insumo?.nome,
        quantidade: -delta,
        unidade: c.unidade,
        custo_unitario_momento: insumo?.custo_unitario ?? null,
      });
    }
  }

  return { snapshotComponentes: snapshot };
}

module.exports = { obterKitComponentes, montarKit, debitarParaVenda };
