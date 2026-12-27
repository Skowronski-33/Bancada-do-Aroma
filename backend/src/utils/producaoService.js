const { AppError } = require('./erros');
const { escalarReceita } = require('./escala');
const { ajustarEstoqueInsumo, ajustarEstoqueProduto } = require('./estoqueService');
const { paraDataUtc } = require('./datas');

/**
 * RF24: valida as quantidades de aditivos escolhidas para um lote de receita
 * parametrica_base contra as faixas cadastradas (receita_aditivos), o limite
 * percentual total da base (tipos_base) e as regras de bloqueio (regras_base).
 * Lanca AppError 400 se algo estiver fora do permitido.
 */
function validarEResolverAditivos(db, receita, fatorEscala, aditivosEscolhidos) {
  const regras = db.prepare('SELECT * FROM receita_aditivos WHERE receita_id = ?').all(receita.id);
  const escolhidosPorId = new Map((aditivosEscolhidos || []).map((a) => [Number(a.receita_aditivo_id), Number(a.quantidade)]));

  let somaAditivos = 0;
  const consumos = [];
  for (const regra of regras) {
    const min = regra.quantidade_minima * fatorEscala;
    const max = regra.quantidade_maxima * fatorEscala;
    const padrao = regra.quantidade_padrao * fatorEscala;
    const escolhida = escolhidosPorId.has(regra.id) ? escolhidosPorId.get(regra.id) : padrao;

    if (escolhida < min - 1e-9 || escolhida > max + 1e-9) {
      throw new AppError(
        `Aditivo (receita_aditivo_id=${regra.id}) fora da faixa permitida para este tamanho de lote: ${min.toFixed(3)} a ${max.toFixed(3)} ${regra.unidade}, informado ${escolhida}.`,
        400
      );
    }
    somaAditivos += escolhida;
    if (escolhida > 0) {
      consumos.push({ insumoId: regra.insumo_id, quantidade: escolhida, unidade: regra.unidade, origemTipo: 'aditivo_parametrico', receitaComponenteId: null });
    }
  }

  if (receita.tipo_base_id) {
    const tipoBase = db.prepare('SELECT * FROM tipos_base WHERE id = ?').get(receita.tipo_base_id);
    if (tipoBase?.limite_total_percentual_aditivos != null) {
      const quantidadeDesejadaTotal = receita.rendimento_base_quantidade * fatorEscala;
      const percentual = (somaAditivos / quantidadeDesejadaTotal) * 100;
      if (percentual > tipoBase.limite_total_percentual_aditivos + 1e-9) {
        throw new AppError(
          `Soma dos aditivos (${percentual.toFixed(2)}%) excede o limite da base "${tipoBase.nome}" (${tipoBase.limite_total_percentual_aditivos}%).`,
          400
        );
      }
    }

    const regrasBloqueio = db
      .prepare("SELECT * FROM regras_base WHERE tipo_base_id = ? AND tipo_regra = 'bloqueio'")
      .all(receita.tipo_base_id);
    for (const r of regrasBloqueio) {
      const usado = consumos.find((c) => c.insumoId === r.insumo_id && c.quantidade > 0);
      if (usado) {
        throw new AppError(`Uso bloqueado para esta base: ${r.descricao || 'insumo nao permitido nesta base.'}`, 400);
      }
    }
  }

  return consumos;
}

function agruparConsumosPorInsumo(listasDeConsumos) {
  const porInsumo = new Map();
  for (const lista of listasDeConsumos) {
    for (const c of lista) {
      const atual = porInsumo.get(c.insumoId) || { insumoId: c.insumoId, quantidade: 0, unidade: c.unidade, origens: [] };
      atual.quantidade += c.quantidade;
      atual.origens.push(c);
      porInsumo.set(c.insumoId, atual);
    }
  }
  return [...porInsumo.values()];
}

/**
 * RF06/RF14/RF19/RF24/RF27: cria uma producao no status "em_preparo".
 * Valida e debita TODOS os insumos (incluindo aditivos parametricos resolvidos)
 * em uma unica transacao, e grava o snapshot de consumo (ProducaoInsumo).
 * Deve ser chamada dentro de db.transaction (feito pelo caller via idempotencia).
 */
