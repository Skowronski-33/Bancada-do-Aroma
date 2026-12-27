const express = require('express');
const db = require('../../db/connection');
const asyncHandler = require('../../utils/asyncHandler');
const { AppError } = require('../../utils/erros');
const { autenticar } = require('../../middleware/auth');
const { requerPermissao } = require('../../middleware/permissoes');
const { escalarReceita } = require('../../utils/escala');
const { tempoMinimoLiberacaoHoras } = require('../../utils/tipoProcesso');

const router = express.Router();
router.use(autenticar);

const TIPOS_RECEITA = ['parametrica_base', 'volumetrica', 'mistura_seca_fracionada', 'liquida_espumante'];
const TIPOS_PROCESSO = ['maceracao_curta', 'maceracao_longa', 'secagem', 'sem_espera'];
const TIPOS_COMPONENTE = ['insumo', 'blend', 'subpreparacao'];

function validarCorpoReceita(body) {
  const {
    nome,
    tipo,
    tipo_processo = 'sem_espera',
    rendimento_base_quantidade,
    rendimento_base_unidade,
    unidades_produzidas_rendimento_base,
    componentes,
  } = body;

  if (!nome || !tipo || !rendimento_base_quantidade || !rendimento_base_unidade || !unidades_produzidas_rendimento_base) {
    throw new AppError(
      'Informe nome, tipo, rendimento_base_quantidade, rendimento_base_unidade e unidades_produzidas_rendimento_base.',
      400
    );
  }
  if (!TIPOS_RECEITA.includes(tipo)) {
    throw new AppError(`tipo invalido. Use um de: ${TIPOS_RECEITA.join(', ')}`, 400);
  }
  if (!TIPOS_PROCESSO.includes(tipo_processo)) {
    throw new AppError(`tipo_processo invalido. Use um de: ${TIPOS_PROCESSO.join(', ')}`, 400);
  }
  if (!Array.isArray(componentes) || componentes.length === 0) {
    throw new AppError('A receita deve conter ao menos um componente (insumo, blend ou subpreparacao).', 400);
  }
  for (const c of componentes) {
    if (!TIPOS_COMPONENTE.includes(c.tipo_componente)) {
      throw new AppError(`componente.tipo_componente invalido: ${c.tipo_componente}`, 400);
    }
    if (!c.quantidade || Number(c.quantidade) <= 0) {
      throw new AppError('Cada componente precisa de quantidade numerica maior que zero.', 400);
    }
    if (!c.unidade) {
      throw new AppError('Cada componente precisa de unidade.', 400);
    }
    if (c.tipo_componente === 'insumo') {
      const insumo = db.prepare('SELECT id, unidade_uso FROM insumos WHERE id = ?').get(c.insumo_id);
      if (!insumo) throw new AppError(`Insumo ${c.insumo_id} nao encontrado.`, 400);
      if (insumo.unidade_uso !== c.unidade) {
        throw new AppError(
          `Componente de insumo ${c.insumo_id} deve usar a unidade de uso cadastrada no insumo ("${insumo.unidade_uso}"), recebido "${c.unidade}".`,
          400
        );
      }
    }
    if (c.tipo_componente === 'blend' && !db.prepare('SELECT id FROM blends WHERE id = ?').get(c.blend_id)) {
      throw new AppError(`Blend ${c.blend_id} nao encontrado.`, 400);
    }
    if (
      c.tipo_componente === 'subpreparacao' &&
      !db.prepare('SELECT id FROM subpreparacoes WHERE id = ?').get(c.subpreparacao_id)
    ) {
      throw new AppError(`Subpreparacao ${c.subpreparacao_id} nao encontrada.`, 400);
    }
  }

  const aditivos = body.aditivos || [];
  for (const a of aditivos) {
    if (!a.insumo_id || !db.prepare('SELECT id FROM insumos WHERE id = ?').get(a.insumo_id)) {
      throw new AppError(`Aditivo com insumo_id invalido: ${a.insumo_id}`, 400);
    }
    const min = Number(a.quantidade_minima);
    const pad = Number(a.quantidade_padrao);
    const max = Number(a.quantidade_maxima);
    if (!(min <= pad && pad <= max)) {
      throw new AppError('Em cada aditivo, quantidade_minima <= quantidade_padrao <= quantidade_maxima.', 400);
    }
    if (!a.unidade) throw new AppError('Cada aditivo precisa de unidade.', 400);
  }

  if (tipo === 'parametrica_base' && body.tipo_base_id) {
    if (!db.prepare('SELECT id FROM tipos_base WHERE id = ?').get(body.tipo_base_id)) {
      throw new AppError(`tipo_base_id ${body.tipo_base_id} nao encontrado.`, 400);
    }
  }
}

