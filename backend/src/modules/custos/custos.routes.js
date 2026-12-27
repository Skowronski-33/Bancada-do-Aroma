const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');
const {
  calcularCustoVariavel,
  obterConfiguracaoCusto,
  calcularCustoIndireto,
  calcularPrecoPorFormula,
} = require('../../utils/custoService');

const router = express.Router();
router.use(autenticar);

router.get(
  '/configuracao',
  requerPermissao('custos.ler'),
  asyncHandler((req, res) => {
    res.json(obterConfiguracaoCusto(db));
  })
);

// RF32: parametros de precificacao (mao de obra, custo fixo, impostos/taxas).
router.put(
  '/configuracao',
  requerPermissao('custos.escrever'),
  asyncHandler((req, res) => {
    const atual = obterConfiguracaoCusto(db);
    const {
      mao_de_obra_tipo,
      mao_de_obra_valor,
      custo_fixo_mensal,
      producao_mensal_estimada,
      impostos_percentual,
      taxas_percentual,
    } = req.body || {};

    if (mao_de_obra_tipo && !['por_lote', 'por_hora'].includes(mao_de_obra_tipo)) {
      throw new AppError('mao_de_obra_tipo deve ser "por_lote" ou "por_hora".', 400);
    }

    db.prepare(
      `UPDATE configuracao_custo SET
        mao_de_obra_tipo = COALESCE(?, mao_de_obra_tipo),
        mao_de_obra_valor = COALESCE(?, mao_de_obra_valor),
        custo_fixo_mensal = COALESCE(?, custo_fixo_mensal),
        producao_mensal_estimada = COALESCE(?, producao_mensal_estimada),
        impostos_percentual = COALESCE(?, impostos_percentual),
        taxas_percentual = COALESCE(?, taxas_percentual),
        atualizado_em = datetime('now')
      WHERE id = ?`
    ).run(
      mao_de_obra_tipo ?? null,
      mao_de_obra_valor === undefined ? null : Number(mao_de_obra_valor),
      custo_fixo_mensal === undefined ? null : Number(custo_fixo_mensal),
      producao_mensal_estimada === undefined ? null : Number(producao_mensal_estimada),
      impostos_percentual === undefined ? null : Number(impostos_percentual),
      taxas_percentual === undefined ? null : Number(taxas_percentual),
      atual.id
    );

    res.json(obterConfiguracaoCusto(db));
  })
);

// RF11: custo total de producao (no tamanho de lote informado) e custo por unidade.
router.post(
  '/calcular',
  requerPermissao('custos.ler'),
  asyncHandler((req, res) => {
    const { receita_id, quantidade_desejada } = req.body || {};
    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(receita_id);
    if (!receita) throw new AppError('Receita nao encontrada.', 404);

    const quantidade = Number(quantidade_desejada) || receita.rendimento_base_quantidade;
    const resultado = calcularCustoVariavel(db, receita, quantidade);
    const unidadesLote = Math.round(receita.unidades_produzidas_rendimento_base * resultado.fatorEscala);

    res.json({
      receita_id: receita.id,
      quantidade_desejada: quantidade,
      custo_total_variavel: resultado.custoTotalVariavel,
      unidades_estimadas: unidadesLote,
      custo_por_unidade: unidadesLote > 0 ? resultado.custoTotalVariavel / unidadesLote : null,
      consumos: resultado.consumos,
      alertas_custo_desatualizado: resultado.alertasCustoDesatualizado,
    });
  })
);