function criarProducao(db, { receitaId, produtoId, quantidadeDesejada, unidadeDesejada, aditivosEscolhidos, usuarioId, estoqueIntermediarioUsado }) {
  const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(receitaId);
  if (!receita) throw new AppError('Receita nao encontrada.', 404);
  if (receita.status !== 'ativa') throw new AppError('So e possivel produzir a partir de uma receita ativa.', 400);
  if (unidadeDesejada && unidadeDesejada !== receita.rendimento_base_unidade) {
    throw new AppError(`unidade_desejada deve ser "${receita.rendimento_base_unidade}" (unidade do rendimento base).`, 400);
  }

  const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(produtoId);
  if (!produto) throw new AppError('Produto nao encontrado.', 404);
  if (produto.tipo !== 'simples') throw new AppError('Producao so credita estoque de produtos simples.', 400);
  if (!produto.conteudo_liquido_quantidade || produto.conteudo_liquido_quantidade <= 0) {
    throw new AppError('Produto precisa de conteudo_liquido_quantidade cadastrado para calcular o rendimento teorico (RF28).', 400);
  }

  // RF31: parte do lote pode vir de sobra a granel/subpreparacao ja disponivel,
  // reduzindo o quanto precisa ser fabricado do zero a partir de insumo cru.
  const itensIntermediarioUsados = [];
  let quantidadeAFabricar = quantidadeDesejada;
  if (Array.isArray(estoqueIntermediarioUsado) && estoqueIntermediarioUsado.length > 0) {
    let somaUsada = 0;
    for (const uso of estoqueIntermediarioUsado) {
      const item = db.prepare('SELECT * FROM estoque_intermediario WHERE id = ?').get(uso.id);
      if (!item) throw new AppError(`Estoque intermediario ${uso.id} nao encontrado.`, 404);
      if (item.status !== 'disponivel') throw new AppError(`Estoque intermediario ${uso.id} ja foi consumido.`, 400);
      if (item.receita_compativel_id !== receitaId) {
        throw new AppError(`Estoque intermediario ${uso.id} nao e compativel com a receita escolhida.`, 400);
      }
      const quantidadeUsar = Number(uso.quantidade);
      if (!quantidadeUsar || quantidadeUsar <= 0 || quantidadeUsar > item.quantidade + 1e-9) {
        throw new AppError(`Quantidade invalida para estoque intermediario ${uso.id} (disponivel: ${item.quantidade}).`, 400);
      }
      somaUsada += quantidadeUsar;
      itensIntermediarioUsados.push({ item, quantidadeUsar });
    }
    if (somaUsada > quantidadeDesejada + 1e-9) {
      throw new AppError('A soma do estoque intermediario usado nao pode exceder a quantidade desejada do lote.', 400);
    }
    quantidadeAFabricar = quantidadeDesejada - somaUsada;
  }

  const { fatorEscala, consumosPorInsumo: consumosComponentes } =
    quantidadeAFabricar > 0 ? escalarReceita(receita, quantidadeAFabricar) : { fatorEscala: 0, consumosPorInsumo: [] };

  let consumosAditivos = [];
  if (receita.tipo === 'parametrica_base' && quantidadeAFabricar > 0) {
    consumosAditivos = validarEResolverAditivos(db, receita, fatorEscala, aditivosEscolhidos);
  }

  const consumosFinais = agruparConsumosPorInsumo([consumosComponentes, consumosAditivos]);

  const tempoMinimoHoras = receita.tempo_minimo_liberacao_horas || 0;

  const infoProducao = db
    .prepare(
      `INSERT INTO producoes
        (receita_id, receita_versao, produto_id, quantidade_desejada, unidade_desejada, fator_escala,
         status, data_prevista_liberacao, rendimento_teorico_quantidade, rendimento_teorico_unidade,
         rendimento_teorico_unidades, usuario_criacao_id)
       VALUES (?, ?, ?, ?, ?, ?, 'em_preparo', datetime('now', ?), ?, ?, ?, ?)`
    )
    .run(
      receitaId,
      receita.versao,
      produtoId,
      quantidadeDesejada,
      unidadeDesejada || receita.rendimento_base_unidade,
      fatorEscala,
      `+${tempoMinimoHoras} hours`,
      quantidadeDesejada,
      receita.rendimento_base_unidade,
      Math.floor(quantidadeDesejada / produto.conteudo_liquido_quantidade),
      usuarioId
    );
  const producaoId = infoProducao.lastInsertRowid;

  const inserirSnapshot = db.prepare(
    `INSERT INTO producao_insumos
      (producao_id, insumo_id, origem_tipo, receita_componente_id, quantidade_consumida, unidade, custo_unitario_momento, custo_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const consumo of consumosFinais) {
    const insumo = db.prepare('SELECT nome, custo_unitario FROM insumos WHERE id = ?').get(consumo.insumoId);
    if (!insumo) throw new AppError(`Insumo ${consumo.insumoId} referenciado pela receita nao existe mais.`, 400);

    ajustarEstoqueInsumo(db, {
      insumoId: consumo.insumoId,
      tipo: 'consumo_producao',
      delta: -consumo.quantidade,
      motivo: `Consumo na producao #${producaoId}`,
      usuarioId,
      referenciaTipo: 'producao',
      referenciaId: producaoId,
    });

    const origemTipo = consumo.origens[0]?.origemTipo === 'aditivo_parametrico' ? 'insumo_direto' : consumo.origens[0]?.origemTipo || 'insumo_direto';
    inserirSnapshot.run(
      producaoId,
      consumo.insumoId,
      origemTipo,
      consumo.origens[0]?.receitaComponenteId ?? null,
      consumo.quantidade,
      consumo.unidade,
      insumo.custo_unitario,
      consumo.quantidade * insumo.custo_unitario
    );
  }

  // RF31: decrementa (ou consome totalmente) o estoque intermediario usado neste lote.
  for (const { item, quantidadeUsar } of itensIntermediarioUsados) {
    const restante = item.quantidade - quantidadeUsar;
    if (restante <= 1e-9) {
      db.prepare("UPDATE estoque_intermediario SET quantidade = 0, status = 'consumido' WHERE id = ?").run(item.id);
    } else {
      db.prepare('UPDATE estoque_intermediario SET quantidade = ? WHERE id = ?').run(restante, item.id);
    }
  }

  return db.prepare('SELECT * FROM producoes WHERE id = ?').get(producaoId);
}

