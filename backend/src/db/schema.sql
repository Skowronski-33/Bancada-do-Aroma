-- ============================================================================
-- Schema do banco (SQLite) - Sistema de Estoque, Receitas e Producao
-- Gerado a partir do documento de requisitos (entidades, secao 3).
-- Organizado por fase do MVP (comentarios indicam a fase de implementacao).
-- ============================================================================

PRAGMA foreign_keys = ON;

-- ============================================================================
-- FASE 1 - RF01, RF02, RF20: autenticacao, perfis, permissoes
-- ============================================================================

CREATE TABLE IF NOT EXISTS perfis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,         -- 'Proprietaria', 'Colaboradora'
  descricao TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  login TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  perfil_id INTEGER NOT NULL REFERENCES perfis(id),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Log de tentativas de acesso (RNF10)
CREATE TABLE IF NOT EXISTS tentativas_login (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  login TEXT NOT NULL,
  sucesso INTEGER NOT NULL CHECK (sucesso IN (0,1)),
  ip TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Tokens de sessao emitidos no login (autenticacao simples por token)
CREATE TABLE IF NOT EXISTS tokens_sessao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  token TEXT NOT NULL UNIQUE,
  expira_em TEXT NOT NULL,
  revogado INTEGER NOT NULL DEFAULT 0 CHECK (revogado IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Matriz de permissoes por perfil (RF20).
-- chave_permissao: string fixa definida no codigo, ex. 'insumo.criar', 'receita.editar',
-- 'producao.criar', 'producao.liberar', 'venda.criar', 'custo.ver', 'usuario.gerenciar'.
CREATE TABLE IF NOT EXISTS permissoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  perfil_id INTEGER NOT NULL REFERENCES perfis(id),
  chave_permissao TEXT NOT NULL,
  permitido INTEGER NOT NULL DEFAULT 1 CHECK (permitido IN (0,1)),
  UNIQUE (perfil_id, chave_permissao)
);

-- ============================================================================
-- FASE 2 - RF03, RF04, RF18: insumos e movimentacoes de estoque
-- ============================================================================

CREATE TABLE IF NOT EXISTS insumos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN (
    'materia_prima', 'embalagem_primaria', 'embalagem_secundaria',
    'acabamento_decorativo', 'rotulo', 'erva_seca', 'corante', 'outro'
  )),
  unidade_estoque TEXT NOT NULL,     -- unidade em que o saldo e' guardado (ex: kg, ml, un)
  unidade_uso TEXT NOT NULL,         -- unidade em que e' especificado na receita (ex: g, cm)
  -- 1 unidade_uso equivale a (fator_conversao_uso_para_estoque) unidades_estoque
  fator_conversao_uso_para_estoque REAL NOT NULL DEFAULT 1,
  densidade_g_ml REAL,               -- opcional, para conversao ml <-> g
  fator_perda REAL,                  -- opcional, percentual de perda esperado no uso
  custo_unitario REAL NOT NULL DEFAULT 0,   -- custo por unidade_estoque
  custo_atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  estoque_minimo REAL NOT NULL DEFAULT 0,
  estoque_atual REAL NOT NULL DEFAULT 0,    -- sempre derivado de movimentos_estoque
  observacao TEXT,                   -- anotacoes sensoriais/visuais (RF15)
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_insumos_categoria ON insumos(categoria);

-- Unidades caseiras por insumo (RF26): 1 unidade_caseira = equivalente_quantidade equivalente_unidade
CREATE TABLE IF NOT EXISTS conversoes_unidade (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  insumo_id INTEGER NOT NULL REFERENCES insumos(id),
  unidade_caseira TEXT NOT NULL,     -- 'gota', 'colher de sopa', 'cm de fita'
  equivalente_quantidade REAL NOT NULL,
  equivalente_unidade TEXT NOT NULL, -- 'ml', 'g', 'cm'
  UNIQUE (insumo_id, unidade_caseira)
);