// RF17/RF33/RF35: simula preco de venda (markup, margem ou margem com taxas),
// com ou sem custos indiretos (RF32), e salva snapshot da simulacao.
router.post(
  '/simular',
  requerPermissao('custos.ler'),
  asyncHandler((req, res) => {
    const { produto_id, quantidade_desejada, tipo_simulacao, markup, margem, horas_trabalhadas, incluir_indiretos } =
      req.body || {};

    const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(produto_id);
    if (!produto) throw new AppError('Produto nao encontrado.', 404);
    if (!produto.receita_id) throw new AppError('Produto nao tem receita de origem vinculada.', 400);

    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(produto.receita_id);
    const quantidade = Number(quantidade_desejada) || receita.rendimento_base_quantidade;

    const custoVariavel = calcularCustoVariavel(db, receita, quantidade);
    const unidadesLote = Math.round(receita.unidades_produzidas_rendimento_base * custoVariavel.fatorEscala);
    if (unidadesLote <= 0) throw new AppError('Lote resultaria em zero unidades; ajuste quantidade_desejada.', 400);

    const config = obterConfiguracaoCusto(db);
    let custoIndireto = { maoDeObra: 0, custoFixoRateado: 0, totalIndireto: 0 };
    if (incluir_indiretos) {
      custoIndireto = calcularCustoIndireto(config, { unidadesDoLote: unidadesLote, horasTrabalhadas: horas_trabalhadas });
    }

    const custoVariavelUnitario = custoVariavel.custoTotalVariavel / unidadesLote;
    const custoUnitarioTotal = (custoVariavel.custoTotalVariavel + custoIndireto.totalIndireto) / unidadesLote;

    const preco = calcularPrecoPorFormula(tipo_simulacao, custoUnitarioTotal, { markup, margem }, config);

    const lucroPorUnidade = preco - custoUnitarioTotal;
    const margemContribuicaoPercentual = preco > 0 ? ((preco - custoVariavelUnitario) / preco) * 100 : null;
    const denominadorPontoEquilibrio = preco - custoVariavelUnitario;
    const pontoEquilibrioUnidadesMes =
      config.custo_fixo_mensal > 0 && denominadorPontoEquilibrio > 0 ? config.custo_fixo_mensal / denominadorPontoEquilibrio : null;
    const faturamentoMinimoEstimado = pontoEquilibrioUnidadesMes ? pontoEquilibrioUnidadesMes * preco : null;

    const parametrosEntrada = { quantidade_desejada: quantidade, tipo_simulacao, markup, margem, horas_trabalhadas, incluir_indiretos };
    const custosIndiretosSnapshot = incluir_indiretos ? { ...custoIndireto, config } : null;

    const info = db
      .prepare(
        `INSERT INTO simulacoes_custo
          (produto_id, receita_id, tipo_simulacao, parametros_entrada, custos_insumo_snapshot, custos_indiretos_snapshot, preco_resultante, usuario_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        produto.id,
        receita.id,
        tipo_simulacao,
        JSON.stringify(parametrosEntrada),
        JSON.stringify(custoVariavel.consumos),
        custosIndiretosSnapshot ? JSON.stringify(custosIndiretosSnapshot) : null,
        preco,
        req.usuario.id
      );

    res.status(201).json({
      simulacao_id: info.lastInsertRowid,
      produto_id: produto.id,
      receita_id: receita.id,
      unidades_lote: unidadesLote,
      custo_variavel_unitario: custoVariavelUnitario,
      custo_unitario_total: custoUnitarioTotal,
      custo_indireto: custoIndireto,
      preco_resultante: preco,
      lucro_por_unidade: lucroPorUnidade,
      margem_contribuicao_percentual: margemContribuicaoPercentual,
      ponto_equilibrio_unidades_mes: pontoEquilibrioUnidadesMes,
      faturamento_minimo_estimado: faturamentoMinimoEstimado,
      preco_abaixo_do_custo: preco < custoUnitarioTotal,
      alertas_custo_desatualizado: custoVariavel.alertasCustoDesatualizado,
    });
  })
);

// RF35: historico de simulacoes de um produto.
router.get(
  '/simulacoes',
  requerPermissao('custos.ler'),
  asyncHandler((req, res) => {
    const { produto_id } = req.query;
    let sql = 'SELECT * FROM simulacoes_custo WHERE 1=1';
    const params = [];
    if (produto_id) {
      sql += ' AND produto_id = ?';
      params.push(produto_id);
    }
    sql += ' ORDER BY criado_em DESC';
    const linhas = db.prepare(sql).all(...params);
    res.json(
      linhas.map((l) => ({
        ...l,
        parametros_entrada: JSON.parse(l.parametros_entrada),
        custos_insumo_snapshot: JSON.parse(l.custos_insumo_snapshot),
        custos_indiretos_snapshot: l.custos_indiretos_snapshot ? JSON.parse(l.custos_indiretos_snapshot) : null,
      }))
    );
  })
);

// RF33/RF34: aplica o preco simulado ao produto; exige confirmacao explicita se ficar abaixo do custo.
router.post(
  '/simulacoes/:id/aplicar',
  requerPermissao('custos.escrever'),
  asyncHandler((req, res) => {
    const simulacao = db.prepare('SELECT * FROM simulacoes_custo WHERE id = ?').get(req.params.id);
    if (!simulacao) throw new AppError('Simulacao nao encontrada.', 404);

    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(simulacao.receita_id);
    const custoVariavel = calcularCustoVariavel(db, receita, JSON.parse(simulacao.parametros_entrada).quantidade_desejada);
    const indiretos = simulacao.custos_indiretos_snapshot ? JSON.parse(simulacao.custos_indiretos_snapshot).totalIndireto : 0;
    const unidadesLote = Math.round(receita.unidades_produzidas_rendimento_base * custoVariavel.fatorEscala);
    const custoUnitarioTotal = (custoVariavel.custoTotalVariavel + indiretos) / unidadesLote;

    if (simulacao.preco_resultante < custoUnitarioTotal && !req.body?.confirmar) {
      const erro = new AppError('O preco simulado fica ABAIXO do custo unitario total. Reenvie com confirmar=true para aplicar mesmo assim.', 409);
      erro.detalhes = { custo_unitario_total: custoUnitarioTotal, preco_resultante: simulacao.preco_resultante };
      throw erro;
    }

    db.prepare("UPDATE produtos SET preco_venda = ?, atualizado_em = datetime('now') WHERE id = ?").run(
      simulacao.preco_resultante,
      simulacao.produto_id
    );

    res.json({ ok: true, produto_id: simulacao.produto_id, preco_aplicado: simulacao.preco_resultante });
  })
);

module.exports = router;
