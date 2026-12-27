const { AppError } = require('./erros');
const { escalarReceita } = require('./escala');

const DIAS_ALERTA_CUSTO_DESATUALIZADO = 90;

/**
 * RF11/RF34: custo variavel (insumos, incluindo embalagens controladas como
 * insumo) de produzir `quantidadeDesejada` de uma receita. Nao calcula (lanca
 * erro) se algum insumo envolvido nao tiver custo cadastrado (convencionamos
 * custo_unitario === 0 como "nao cadastrado", ja que nenhum insumo real custa
 * zero) ou se a receita tiver rendimento_base_quantidade zerado.
 */
function calcularCustoVariavel(db, receita, quantidadeDesejada) {
  if (!receita.rendimento_base_quantidade) {
    throw new AppError(`Receita "${receita.nome}" esta com rendimento_base_quantidade zerado; nao e possivel calcular custo.`, 422);
  }

  const { fatorEscala, consumosPorInsumo } = escalarReceita(receita, quantidadeDesejada);

  const insumosSemCusto = [];
  const insumosCustoDesatualizado = [];
  let custoTotal = 0;

  const consumosComCusto = consumosPorInsumo.map((c) => {
    const insumo = db.prepare('SELECT id, nome, custo_unitario, custo_atualizado_em FROM insumos WHERE id = ?').get(c.insumoId);
    if (!insumo) {
      throw new AppError(`Insumo ${c.insumoId} usado na receita nao existe mais.`, 422);
    }
    if (!insumo.custo_unitario || insumo.custo_unitario <= 0) {
      insumosSemCusto.push({ insumo_id: insumo.id, insumo_nome: insumo.nome });
    } else {
      const diasDesdeAtualizacao =
        (Date.now() - new Date(insumo.custo_atualizado_em.replace(' ', 'T') + 'Z').getTime()) / 86400000;
      if (diasDesdeAtualizacao > DIAS_ALERTA_CUSTO_DESATUALIZADO) {
        insumosCustoDesatualizado.push({
          insumo_id: insumo.id,
          insumo_nome: insumo.nome,
          dias_desde_atualizacao: Math.floor(diasDesdeAtualizacao),
        });
      }
    }
    const custoItem = c.quantidade * (insumo.custo_unitario || 0);
    custoTotal += custoItem;
    return { insumo_id: insumo.id, insumo_nome: insumo.nome, quantidade: c.quantidade, unidade: c.unidade, custo_unitario: insumo.custo_unitario, custo_item: custoItem };
  });

  if (insumosSemCusto.length > 0) {
    const erro = new AppError('Nao e possivel calcular custo: ha insumo(s) sem custo unitario cadastrado.', 422);
    erro.detalhes = { insumos_sem_custo: insumosSemCusto };
    throw erro;
  }

  return {
    fatorEscala,
    custoTotalVariavel: custoTotal,
    consumos: consumosComCusto,
    alertasCustoDesatualizado: insumosCustoDesatualizado,
  };
}

function obterConfiguracaoCusto(db) {
  let config = db.prepare('SELECT * FROM configuracao_custo ORDER BY id DESC LIMIT 1').get();
  if (!config) {
    const info = db.prepare('INSERT INTO configuracao_custo DEFAULT VALUES').run();
    config = db.prepare('SELECT * FROM configuracao_custo WHERE id = ?').get(info.lastInsertRowid);
  }
  return config;
}

/**
 * RF17/RF32: custos indiretos (mao de obra + rateio de custo fixo) para o lote.
 * NAO escalam proporcionalmente ao tamanho do lote (RF17): mao de obra por lote
 * e' um valor fixo por producao, e o rateio de custo fixo e' baseado na producao
 * MENSAL estimada (nao no tamanho deste lote especifico).
 */
function calcularCustoIndireto(config, { unidadesDoLote, horasTrabalhadas }) {
  let maoDeObra = 0;
  if (config.mao_de_obra_tipo === 'por_lote') {
    maoDeObra = config.mao_de_obra_valor;
  } else if (config.mao_de_obra_tipo === 'por_hora') {
    maoDeObra = config.mao_de_obra_valor * (Number(horasTrabalhadas) || 0);
  }

  let custoFixoRateado = 0;
  if (config.producao_mensal_estimada > 0) {
    const custoFixoPorUnidade = config.custo_fixo_mensal / config.producao_mensal_estimada;
    custoFixoRateado = custoFixoPorUnidade * unidadesDoLote;
  }

  return { maoDeObra, custoFixoRateado, totalIndireto: maoDeObra + custoFixoRateado };
}

function calcularPrecoPorFormula(tipoSimulacao, custoUnitarioTotal, { markup, margem }, config) {
  if (tipoSimulacao === 'markup') {
    if (markup === undefined || markup < 0) throw new AppError('Informe markup >= 0 (ex.: 1.5 para 150%).', 400);
    return custoUnitarioTotal * (1 + Number(markup));
  }
  if (tipoSimulacao === 'margem') {
    if (margem === undefined || margem <= 0 || margem >= 1) throw new AppError('Informe margem entre 0 e 1 (exclusivo).', 400);
    return custoUnitarioTotal / (1 - Number(margem));
  }
  if (tipoSimulacao === 'margem_com_taxas') {
    if (margem === undefined || margem <= 0 || margem >= 1) throw new AppError('Informe margem entre 0 e 1 (exclusivo).', 400);
    const impostos = (config.impostos_percentual || 0) / 100;
    const taxas = (config.taxas_percentual || 0) / 100;
    const divisor = 1 - Number(margem) - impostos - taxas;
    if (divisor <= 0) throw new AppError('Margem + impostos + taxas somam 100% ou mais; ajuste os parametros.', 400);
    return custoUnitarioTotal / divisor;
  }
  throw new AppError('tipo_simulacao deve ser "markup", "margem" ou "margem_com_taxas".', 400);
}

module.exports = {
  calcularCustoVariavel,
  obterConfiguracaoCusto,
  calcularCustoIndireto,
  calcularPrecoPorFormula,
  DIAS_ALERTA_CUSTO_DESATUALIZADO,
};