-- Toda movimentacao de estoque (insumo OU produto, nunca os dois).
CREATE TABLE IF NOT EXISTS movimentos_estoque (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  insumo_id INTEGER REFERENCES insumos(id),
  produto_id INTEGER REFERENCES produtos(id),
  tipo TEXT NOT NULL CHECK (tipo IN (
    'saldo_inicial', 'entrada_compra', 'ajuste_manual', 'perda_quebra',
    'consumo_producao', 'credito_producao', 'venda', 'montagem_kit_consumo',
    'montagem_kit_credito', 'devolucao_correcao', 'estoque_intermediario_entrada',
    'estoque_intermediario_consumo'
  )),
  quantidade REAL NOT NULL,          -- delta aplicado ao saldo (positivo ou negativo)
  saldo_anterior REAL NOT NULL,
  saldo_posterior REAL NOT NULL,
  data TEXT NOT NULL DEFAULT (datetime('now')),
  motivo TEXT,
  usuario_id INTEGER REFERENCES usuarios(id),
  referencia_tipo TEXT,              -- 'producao', 'venda', 'kit', null
  referencia_id INTEGER,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK ((insumo_id IS NOT NULL AND produto_id IS NULL) OR (insumo_id IS NULL AND produto_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_mov_insumo ON movimentos_estoque(insumo_id);
CREATE INDEX IF NOT EXISTS idx_mov_produto ON movimentos_estoque(produto_id);
CREATE INDEX IF NOT EXISTS idx_mov_referencia ON movimentos_estoque(referencia_tipo, referencia_id);

-- Chaves de idempotencia (RF19, RNF06): usadas por qualquer rota transacional
-- (producao, venda, ajuste manual, montagem de kit). PK composta trava concorrencia
-- do mesmo retry via UNIQUE/INSERT imediato.
CREATE TABLE IF NOT EXISTS idempotencia (
  chave TEXT NOT NULL,
  rota TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('processando', 'concluido')),
  resposta_status INTEGER,
  resposta_body TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (chave, rota)
);

-- ============================================================================
-- FASE 3 - RF05, RF24, RF14: receitas, tipos, componentes, escala
-- ============================================================================

CREATE TABLE IF NOT EXISTS receitas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'inativa')),
  tipo TEXT NOT NULL CHECK (tipo IN (
    'parametrica_base', 'volumetrica', 'mistura_seca_fracionada', 'liquida_espumante'
  )),
  tipo_processo TEXT NOT NULL DEFAULT 'sem_espera' CHECK (tipo_processo IN (
    'maceracao_curta', 'maceracao_longa', 'secagem', 'sem_espera'
  )),
  tempo_minimo_liberacao_horas REAL NOT NULL DEFAULT 0,  -- derivado de tipo_processo
  rendimento_base_quantidade REAL NOT NULL,
  rendimento_base_unidade TEXT NOT NULL,
  unidades_produzidas_rendimento_base INTEGER NOT NULL,
  validade_dias INTEGER,             -- validade do produto gerado
  instrucoes_processo TEXT,
  temperatura_min REAL,
  temperatura_max REAL,
  tipo_base_id INTEGER REFERENCES tipos_base(id),  -- apenas para tipo = parametrica_base
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (nome, versao)
);

CREATE INDEX IF NOT EXISTS idx_receitas_nome ON receitas(nome);

