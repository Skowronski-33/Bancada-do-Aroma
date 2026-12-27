const db = require('../db/connection');

function obterComponentesDaReceita(receitaId) {
  return db.prepare('SELECT * FROM receita_componentes WHERE receita_id = ? ORDER BY ordem, id').all(receitaId);
}

/**
 * Resolve um ReceitaComponente (ja com a quantidade JA escalada para o tamanho do
 * lote desejado) ate' a lista de consumos reais em nivel de Insumo. Blends sao
 * divididos pelo percentual de cada essencia (RF25); subpreparacoes sao divididas
 * proporcionalmente ao quanto da subpreparacao e' necessario frente ao seu
 * rendimento (RF26). Insumo direto retorna 1 item.
 */
function resolverConsumoInsumos(componente, quantidadeEscalada) {
  if (componente.tipo_componente === 'insumo') {
    return [
      {
        insumoId: componente.insumo_id,
        quantidade: quantidadeEscalada,
        unidade: componente.unidade,
        origemTipo: 'insumo_direto',
        receitaComponenteId: componente.id,
      },
    ];
  }

  if (componente.tipo_componente === 'blend') {
    const itens = db.prepare('SELECT * FROM blend_itens WHERE blend_id = ?').all(componente.blend_id);
    return itens.map((item) => ({
      insumoId: item.insumo_id,
      quantidade: quantidadeEscalada * (item.percentual / 100),
      unidade: componente.unidade,
      origemTipo: 'blend',
      receitaComponenteId: componente.id,
    }));
  }

  if (componente.tipo_componente === 'subpreparacao') {
    const sub = db.prepare('SELECT * FROM subpreparacoes WHERE id = ?').get(componente.subpreparacao_id);
    const itens = db
      .prepare('SELECT * FROM subpreparacao_itens WHERE subpreparacao_id = ?')
      .all(componente.subpreparacao_id);
    const proporcao = sub && sub.rendimento_quantidade ? quantidadeEscalada / sub.rendimento_quantidade : 0;
    return itens.map((item) => ({
      insumoId: item.insumo_id,
      quantidade: item.quantidade * proporcao,
      unidade: item.unidade,
      origemTipo: 'subpreparacao',
      receitaComponenteId: componente.id,
    }));
  }

  throw new Error(`tipo_componente desconhecido: ${componente.tipo_componente}`);
}

/**
 * RF14: calcula o fator de escala e as quantidades de insumo necessarias para
 * produzir `quantidadeDesejada` (na unidade do rendimento base) de uma receita.
 * Agrupa por insumo (um mesmo insumo pode vir de mais de um componente/blend).
 * Nao altera estoque nem gera producao - uso em simulacao (RF14/RF17) e como
 * base para a producao de fato debitar o estoque (RF06).
 */
function escalarReceita(receita, quantidadeDesejada) {
  if (!receita.rendimento_base_quantidade) {
    throw new Error('Receita sem rendimento_base_quantidade definido.');
  }
  const fatorEscala = quantidadeDesejada / receita.rendimento_base_quantidade;
  const componentes = obterComponentesDaReceita(receita.id);

  const consumos = [];
  for (const componente of componentes) {
    const quantidadeEscalada = componente.quantidade * fatorEscala;
    consumos.push(...resolverConsumoInsumos(componente, quantidadeEscalada));
  }

  const porInsumo = new Map();
  for (const c of consumos) {
    const atual = porInsumo.get(c.insumoId) || {
      insumoId: c.insumoId,
      quantidade: 0,
      unidade: c.unidade,
      origens: [],
    };
    atual.quantidade += c.quantidade;
    atual.origens.push({ origemTipo: c.origemTipo, receitaComponenteId: c.receitaComponenteId, quantidade: c.quantidade });
    porInsumo.set(c.insumoId, atual);
  }

  return {
    fatorEscala,
    consumosPorInsumo: [...porInsumo.values()],
  };
}

module.exports = { obterComponentesDaReceita, resolverConsumoInsumos, escalarReceita };