function inserirComponentesEAditivos(receitaId, body) {
  const inserirComponente = db.prepare(
    `INSERT INTO receita_componentes
      (receita_id, tipo_componente, insumo_id, blend_id, subpreparacao_id, quantidade, unidade, ordem)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  body.componentes.forEach((c, i) => {
    inserirComponente.run(
      receitaId,
      c.tipo_componente,
      c.tipo_componente === 'insumo' ? c.insumo_id : null,
      c.tipo_componente === 'blend' ? c.blend_id : null,
      c.tipo_componente === 'subpreparacao' ? c.subpreparacao_id : null,
      Number(c.quantidade),
      c.unidade,
      c.ordem ?? i
    );
  });

  const inserirAditivo = db.prepare(
    `INSERT INTO receita_aditivos
      (receita_id, insumo_id, quantidade_minima, quantidade_padrao, quantidade_maxima, unidade, condicao)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  (body.aditivos || []).forEach((a) => {
    inserirAditivo.run(
      receitaId,
      a.insumo_id,
      Number(a.quantidade_minima),
      Number(a.quantidade_padrao),
      Number(a.quantidade_maxima),
      a.unidade,
      a.condicao ?? null
    );
  });
}

router.get(
  '/',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const { status = 'ativa', nome } = req.query;
    let sql = 'SELECT * FROM receitas WHERE 1=1';
    const params = [];
    if (status !== 'todas') {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (nome) {
      sql += ' AND nome LIKE ?';
      params.push(`%${nome}%`);
    }
    sql += ' ORDER BY nome, versao DESC';
    res.json(db.prepare(sql).all(...params));
  })
);

router.get(
  '/:id',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(req.params.id);
    if (!receita) throw new AppError('Receita nao encontrada.', 404);

    const componentes = db
      .prepare(
        `SELECT rc.*, i.nome AS insumo_nome, b.nome AS blend_nome, s.nome AS subpreparacao_nome
         FROM receita_componentes rc
         LEFT JOIN insumos i ON i.id = rc.insumo_id
         LEFT JOIN blends b ON b.id = rc.blend_id
         LEFT JOIN subpreparacoes s ON s.id = rc.subpreparacao_id
         WHERE rc.receita_id = ? ORDER BY rc.ordem, rc.id`
      )
      .all(req.params.id);

    const aditivos = db
      .prepare(
        `SELECT ra.*, i.nome AS insumo_nome
         FROM receita_aditivos ra JOIN insumos i ON i.id = ra.insumo_id
         WHERE ra.receita_id = ?`
      )
      .all(req.params.id);

    res.json({ ...receita, componentes, aditivos });
  })
);