-- Componentes de uma receita: insumo direto, blend ou subpreparacao (RF05, RF24-26).
CREATE TABLE IF NOT EXISTS receita_componentes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receita_id INTEGER NOT NULL REFERENCES receitas(id),
  tipo_componente TEXT NOT NULL CHECK (tipo_componente IN ('insumo', 'blend', 'subpreparacao')),
  insumo_id INTEGER REFERENCES insumos(id),
  blend_id INTEGER REFERENCES blends(id),
  subpreparacao_id INTEGER REFERENCES subpreparacoes(id),
  quantidade REAL NOT NULL,
  unidade TEXT NOT NULL,
  ordem INTEGER NOT NULL DEFAULT 0,
  CHECK (
    (tipo_componente = 'insumo' AND insumo_id IS NOT NULL AND blend_id IS NULL AND subpreparacao_id IS NULL) OR
    (tipo_componente = 'blend' AND blend_id IS NOT NULL AND insumo_id IS NULL AND subpreparacao_id IS NULL) OR
    (tipo_componente = 'subpreparacao' AND subpreparacao_id IS NOT NULL AND insumo_id IS NULL AND blend_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_receita_componentes_receita ON receita_componentes(receita_id);

-- Aditivos de receita parametrica por base, com faixas (RF24).
CREATE TABLE IF NOT EXISTS receita_aditivos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receita_id INTEGER NOT NULL REFERENCES receitas(id),
  insumo_id INTEGER NOT NULL REFERENCES insumos(id),
  quantidade_minima REAL NOT NULL,
  quantidade_padrao REAL NOT NULL,
  quantidade_maxima REAL NOT NULL,
  unidade TEXT NOT NULL,
  condicao TEXT                      -- texto livre, ex. 'bloqueado em base transparente'
);

-- Catalogo de bases para receitas parametricas (RF24).
CREATE TABLE IF NOT EXISTS tipos_base (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,         -- 'Base Transparente/Cristal'
  limite_total_percentual_aditivos REAL
);

CREATE TABLE IF NOT EXISTS regras_base (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo_base_id INTEGER NOT NULL REFERENCES tipos_base(id),
  insumo_id INTEGER REFERENCES insumos(id),
  tipo_regra TEXT NOT NULL CHECK (tipo_regra IN ('bloqueio', 'limite')),
  descricao TEXT,
  valor REAL
);

-- Blends/misturas de essencia com proporcao percentual (RF25).
CREATE TABLE IF NOT EXISTS blends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  descricao TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blend_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  blend_id INTEGER NOT NULL REFERENCES blends(id),
  insumo_id INTEGER NOT NULL REFERENCES insumos(id),
  percentual REAL NOT NULL           -- soma dos itens de um blend deve ser 100
);

-- Subpreparacoes (corante diluido, mentol diluido etc.) (RF26).
CREATE TABLE IF NOT EXISTS subpreparacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  descricao TEXT,
  unidade_saida TEXT NOT NULL,
  rendimento_quantidade REAL NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subpreparacao_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subpreparacao_id INTEGER NOT NULL REFERENCES subpreparacoes(id),
  insumo_id INTEGER NOT NULL REFERENCES insumos(id),
  quantidade REAL NOT NULL,
  unidade TEXT NOT NULL
);

-- Combinacoes/testes de receita (RF16), antes de virarem receita formal.
CREATE TABLE IF NOT EXISTS combinacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  descricao TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'em_teste' CHECK (status IN ('em_teste', 'convertida')),
  blend_id INTEGER REFERENCES blends(id),
  receita_gerada_id INTEGER REFERENCES receitas(id),
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS combinacao_insumos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  combinacao_id INTEGER NOT NULL REFERENCES combinacoes(id),
  insumo_id INTEGER NOT NULL REFERENCES insumos(id)
);

-- ============================================================================
-- FASE 4 - RF07, RF23, RF21, RF22: produtos, kits
-- (categorias de embalagem/acabamento ja cobertas na tabela insumos da fase 2)
-- ============================================================================