/**
 * RF27/RF28: libera uma producao, informando o rendimento real (contagem de
 * embalagens efetivamente envasadas). Credita o estoque do produto na
 * quantidade real e registra sobra a granel/perda/excedente quando diferente
 * do teorico. So' permite liberar apos data_prevista_liberacao.
 */
function liberarProducao(db, { producaoId, rendimentoRealUnidades, diferencaTipo, usuarioId }) {
  const producao = db.prepare('SELECT * FROM producoes WHERE id = ?').get(producaoId);
  if (!producao) throw new AppError('Producao nao encontrada.', 404);
  if (producao.status === 'liberado') throw new AppError('Producao ja foi liberada.', 409);

  if (paraDataUtc(producao.data_prevista_liberacao) > new Date()) {
    throw new AppError(
      `Esta producao so pode ser liberada a partir de ${producao.data_prevista_liberacao} (tempo minimo de descanso/secagem/maceracao).`,
      409
    );
  }

  const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(producao.receita_id);
  const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(producao.produto_id);

  const teorico = producao.rendimento_teorico_unidades;
  const real = Number(rendimentoRealUnidades);
  if (!Number.isInteger(real) || real < 0) {
    throw new AppError('rendimento_real_unidades deve ser um inteiro >= 0.', 400);
  }

  let diferencaQuantidade = null;
  let tipoFinal = null;
  if (real < teorico) {
    if (!['sobra_granel', 'perda'].includes(diferencaTipo)) {
      throw new AppError('Rendimento real menor que o teorico: informe diferenca_tipo "sobra_granel" ou "perda".', 400);
    }
    tipoFinal = diferencaTipo;
    diferencaQuantidade = (teorico - real) * produto.conteudo_liquido_quantidade;
  } else if (real > teorico) {
    tipoFinal = 'excedente';
    diferencaQuantidade = (real - teorico) * produto.conteudo_liquido_quantidade;
  }

  const validadeDias = produto.validade_dias ?? receita.validade_dias;
  const validadeLote = validadeDias
    ? db.prepare("SELECT datetime('now', ?) AS v").get(`+${validadeDias} days`).v
    : null;

  db.prepare(
    `UPDATE producoes SET
      status = 'liberado',
      data_liberacao = datetime('now'),
      validade_lote = ?,
      rendimento_real_unidades = ?,
      diferenca_tipo = ?,
      diferenca_quantidade = ?,
      usuario_liberacao_id = ?,
      atualizado_em = datetime('now')
    WHERE id = ?`
  ).run(validadeLote, real, tipoFinal, diferencaQuantidade, usuarioId, producaoId);

  if (real > 0) {
    ajustarEstoqueProduto(db, {
      produtoId: producao.produto_id,
      tipo: 'credito_producao',
      delta: real,
      motivo: `Liberacao da producao #${producaoId}`,
      usuarioId,
      referenciaTipo: 'producao',
      referenciaId: producaoId,
    });
  }

  if (tipoFinal === 'sobra_granel' && diferencaQuantidade > 0) {
    db.prepare(
      `INSERT INTO estoque_intermediario
        (tipo_origem, producao_origem_id, receita_compativel_id, quantidade, unidade, status)
       VALUES ('sobra_producao', ?, ?, ?, ?, 'disponivel')`
    ).run(producaoId, producao.receita_id, diferencaQuantidade, receita.rendimento_base_unidade);
  }

  return db.prepare('SELECT * FROM producoes WHERE id = ?').get(producaoId);
}

module.exports = { criarProducao, liberarProducao };