// RF05: cadastrar receita (nome deve ser unico entre as receitas ATIVAS).
router.post(
  '/',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const body = req.body || {};
    validarCorpoReceita(body);

    const conflito = db.prepare("SELECT id FROM receitas WHERE nome = ? AND status = 'ativa'").get(body.nome);
    if (conflito) {
      throw new AppError('Ja existe uma receita ativa com este nome. Use "nova versao" para alterar.', 409);
    }

    const criar = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO receitas
            (nome, versao, status, tipo, tipo_processo, tempo_minimo_liberacao_horas,
             rendimento_base_quantidade, rendimento_base_unidade, unidades_produzidas_rendimento_base,
             validade_dias, instrucoes_processo, temperatura_min, temperatura_max, tipo_base_id)
           VALUES (?, 1, 'ativa', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          body.nome,
          body.tipo,
          body.tipo_processo || 'sem_espera',
          tempoMinimoLiberacaoHoras(body.tipo_processo || 'sem_espera', body.tempo_minimo_liberacao_horas),
          Number(body.rendimento_base_quantidade),
          body.rendimento_base_unidade,
          Number(body.unidades_produzidas_rendimento_base),
          body.validade_dias ?? null,
          body.instrucoes_processo ?? null,
          body.temperatura_min ?? null,
          body.temperatura_max ?? null,
          body.tipo === 'parametrica_base' ? body.tipo_base_id ?? null : null
        );
      const receitaId = info.lastInsertRowid;
      inserirComponentesEAditivos(receitaId, body);
      return receitaId;
    });

    const receitaId = criar();
    res.status(201).json({ id: receitaId });
  })
);

// RF05: nova versao, preservando as anteriores (RNF15). Mantem o nome original.
router.post(
  '/:id/nova-versao',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const original = db.prepare('SELECT * FROM receitas WHERE id = ?').get(req.params.id);
    if (!original) throw new AppError('Receita nao encontrada.', 404);

    const body = { ...req.body, nome: original.nome };
    validarCorpoReceita(body);

    const criarVersao = db.transaction(() => {
      const { max_versao: maxVersao } = db
        .prepare('SELECT MAX(versao) AS max_versao FROM receitas WHERE nome = ?')
        .get(original.nome);
      const novaVersao = maxVersao + 1;

      db.prepare("UPDATE receitas SET status = 'inativa' WHERE nome = ? AND status = 'ativa'").run(original.nome);

      const info = db
        .prepare(
          `INSERT INTO receitas
            (nome, versao, status, tipo, tipo_processo, tempo_minimo_liberacao_horas,
             rendimento_base_quantidade, rendimento_base_unidade, unidades_produzidas_rendimento_base,
             validade_dias, instrucoes_processo, temperatura_min, temperatura_max, tipo_base_id)
           VALUES (?, ?, 'ativa', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          original.nome,
          novaVersao,
          body.tipo,
          body.tipo_processo || 'sem_espera',
          tempoMinimoLiberacaoHoras(body.tipo_processo || 'sem_espera', body.tempo_minimo_liberacao_horas),
          Number(body.rendimento_base_quantidade),
          body.rendimento_base_unidade,
          Number(body.unidades_produzidas_rendimento_base),
          body.validade_dias ?? null,
          body.instrucoes_processo ?? null,
          body.temperatura_min ?? null,
          body.temperatura_max ?? null,
          body.tipo === 'parametrica_base' ? body.tipo_base_id ?? null : null
        );
      const receitaId = info.lastInsertRowid;
      inserirComponentesEAditivos(receitaId, body);
      return { id: receitaId, versao: novaVersao };
    });

    res.status(201).json(criarVersao());
  })
);

// Campos nao-estruturais (nao afetam producoes ja' registradas); estrutura e' so' via nova-versao.
router.patch(
  '/:id',
  requerPermissao('receitas.escrever'),
  asyncHandler((req, res) => {
    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(req.params.id);
    if (!receita) throw new AppError('Receita nao encontrada.', 404);

    const { status, instrucoes_processo, temperatura_min, temperatura_max, validade_dias } = req.body || {};
    if (status && !['ativa', 'inativa'].includes(status)) {
      throw new AppError('status deve ser "ativa" ou "inativa".', 400);
    }

    db.prepare(
      `UPDATE receitas SET
        status = COALESCE(?, status),
        instrucoes_processo = COALESCE(?, instrucoes_processo),
        temperatura_min = COALESCE(?, temperatura_min),
        temperatura_max = COALESCE(?, temperatura_max),
        validade_dias = COALESCE(?, validade_dias),
        atualizado_em = datetime('now')
      WHERE id = ?`
    ).run(status ?? null, instrucoes_processo ?? null, temperatura_min ?? null, temperatura_max ?? null, validade_dias ?? null, req.params.id);

    res.json({ ok: true });
  })
);

// RF14: simula a escala de lote - NAO altera estoque, NAO cria producao.
router.post(
  '/:id/escala',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(req.params.id);
    if (!receita) throw new AppError('Receita nao encontrada.', 404);

    const { quantidade_desejada, unidade_desejada } = req.body || {};
    const quantidade = Number(quantidade_desejada);
    if (!quantidade || quantidade <= 0) {
      throw new AppError('Informe quantidade_desejada numerica maior que zero.', 400);
    }
    if (unidade_desejada && unidade_desejada !== receita.rendimento_base_unidade) {
      throw new AppError(
        `unidade_desejada deve ser igual a' unidade do rendimento base da receita ("${receita.rendimento_base_unidade}").`,
        400
      );
    }

    const { fatorEscala, consumosPorInsumo } = escalarReceita(receita, quantidade);

    const comNomeInsumo = consumosPorInsumo.map((c) => {
      const insumo = db.prepare('SELECT nome, unidade_uso, estoque_atual FROM insumos WHERE id = ?').get(c.insumoId);
      return {
        insumo_id: c.insumoId,
        insumo_nome: insumo?.nome,
        quantidade: c.quantidade,
        unidade: c.unidade,
        estoque_atual: insumo?.estoque_atual,
        estoque_suficiente: insumo ? insumo.estoque_atual >= c.quantidade : null,
      };
    });

    res.json({
      receita_id: receita.id,
      quantidade_desejada: quantidade,
      fator_escala: fatorEscala,
      unidades_produto_estimadas: Math.round(receita.unidades_produzidas_rendimento_base * fatorEscala * 1e6) / 1e6,
      consumos: comNomeInsumo,
    });
  })
);