-- Linha/marca de produtos (ex.: "Bem-me-quer"), usada para categorizar produtos
-- e aparecer no rotulo tecnico (RF30). Cadastro proprio, independente de receita.
CREATE TABLE IF NOT EXISTS linhas_produto (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,
  descricao TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  linha_produto_id INTEGER REFERENCES linhas_produto(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('simples', 'composto_kit')),
  modo_kit TEXT CHECK (modo_kit IN ('montado', 'virtual')),  -- obrigatorio quando tipo = composto_kit
  receita_id INTEGER REFERENCES receitas(id),   -- origem, quando aplicavel (produto simples derivado de receita)
  preco_venda REAL NOT NULL DEFAULT 0,
  unidade_venda TEXT NOT NULL DEFAULT 'un',
  conteudo_liquido_quantidade REAL,   -- quanto o cliente recebe por unidade (ex: 100g)
  conteudo_liquido_unidade TEXT,
  capacidade_embalagem_quantidade REAL, -- quanto a embalagem comporta (ex: 110ml)
  capacidade_embalagem_unidade TEXT,
  validade_dias INTEGER,              -- pode herdar da receita ou ser sobrescrito
  estoque_minimo REAL NOT NULL DEFAULT 0,
  estoque_atual REAL NOT NULL DEFAULT 0,  -- so' usado quando produto tem estoque proprio (simples ou kit montado)
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK ((tipo = 'composto_kit' AND modo_kit IS NOT NULL) OR (tipo = 'simples' AND modo_kit IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_produtos_receita ON produtos(receita_id);

-- Componentes de um kit: produto acabado OU insumo de embalagem/acabamento (RF21).
CREATE TABLE IF NOT EXISTS kit_componentes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_kit_id INTEGER NOT NULL REFERENCES produtos(id),
  componente_tipo TEXT NOT NULL CHECK (componente_tipo IN ('produto', 'insumo')),
  produto_componente_id INTEGER REFERENCES produtos(id),
  insumo_componente_id INTEGER REFERENCES insumos(id),
  quantidade REAL NOT NULL,
  unidade TEXT NOT NULL,
  CHECK (
    (componente_tipo = 'produto' AND produto_componente_id IS NOT NULL AND insumo_componente_id IS NULL) OR
    (componente_tipo = 'insumo' AND insumo_componente_id IS NOT NULL AND produto_componente_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_kit_componentes_kit ON kit_componentes(produto_kit_id);

-- ============================================================================
-- FASE 5 - RF06, RF19, RF27, RF28: producao (criacao atomica + liberacao)
-- ============================================================================

CREATE TABLE IF NOT EXISTS producoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receita_id INTEGER NOT NULL REFERENCES receitas(id),
  receita_versao INTEGER NOT NULL,        -- snapshot da versao usada
  produto_id INTEGER NOT NULL REFERENCES produtos(id),  -- produto que sera' creditado na liberacao
  quantidade_desejada REAL NOT NULL,
  unidade_desejada TEXT NOT NULL,
  fator_escala REAL NOT NULL,             -- quantidade_desejada / rendimento_base_quantidade
  status TEXT NOT NULL DEFAULT 'em_preparo' CHECK (status IN ('em_preparo', 'em_descanso', 'liberado')),
  data_inicio TEXT NOT NULL DEFAULT (datetime('now')),
  data_prevista_liberacao TEXT,           -- data_inicio + tempo_minimo_liberacao_horas
  data_liberacao TEXT,
  validade_lote TEXT,                     -- calculada na liberacao: data_liberacao + receita.validade_dias
  rendimento_teorico_quantidade REAL,     -- volume/peso teorico total do lote (na unidade da receita)
  rendimento_teorico_unidade TEXT,
  rendimento_teorico_unidades INTEGER,    -- contagem teorica de embalagens = rendimento_teorico_quantidade / conteudo_liquido do produto
  rendimento_real_unidades INTEGER,       -- informado na liberacao: quantidade de embalagens efetivamente envasadas
  diferenca_tipo TEXT CHECK (diferenca_tipo IN ('sobra_granel', 'perda', 'excedente', NULL)),
  diferenca_quantidade REAL,
  usuario_criacao_id INTEGER NOT NULL REFERENCES usuarios(id),
  usuario_liberacao_id INTEGER REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_producoes_receita ON producoes(receita_id);
CREATE INDEX IF NOT EXISTS idx_producoes_produto ON producoes(produto_id);
CREATE INDEX IF NOT EXISTS idx_producoes_status ON producoes(status);

-- Snapshot do consumo de insumos no momento da CRIACAO da producao (RF06, RF10, RNF15).
-- Granularidade sempre em insumo (blends/subpreparacoes sao decompostos ate' o insumo real).
CREATE TABLE IF NOT EXISTS producao_insumos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producao_id INTEGER NOT NULL REFERENCES producoes(id),
  insumo_id INTEGER NOT NULL REFERENCES insumos(id),
  origem_tipo TEXT NOT NULL CHECK (origem_tipo IN ('insumo_direto', 'blend', 'subpreparacao')),
  receita_componente_id INTEGER REFERENCES receita_componentes(id),
  quantidade_consumida REAL NOT NULL,
  unidade TEXT NOT NULL,
  custo_unitario_momento REAL NOT NULL,
  custo_total REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_producao_insumos_producao ON producao_insumos(producao_id);

-- Estoque intermediario: sobra a granel (RF28) ou subpreparacao pronta (RF31).
CREATE TABLE IF NOT EXISTS estoque_intermediario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo_origem TEXT NOT NULL CHECK (tipo_origem IN ('sobra_producao', 'subpreparacao')),
  producao_origem_id INTEGER REFERENCES producoes(id),
  subpreparacao_id INTEGER REFERENCES subpreparacoes(id),
  receita_compativel_id INTEGER REFERENCES receitas(id),
  quantidade REAL NOT NULL,
  unidade TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'disponivel' CHECK (status IN ('disponivel', 'consumido')),
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================================
-- FASE 6 - RF08, RF09: estoque de produto e vendas
-- ============================================================================

CREATE TABLE IF NOT EXISTS vendas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL DEFAULT (datetime('now')),
  forma_pagamento TEXT NOT NULL,
  cliente_nome TEXT,
  valor_total REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'confirmada' CHECK (status IN ('confirmada')),
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS venda_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venda_id INTEGER NOT NULL REFERENCES vendas(id),
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  quantidade REAL NOT NULL,
  preco_unitario REAL NOT NULL,
  desconto REAL NOT NULL DEFAULT 0,
  total_item REAL NOT NULL,
  -- snapshot dos componentes/custos no momento da venda, quando produto_id e' kit virtual (RNF15)
  snapshot_componentes TEXT
);

CREATE INDEX IF NOT EXISTS idx_venda_itens_venda ON venda_itens(venda_id);
CREATE INDEX IF NOT EXISTS idx_venda_itens_produto ON venda_itens(produto_id);

-- ============================================================================
-- FASE 7 - RF11, RF17, RF32-RF34: custos e formacao de preco
-- ============================================================================

CREATE TABLE IF NOT EXISTS configuracao_custo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mao_de_obra_tipo TEXT NOT NULL DEFAULT 'por_lote' CHECK (mao_de_obra_tipo IN ('por_lote', 'por_hora')),
  mao_de_obra_valor REAL NOT NULL DEFAULT 0,
  custo_fixo_mensal REAL NOT NULL DEFAULT 0,
  producao_mensal_estimada REAL NOT NULL DEFAULT 0,  -- base de rateio do custo fixo
  impostos_percentual REAL NOT NULL DEFAULT 0,
  taxas_percentual REAL NOT NULL DEFAULT 0,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS simulacoes_custo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_id INTEGER REFERENCES produtos(id),
  receita_id INTEGER REFERENCES receitas(id),
  tipo_simulacao TEXT NOT NULL CHECK (tipo_simulacao IN ('markup', 'margem', 'margem_com_taxas')),
  parametros_entrada TEXT NOT NULL,     -- json: tamanho do lote, markup/margem informado etc.
  custos_insumo_snapshot TEXT NOT NULL, -- json
  custos_indiretos_snapshot TEXT,       -- json, null se simulacao for so' custo variavel
  preco_resultante REAL NOT NULL,
  usuario_id INTEGER REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================================
-- FASE 8 - demais requisitos conforme viabilidade
-- ============================================================================

-- RF30: dados fixos do negocio usados no rotulo tecnico (singleton, como configuracao_custo).
CREATE TABLE IF NOT EXISTS configuracao_negocio (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome_negocio TEXT,
  whatsapp TEXT,
  instagram TEXT,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- RF30: campos do rotulo tecnico especificos de cada produto.
CREATE TABLE IF NOT EXISTS rotulos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_id INTEGER NOT NULL UNIQUE REFERENCES produtos(id),
  modo_uso TEXT,
  precaucoes TEXT,
  numero_aplicacoes INTEGER,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