// RF24: valida quantidades de aditivos escolhidas para um lote parametrico.
router.post(
  '/:id/validar-parametrica',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(req.params.id);
    if (!receita) throw new AppError('Receita nao encontrada.', 404);
    if (receita.tipo !== 'parametrica_base') {
      throw new AppError('Esta validacao e valida apenas para receitas do tipo parametrica_base.', 400);
    }

    const { quantidade_desejada, aditivos = [] } = req.body || {};
    const quantidade = Number(quantidade_desejada);
    if (!quantidade || quantidade <= 0) {
      throw new AppError('Informe quantidade_desejada numerica maior que zero.', 400);
    }
    const fatorEscala = quantidade / receita.rendimento_base_quantidade;

    const regrasAditivos = db.prepare('SELECT * FROM receita_aditivos WHERE receita_id = ?').all(receita.id);
    const escolhidosPorId = new Map(aditivos.map((a) => [Number(a.receita_aditivo_id), Number(a.quantidade)]));

    let somaAditivos = 0;
    const resultados = regrasAditivos.map((regra) => {
      const min = regra.quantidade_minima * fatorEscala;
      const padrao = regra.quantidade_padrao * fatorEscala;
      const max = regra.quantidade_maxima * fatorEscala;
      const quantidadeEscolhida = escolhidosPorId.has(regra.id) ? escolhidosPorId.get(regra.id) : padrao;
      somaAditivos += quantidadeEscolhida;
      return {
        receita_aditivo_id: regra.id,
        insumo_id: regra.insumo_id,
        unidade: regra.unidade,
        faixa: { minima: min, padrao, maxima: max },
        quantidade_escolhida: quantidadeEscolhida,
        dentro_da_faixa: quantidadeEscolhida >= min - 1e-9 && quantidadeEscolhida <= max + 1e-9,
        condicao: regra.condicao,
      };
    });

    let limitePercentual = null;
    let percentualTotal = null;
    let excedeLimite = false;
    if (receita.tipo_base_id) {
      const tipoBase = db.prepare('SELECT * FROM tipos_base WHERE id = ?').get(receita.tipo_base_id);
      if (tipoBase?.limite_total_percentual_aditivos != null) {
        limitePercentual = tipoBase.limite_total_percentual_aditivos;
        percentualTotal = (somaAditivos / quantidade) * 100;
        excedeLimite = percentualTotal > limitePercentual + 1e-9;
      }
    }

    const bloqueios = [];
    if (receita.tipo_base_id) {
      const regrasBloqueio = db
        .prepare("SELECT * FROM regras_base WHERE tipo_base_id = ? AND tipo_regra = 'bloqueio'")
        .all(receita.tipo_base_id);
      for (const regra of regrasBloqueio) {
        const escolhido = resultados.find((r) => r.insumo_id === regra.insumo_id && r.quantidade_escolhida > 0);
        if (escolhido) {
          bloqueios.push({ insumo_id: regra.insumo_id, descricao: regra.descricao });
        }
      }
    }

    res.json({
      fator_escala: fatorEscala,
      resultados,
      percentual_total_aditivos: percentualTotal,
      limite_percentual_aditivos: limitePercentual,
      excede_limite: excedeLimite,
      bloqueios,
      valido: resultados.every((r) => r.dentro_da_faixa) && !excedeLimite && bloqueios.length === 0,
    });
  })
);

// RF29: ficha de bancada - ingredientes ja calculados para o tamanho de lote escolhido.
router.get(
  '/:id/ficha-bancada',
  requerPermissao('receitas.ler'),
  asyncHandler((req, res) => {
    const receita = db.prepare('SELECT * FROM receitas WHERE id = ?').get(req.params.id);
    if (!receita) throw new AppError('Receita nao encontrada.', 404);

    const quantidade = Number(req.query.quantidade_desejada) || receita.rendimento_base_quantidade;
    const { fatorEscala, consumosPorInsumo } = escalarReceita(receita, quantidade);

    const ingredientes = consumosPorInsumo.map((c) => {
      const insumo = db.prepare('SELECT nome FROM insumos WHERE id = ?').get(c.insumoId);
      return { insumo_nome: insumo?.nome, quantidade: c.quantidade, unidade: c.unidade };
    });

    let faixasAditivos = [];
    if (receita.tipo === 'parametrica_base') {
      const aditivos = db
        .prepare(
          `SELECT ra.*, i.nome AS insumo_nome FROM receita_aditivos ra JOIN insumos i ON i.id = ra.insumo_id WHERE ra.receita_id = ?`
        )
        .all(receita.id);
      faixasAditivos = aditivos.map((a) => ({
        insumo_nome: a.insumo_nome,
        unidade: a.unidade,
        minima: a.quantidade_minima * fatorEscala,
        padrao: a.quantidade_padrao * fatorEscala,
        maxima: a.quantidade_maxima * fatorEscala,
        condicao: a.condicao,
      }));
    }

    res.json({
      receita_nome: receita.nome,
      versao: receita.versao,
      quantidade_lote: quantidade,
      unidade_lote: receita.rendimento_base_unidade,
      ingredientes,
      faixas_aditivos: faixasAditivos,
      ordem_preparo: receita.instrucoes_processo,
      temperatura_min: receita.temperatura_min,
      temperatura_max: receita.temperatura_max,
      // campos preenchidos a mao pela artesa durante a producao:
      campos_em_branco: { lote: null, data: null, rendimento_real: null, observacoes_sensoriais: null },
    });
  })
);

module.exports = router;
