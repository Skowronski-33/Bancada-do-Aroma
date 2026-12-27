# Base de Requisitos - Sistema de Controle de Estoque e Receitas Artesanais

16 de nov. de 2026

Documento base de requisitos (funcionais e nao-funcionais) para o sistema de controle de estoque, receitas e producao de sabonetes e velas artesanais.

## 1. Requisitos Funcionais (RF)

### RF01 Gerenciar login

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | Não possui |
| Problema/Necessidade identificada | Restringir o acesso ao sistema apenas à proprietária e a eventuais colaboradoras, protegendo os dados de estoque, receitas e vendas. |
| Regras de Negócio | Login válido exige usuário e senha correspondentes a um cadastro ativo no sistema. |
| Critérios de Aceite | O usuário acessa o sistema com credenciais válidas; em caso de erro, o sistema exibe mensagem clara. |

### RF02 Gerenciar cadastro de usuários e perfis de acesso

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF01 |
| Problema/Necessidade identificada | Permitir que a proprietária cadastre usuários (ela própria e eventuais ajudantes) e controle o que cada perfil pode acessar no sistema. |
| Regras de Negócio | Cada usuário deve estar vinculado a um perfil (ex.: Proprietária, Colaboradora). O login deve ser único no sistema. |
| Critérios de Aceite | O usuário é cadastrado com sucesso e passa a ter acesso conforme seu perfil; um usuário inativado não consegue mais acessar o sistema. |

### RF03 Cadastrar insumos (matérias-primas)

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | RF01, RF02 |
| Problema/Necessidade identificada | Necessidade de registrar os insumos usados na produção (matéria-prima, embalagens primárias e secundárias, acabamentos/decorativos, rótulos, ervas secas, corantes etc.), com categoria, unidade de estoque, unidade de uso e estoque inicial. |
| Regras de Negócio | O insumo deve conter nome, categoria (matéria-prima, embalagem primária, embalagem secundária, acabamento/decorativo, rótulo, erva seca, corante), unidade de estoque e unidade de uso (podendo ser diferentes, ex.: comprado em kg e usado em g; comprado em rolo e usado em cm), custo unitário atual e data da última atualização de custo, estoque mínimo e quantidade em estoque inicial (podendo ser zero). Pode ter densidade/fator de conversão (ml↔g) e fator de perda, quando aplicável. O estoque inicial informado no cadastro gera automaticamente um MovimentoEstoque do tipo “saldo inicial”; a partir daí, o saldo do insumo é sempre derivado das movimentações (RF18), nunca editado diretamente. |
| Critérios de Aceite | O insumo é cadastrado e listado corretamente, com categoria, unidade de estoque, unidade de uso, custo unitário com data de atualização e quantidade em estoque. |

### RF04 Controlar estoque de insumos

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | RF03 |
| Problema/Necessidade identificada | Acompanhar a quantidade disponível de cada insumo, com baixa automática quando usado em uma produção, evitando falta de matéria-prima não percebida. |
| Regras de Negócio | O estoque de um insumo não pode ficar negativo. A baixa ocorre automaticamente ao criar uma produção (RF06), em transação atômica (RF19). |
| Critérios de Aceite | O saldo do insumo é atualizado corretamente após cada movimentação (entrada ou baixa por produção). |

### RF05 Cadastrar receitas

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | RF01, RF02, RF03 |
| Problema/Necessidade identificada | Registrar a composição de cada produto (ex.: Sabonete de Lavanda), definindo quais insumos e em que quantidade são necessários para produzi-lo. |
| Regras de Negócio | Uma receita deve conter ao menos um componente (insumo, blend/mistura de essências ou subpreparação, via ReceitaComponente) e a quantidade necessária de cada um. O nome deve ser único entre as receitas ativas; ao criar uma nova versão, a receita mantém o mesmo nome e incrementa o número de versão, preservando as versões anteriores para produções já registradas (RF10, RNF15). A receita possui um tipo (paramétrica por base, volumétrica com blends e subpreparações, mistura seca fracionada, ou líquida espumante) e um tipo de processo (ex.: maceração curta/longa, secagem, sem etapa de espera), que determinam como seus ingredientes são especificados (RF24-RF28) e o tempo mínimo de liberação (RF27). Além do rendimento base com quantidade e unidade (ex.: 1000g), a receita registra as unidades produzidas nesse rendimento, a validade do produto gerado, instruções de processo/temperatura, status (ativa/inativa) e versão. |
| Critérios de Aceite | A receita é salva com sua lista de componentes (insumos, blends e/ou subpreparações) e quantidades, e passa a estar disponível para produção. |

### RF07 Cadastrar produtos acabados

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF05 |
| Problema/Necessidade identificada | Manter um cadastro dos produtos finalizados disponíveis para venda, incluindo os campos necessários para calcular corretamente quantas unidades um lote produz: conteúdo líquido/peso por unidade, capacidade da embalagem e volume/peso efetivo de envase (quando diferente da capacidade nominal). |
| Regras de Negócio | Um produto acabado pode estar vinculado a uma receita de origem e deve ter um preço de venda definido. Para produtos derivados de receita, o cadastro separa três campos: conteúdo líquido por unidade (quanto o cliente recebe, ex.: 100g), capacidade da embalagem (quanto a embalagem comporta fisicamente, ex.: 110ml) e volume/peso de envase (quanto foi efetivamente envasado por unidade em um lote específico, RF28), evitando confundir esses conceitos no cálculo de rendimento. |
| Critérios de Aceite | O produto é cadastrado e listado corretamente com seu preço, conteúdo líquido por unidade e capacidade de embalagem; quando vinculado a uma receita, o sistema usa esses campos para calcular quantas unidades um lote produz (RF06, RF28). |

### RF06 Registrar produção (lote)

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | RF04, RF05, RF07, RF14 |
| Problema/Necessidade identificada | Ao registrar uma produção, o sistema deve automaticamente reservar/debitar do estoque as quantidades de cada insumo previstas na receita (ou receita escalada, RF14) no momento da criação do lote, e só creditar o estoque do produto acabado quando o lote for liberado (RF27, RF28), já que o rendimento real de envase só é conhecido nesse momento. |
| Regras de Negócio | A produção só pode ser criada se houver quantidade suficiente de todos os insumos (e componentes de blend/subpreparação) da receita escalada. Ao CRIAR a produção (status “Em preparo”), em uma única transação atômica (RF19), o sistema valida e debita os insumos do estoque e gera um snapshot do consumo (ProducaoInsumo). A produção então passa pelas etapas de status (Em preparo → Em descanso/secagem/maceração → Liberado), registrando data de início, data prevista de liberação e validade do lote (RF27). Somente ao marcar a produção como “Liberado”, o usuário informa o rendimento real de envase e o sistema credita o estoque do produto acabado na quantidade convertida, podendo o rendimento real ser maior ou menor que o teórico (RF28), gerando sobra a granel ou perda quando aplicável. |
| Critérios de Aceite | Ao criar a produção, o estoque dos insumos é reduzido conforme a receita escalada e um snapshot do consumo é gravado; o sistema impede a criação quando falta insumo, mesmo sob acessos simultâneos. Ao liberar a produção, o estoque do produto acabado é aumentado na quantidade informada como rendimento real (convertida corretamente), e eventual diferença em relação ao teórico é registrada como sobra ou perda. |

### RF08 Controlar estoque de produtos acabados

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF07 |
| Problema/Necessidade identificada | Acompanhar a quantidade disponível de cada produto pronto para venda, atualizada conforme produção e vendas. |
| Regras de Negócio | O estoque de produto acabado aumenta quando uma produção é liberada (RF06) e diminui com vendas (RF09); não pode ficar negativo. |
| Critérios de Aceite | O saldo do produto é atualizado corretamente após cada produção ou venda. |

### RF09 Registrar vendas

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF08 |
| Problema/Necessidade identificada | Registrar uma venda com data, um ou mais itens (produto, quantidade, preço unitário e desconto), dando baixa automática no estoque de cada produto vendido e permitindo acompanhar o faturamento. Uma venda pode incluir produtos compostos/kits (RF21), que baixam automaticamente seus componentes (RF22). |
| Regras de Negócio | Uma venda deve ter data, forma de pagamento e, opcionalmente, cliente. Deve conter um ou mais itens (VendaItem), cada um com produto, quantidade, preço unitário e desconto; o valor total da venda é a soma dos itens menos descontos. A baixa de estoque ocorre por item vendido, e uma venda só pode ser confirmada se houver quantidade suficiente de cada produto em estoque, em transação atômica (RF19). |
| Critérios de Aceite | O estoque de cada produto é reduzido corretamente após a venda de seu item; o sistema impede a confirmação quando não há estoque suficiente para algum item; a venda registra data e valor total corretos. |

### RF10 Consultar histórico de produção

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 3 |
| Dependência com outro(s) requisito(s) | RF06 |
| Problema/Necessidade identificada | Permitir consultar lotes já produzidos, com data, receita utilizada (e sua versão no momento da produção), quantidade do lote, fator de escala e os insumos efetivamente consumidos (snapshot), para acompanhamento da operação mesmo que a receita seja alterada depois. |
| Regras de Negócio | O histórico deve preservar data, receita utilizada, versão da receita, quantidade produzida e os insumos consumidos em cada produção (registrados em ProducaoInsumo), independentemente de alterações futuras na receita. |
| Critérios de Aceite | O usuário visualiza a lista de produções já realizadas com seus detalhes. |

### RF11 Calcular custo da receita/produto

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF03, RF05, RF07 |
| Problema/Necessidade identificada | Disponibilizar uma tela dedicada onde, ao selecionar uma receita, o sistema calcula automaticamente o custo total de produção (soma do custo de cada insumo pela quantidade usada) e o custo por unidade do produto final, auxiliando na definição do preço de venda. |
| Regras de Negócio | Cada insumo deve ter um custo unitário cadastrado. O custo total da receita (no rendimento base) é a soma do custo de cada componente (insumo, blend/MisturaEssencia ou subpreparação, via ReceitaComponente) pela quantidade usada nela — blends calculam o custo pela soma ponderada das essências (RF25) e subpreparações pelo custo de seus insumos convertidos (RF26). O custo por unidade do produto final é o custo total dividido pela quantidade de unidades geradas no rendimento base, considerando a quantidade por unidade definida no produto (RF07). |
| Critérios de Aceite | Ao selecionar uma receita, o sistema exibe o custo total de produção no rendimento base e o custo por unidade do produto final. |

### RF12 Alertar estoque baixo de insumos

| Campo | Descrição |
| --- | --- |
| Importância | Desejável |
| Priorização | 4 |
| Dependência com outro(s) requisito(s) | RF04 |
| Problema/Necessidade identificada | Avisar a proprietária quando um insumo estiver próximo de acabar, evitando interrupção da produção por falta de matéria-prima. |
| Regras de Negócio | Cada insumo pode ter uma quantidade mínima definida; abaixo desse limite, o sistema sinaliza o insumo como "estoque baixo". |
| Critérios de Aceite | O usuário visualiza quais insumos estão abaixo da quantidade mínima definida (RNF16 evolui este alerta para cobrir também validade/vencimento de produtos acabados quando aplicável). |

### RF13 Gerar relatório de vendas por período

| Campo | Descrição |
| --- | --- |
| Importância | Desejável |
| Priorização | 4 |
| Dependência com outro(s) requisito(s) | RF09 |
| Problema/Necessidade identificada | Permitir visualizar o total vendido em um período (dia, semana, mês), auxiliando no planejamento do negócio. |
| Regras de Negócio | O relatório deve permitir filtrar por intervalo de datas (dia, semana, mês). |
| Critérios de Aceite | O sistema retorna o total vendido (quantidade e valor) no período informado. |

### RF14 Escalar quantidades da receita conforme tamanho do lote

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | RF05, RF06 |
| Problema/Necessidade identificada | A quantidade desejada de um lote pode ser diferente da quantidade base cadastrada na receita (ex.: receita base rende 1000g, mas a produção será de 300g ou 1500g). O sistema deve recalcular automaticamente a quantidade necessária de cada insumo, de forma proporcional, evitando cálculo manual e erro. |
| Regras de Negócio | A receita deve ter um "rendimento base" (quantidade total que ela produz, ex.: 1000g). Ao registrar uma produção informando a quantidade desejada do lote, o sistema calcula o fator de escala (quantidade desejada ÷ rendimento base) e multiplica a quantidade de cada insumo da receita por esse fator antes de dar baixa no estoque (RF06). |
| Critérios de Aceite | Ao informar uma quantidade de produção diferente da quantidade base da receita, o sistema exibe a quantidade recalculada de cada insumo necessário; a baixa no estoque reflete a quantidade escalada, nunca a quantidade base da receita. |

### RF15 Registrar anotações sensoriais/visuais de insumos

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 3 |
| Dependência com outro(s) requisito(s) | RF03 |
| Problema/Necessidade identificada | Além dos dados de estoque, a artesã precisa anotar características sensoriais e visuais de cada insumo (cor, transparência, brilho, textura, aroma) para apoiar a criação de novas misturas e receitas. |
| Regras de Negócio | Cada insumo pode ter um campo de observação livre (texto), além dos dados de estoque já previstos no RF03. |
| Critérios de Aceite | O usuário consegue registrar e consultar observações de um insumo (ex.: "extrato de calêndula tem cor escura", "mica azul bastante brilho", "extrato de amêndoa transparente"). |

### RF16 Registrar combinações/misturas de insumos (testes de receita)

| Campo | Descrição |
| --- | --- |
| Importância | Desejável |
| Priorização | 4 |
| Dependência com outro(s) requisito(s) | RF03, RF15 |
| Problema/Necessidade identificada | Antes de formalizar uma receita, a artesã costuma testar combinações de essências e insumos (ex.: essência de camomila + essência de aveia + extrato de amêndoa) e quer registrar essas misturas com uma descrição, para não esquecer boas combinações e, depois, transformá-las em receita. |
| Regras de Negócio | Uma combinação é uma lista de insumos (sem quantidades obrigatórias) com uma descrição livre, ou um blend com proporção percentual entre essências (ex.: 60% Essência A + 40% Essência B). Um blend pode ser usado como item de receita, com custo e consumo de estoque calculados proporcionalmente aos insumos que o compõem. Não gera baixa de estoque por si só nem é uma receita formal, até ser convertida (RF05). |
| Critérios de Aceite | O usuário cadastra uma combinação informando os insumos envolvidos e uma descrição; consegue consultar a lista de combinações já registradas; consegue usar uma combinação registrada como ponto de partida para criar uma receita (RF05). Quando cadastrada como blend percentual, o sistema valida que as proporções somam 100% e calcula o custo proporcional de cada insumo componente. |

### RF17 Simular custo por tamanho de lote

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF11, RF14 |
| Problema/Necessidade identificada | Antes de produzir, a artesã quer simular o custo de um lote de tamanho diferente do rendimento base da receita, sem precisar registrar a produção de fato. |
| Regras de Negócio | O sistema oferece dois modos de simulação. “Custo variável escalado”: aplica o fator de escala (RF14) sobre as quantidades de insumos (incluindo embalagens, RF23, e blends/subpreparações) da receita e multiplica pelos custos unitários (RF11); esse custo é sempre proporcional ao rendimento simulado. “Custo total com rateio”: soma ao custo variável escalado os custos indiretos não-insumo do lote (mão de obra e custo fixo rateado, RF32), que NÃO escalam proporcionalmente ao tamanho do lote — permanecem fixos por lote ou são rateados pela produção mensal estimada, conforme configurado em RF32. |
| Critérios de Aceite | Ao informar um tamanho de lote diferente do rendimento base, o sistema exibe o custo variável escalado e, quando solicitado, também o custo total com rateio (incluindo mão de obra e custos fixos não escalados proporcionalmente, RF32), sem alterar estoque ou gerar um registro de produção. |

### RF18 Registrar movimentações de entrada e ajuste de estoque de insumos

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | RF03, RF04 |
| Problema/Necessidade identificada | Após o cadastro inicial (RF03), não há como repor estoque de insumo de forma rastreável. A artesã precisa registrar entradas por compra, ajustes de inventário, perdas/quebras e devoluções/correções, além do consumo automático por produção (RF06). |
| Regras de Negócio | Cada movimentação tem um tipo (entrada por compra, ajuste manual, perda/quebra, consumo por produção, devolução/correção), quantidade, data, motivo e usuário responsável (MovimentoEstoque). O saldo do insumo é recalculado a partir das movimentações, nunca editado diretamente. |
| Critérios de Aceite | O usuário registra uma entrada ou ajuste e o saldo do insumo é atualizado corretamente; o usuário consegue consultar o histórico de movimentações de um insumo, com data, tipo, quantidade e motivo. |

### RF19 Garantir consistência e concorrência nas movimentações de estoque

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 1 |
| Dependência com outro(s) requisito(s) | RF04, RF06, RF09, RF18, RF22 |
| Problema/Necessidade identificada | Duas colaboradoras podem registrar produção ou venda ao mesmo tempo e ambas passarem na validação de “há estoque suficiente” antes de qualquer baixa ser aplicada, gerando estoque negativo. |
| Regras de Negócio | A baixa de estoque de insumo (RF06), o consumo de produção e a baixa de estoque por venda (RF09) devem ocorrer em uma única transação atômica, com validação de saldo feita no momento da confirmação (não antes), bloqueando o registro conflitante. O mesmo princípio se aplica a ajustes manuais de estoque (RF18) e à montagem/baixa de kits (RF22), garantindo que nenhuma operação concorrente gere saldo negativo em insumo, produto ou componente de kit. |
| Critérios de Aceite | Duas operações simultâneas que descontam o mesmo insumo ou produto nunca geram saldo negativo; uma delas é rejeitada com mensagem clara informando a indisponibilidade. |

### RF20 Definir matriz de permissões por perfil

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF02 |
| Problema/Necessidade identificada | RF02 define que cada usuário tem um perfil, mas não detalha o que cada perfil pode fazer, deixando o controle de acesso ambíguo. |
| Regras de Negócio | Existe uma matriz de permissões por recurso/ação (Permissão), associada a cada perfil. Exemplo: Proprietária tem acesso total; Colaboradora pode registrar produção e venda e consultar estoque, mas não altera custos, receitas ou usuários. |
| Critérios de Aceite | Um usuário de perfil restrito não consegue acessar uma funcionalidade fora de sua matriz de permissões; a tentativa é bloqueada com mensagem informando falta de permissão. |

### RF21 Cadastrar produto composto/kit

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF07, RF23 |
| Problema/Necessidade identificada | Muitos produtos vendidos são kits montados a partir de outros produtos acabados e/ou insumos de embalagem/acabamento (ex.: Caixa Presente com vários sabonetes, fita, caixa kraft e rótulo; Kit Dia & Noite com dois potes de escalda-pés). |
| Regras de Negócio | Um produto composto/kit é um Produto formado por uma lista de KitComponente, cada um apontando para um produto acabado e/ou um insumo (embalagem/acabamento), com quantidade e unidade. Um produto acabado simples pode ser componente de mais de um kit (ex.: saquinho de tecido vendido avulso e também usado na Caixa Presente). O kit possui um modo de operação: “montado” (a montagem gera estoque próprio do kit, debitando os componentes no momento da montagem; a venda debita apenas o estoque do kit) ou “virtual” (não há estoque próprio do kit; a venda debita os componentes diretamente, na proporção definida, sem uma etapa de montagem separada). |
| Critérios de Aceite | O usuário monta um kit selecionando componentes (produtos e/ou insumos), informando quantidade de cada um; o kit é cadastrado e listado como um Produto vendável, com seus componentes visíveis. |

### RF22 Montar/baixar estoque de kit

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF21, RF19 |
| Problema/Necessidade identificada | Ao montar ou vender um kit, os componentes (produtos acabados e insumos de embalagem) precisam ser baixados automaticamente do estoque, sem controle manual separado, e sem risco de dupla baixa quando o kit tem estoque próprio. |
| Regras de Negócio | No modo “montado” (RF21), ao montar o kit o sistema baixa cada componente (produto e/ou insumo) na proporção definida e credita o estoque do próprio kit; a venda do kit então debita apenas o estoque do kit, sem tocar novamente nos componentes. No modo “virtual”, não há montagem prévia: a venda debita diretamente cada componente na proporção definida. Em ambos os modos, a baixa ocorre em uma única transação atômica (RF19), só confirmando se houver estoque suficiente de todos os componentes envolvidos. |
| Critérios de Aceite | No modo montado, ao montar o kit o estoque de cada componente é reduzido e o estoque do kit é aumentado; a venda do kit reduz apenas o estoque do kit. No modo virtual, a venda reduz diretamente o estoque de cada componente. Em ambos os casos, o sistema impede a operação quando falta qualquer componente, mesmo sob acessos simultâneos, e nunca debita um componente duas vezes para a mesma venda. |

### RF23 Controlar insumos de embalagem e acabamento

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF03, RF18 |
| Problema/Necessidade identificada | Embalagens e acabamentos (caixas kraft com visor, fitas, flores artificiais, pérolas/contas, saquinhos de tecido, sacos PP, frascos de vidro, varetas, tampas douradas, rótulos impressos) precisam ser tratados como insumos de verdade, com estoque e custo, e não apenas como custo indireto. |
| Regras de Negócio | Insumos de embalagem/acabamento seguem o mesmo cadastro do RF03 (categoria “embalagem primária”, “embalagem secundária” ou “acabamento/decorativo”), com estoque mínimo, custo unitário e movimentações de entrada/saída (RF18). |
| Critérios de Aceite | O usuário cadastra e consulta insumos de embalagem com os mesmos controles de estoque e custo dos demais insumos; eles podem ser usados como componentes de kit (RF21) ou de receita. |

### RF24 Cadastrar receita paramétrica por base e faixas

| Campo | Descrição |
| --- | --- |
| Importância | Essencial |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF05 |
| Problema/Necessidade identificada | Receitas de sabonete glicerinado são definidas por uma base (ex.: Base Transparente/Cristal) com peso variável (ex.: 50g a 1000g) e aditivos (essência, extrato, lauril, manteiga, mel) com faixas de uso (mínimo/padrão/máximo), além de limites totais e regras condicionais por tipo de base. |
| Regras de Negócio | Cada aditivo de uma receita paramétrica tem quantidade mínima, padrão (média) e máxima, em uma unidade (ReceitaAditivo/RegraFaixa). Pode haver um limite total por linha/base (ex.: 10% de uso conjunto de aditivos) e condições específicas (ex.: na Base Transparente/Cristal, evitar ou bloquear manteiga e mel puro para manter transparência; não usar todos os aditivos no máximo simultaneamente). A receita também registra temperatura de processo (ex.: 50–60°C, sem ferver) e rendimento por molde/forma. |
| Critérios de Aceite | Ao informar o peso da base e as quantidades de aditivos, o sistema valida que cada um está dentro da faixa mínimo/máximo e que o total não excede o limite da linha/base, bloqueando ou alertando quando uma regra condicional é violada. |

### RF25 Gerenciar blends de essências com proporção percentual

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF16, RF05 |
| Problema/Necessidade identificada | Perfumes e espumas de barbear usam essência composta por blend percentual de duas ou mais essências (ex.: 60% Lounge + 40% Rosê Gold). |
| Regras de Negócio | Um Blend/MisturaEssencia tem uma lista de essências com proporção percentual que soma 100%. Ao ser usado em uma receita, o sistema calcula o custo do blend como a soma ponderada do custo de cada essência pela sua proporção, e dá baixa proporcional no estoque de cada essência componente. |
| Critérios de Aceite | O usuário cadastra um blend com suas proporções e o sistema valida a soma de 100%; ao usar o blend em uma receita e produzir, o estoque de cada essência componente é reduzido na proporção correta. |

### RF26 Gerenciar subpreparações e conversões caseiras

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 3 |
| Dependência com outro(s) requisito(s) | RF03, RF05 |
| Problema/Necessidade identificada | Receitas usam subpreparações (corante diluído, mentol diluído) e medidas caseiras (gota, colher de café, colher de sopa, cm de fita), além de precisarem converter entre ml e g por densidade. |
| Regras de Negócio | Uma Subpreparacao é composta por insumos convertidos (ex.: corante + álcool) e pode gerar estoque intermediário próprio. Uma ConversaoUnidade associa uma unidade caseira a um insumo e seu equivalente em ml/g (ex.: 1 colher de sopa = 15ml), usada para converter quantidades da receita em unidades de estoque. |
| Critérios de Aceite | Ao usar uma subpreparação ou medida caseira em uma receita, o sistema converte corretamente para a unidade de estoque do insumo antes de validar e dar baixa. |

### RF27 Controlar etapas de descanso, secagem e maceração

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 3 |
| Dependência com outro(s) requisito(s) | RF06 |
| Problema/Necessidade identificada | Produções como perfume (maceração de 3 ciclos de 18h escuro + 6h luz, ou 3 dias congelador + 1 dia ambiente) e escalda-pés (secagem de 12 a 24h) têm etapas de espera antes de poderem ser liberadas para venda. |
| Regras de Negócio | A produção registra o status atual (Em preparo, Em descanso/secagem/maceração, Liberado), a data prevista de liberação calculada a partir do tipo de processo da receita, e a validade do lote gerado (ex.: Eau de Parfum 2 anos; Espuma de Barbear 1 ano, com espera adicional de 24h para espuma firme). O tipo de processo (campo tipo\_processo da receita, RF05/RF24) define o tempo\_minimo\_liberacao (ex.: maceração curta 24h, maceração longa 3 ciclos de 18h escuro + 6h luz, secagem 12-24h, sem espera); a data prevista de liberação é a data de início + tempo\_minimo\_liberacao. |
| Critérios de Aceite | O usuário consulta em que etapa cada lote em produção se encontra e a data prevista de liberação; o sistema só permite marcar um lote como “Liberado” após a data mínima de descanso/secagem/maceração. |

### RF28 Separar rendimento teórico e rendimento real de envase

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF06, RF07 |
| Problema/Necessidade identificada | O volume/peso teórico de uma receita (ex.: \~1,2L de líquida espumante) nem sempre bate com o volume efetivamente envasado (ex.: 900ml), havendo sobra a granel ou perda. A capacidade da embalagem também limita quantas unidades saem de um lote (ex.: 500ml de líquido → 5 frascos de 110ml com envase de \~100ml cada). |
| Regras de Negócio | Ao liberar um lote, o usuário informa a quantidade de embalagens efetivamente envasadas (rendimento real). Se o rendimento real for menor que o teórico (convertido pela capacidade da embalagem do produto, RF07), o sistema pergunta se a diferença é sobra a granel (vira estoque intermediário, RF31) ou perda (descartada). Se o rendimento real for MAIOR que o teórico (ex.: menos perda de processo que o previsto), o sistema alerta a diferença e permite registrar o excedente normalmente, sem bloquear a liberação. |
| Critérios de Aceite | O sistema exibe o rendimento teórico esperado e pede confirmação/ajuste do rendimento real, seja ele menor (perguntando sobra a granel ou perda) ou maior (permitindo registrar o excedente com alerta); a diferença registrada fica visível no histórico da produção (RF10). |

### RF29 Gerar ficha de bancada

| Campo | Descrição |
| --- | --- |
| Importância | Desejável |
| Priorização | 4 |
| Dependência com outro(s) requisito(s) | RF05, RF24 |
| Problema/Necessidade identificada | A artesã quer um documento impresso (A5) para consultar durante a produção, com os ingredientes já calculados e a ordem de preparo, sem precisar olhar o sistema na bancada. |
| Regras de Negócio | A ficha de bancada (FichaBancada) traz nome do produto, base/peso, tabela de ingredientes calculada (mín/padrão/máx ou quantidade fixa, conforme o tipo de receita), ordem de preparo, temperatura (ex.: 50–60°C, sem ferver) e campos em branco para lote, data, rendimento real e observações sensoriais preenchidos à mão. |
| Critérios de Aceite | O usuário gera e imprime a ficha de bancada de uma receita, com os ingredientes já calculados para o tamanho de lote escolhido (RF14). |

### RF30 Gerar rótulo técnico

| Campo | Descrição |
| --- | --- |
| Importância | Desejável |
| Priorização | 4 |
| Dependência com outro(s) requisito(s) | RF07, RF05 |
| Problema/Necessidade identificada | Cada produto precisa de um rótulo com informações obrigatórias/úteis para o cliente final, hoje montadas manualmente a cada lote. |
| Regras de Negócio | O rótulo (Rótulo) traz composição, modo de uso, precauções (uso externo, gestantes/diabéticos, conforme o produto), peso líquido ou número de aplicações, data de fabricação/validade, contato (WhatsApp/Instagram) e lote. |
| Critérios de Aceite | O usuário gera o rótulo de um produto preenchido automaticamente com os dados cadastrados, precisando apenas confirmar lote e data. |

### RF31 Registrar estoque a granel/intermediário

| Campo | Descrição |
| --- | --- |
| Importância | Desejável |
| Priorização | 4 |
| Dependência com outro(s) requisito(s) | RF28, RF26 |
| Problema/Necessidade identificada | Sobras de produção (perfume em maceração, base líquida, solução de corante, mentol diluído, sobras de envase) podem ser reaproveitadas em lotes futuros, mas hoje não há onde registrá-las. |
| Regras de Negócio | Uma sobra identificada no RF28 (ou uma subpreparação do RF26) pode virar um registro de estoque intermediário, com quantidade, unidade e origem (produção/subpreparação que a gerou), disponível para uso em produções futuras da mesma receita ou de receitas compatíveis. |
| Critérios de Aceite | O usuário consulta o estoque intermediário disponível e consegue utilizá-lo como insumo em uma nova produção, reduzindo esse saldo. |

### RF32 Cadastrar custos indiretos e parâmetros de precificação

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF11 |
| Problema/Necessidade identificada | O custo de um produto não é só insumo: mão de obra, custos fixos mensais e impostos/taxas também precisam entrar na conta para formar um preço justo. Embalagens e demais insumos já controlados individualmente (RF03, RF23) não entram aqui, para evitar contagem em duplicidade com o custo de insumos (RF11, RF17). |
| Regras de Negócio | CustoIndireto/ConfiguracaoCusto guarda apenas custos NÃO controlados individualmente como insumo: mão de obra (por lote ou por hora), custos fixos mensais e produção mensal estimada (para rateio), e impostos/taxas de cartão ou marketplace em percentual. Custo de embalagem, quando controlado como insumo (RF03/RF23), NÃO deve ser duplicado aqui; CustoIndireto só deve incluir rateio de embalagem/material compartilhado que não seja controlado individualmente como insumo. |
| Critérios de Aceite | O usuário cadastra e atualiza os parâmetros de custo indireto e eles passam a ser usados no cálculo de custo unitário total (RF33). |

### RF33 Simular formação de preço e aplicar ao produto

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 2 |
| Dependência com outro(s) requisito(s) | RF11, RF17, RF32 |
| Problema/Necessidade identificada | Definir o preço de venda hoje é feito “no olho”; falta simular diferentes estratégias (markup, margem, margem com impostos) antes de aplicar um preço ao produto. |
| Regras de Negócio | Custo unitário total = custo de insumos (incluindo embalagens controladas no RF03/RF23, já escalado conforme RF14/RF17) + custos indiretos não-insumo (RF32: mão de obra + custo fixo rateado + impostos/taxas). Preço por markup = custo × (1 + markup). Preço por margem desejada = custo ÷ (1 − margem). Preço por margem com impostos e taxas = custo ÷ (1 − margem − impostos − taxas). O sistema exibe lucro por unidade, margem de contribuição e ponto de equilíbrio (unidades/mês) e faturamento mínimo estimado. Aplicar o preço simulado ao produto (RF07) exige confirmação explícita. |
| Critérios de Aceite | O usuário simula preço por markup, margem ou margem com taxas e vê lucro/margem/ponto de equilíbrio resultantes; ao aplicar o preço ao produto, o sistema pede confirmação se o preço ficar abaixo do custo. |

### RF34 Alertar custo desatualizado e inconsistências de cálculo

| Campo | Descrição |
| --- | --- |
| Importância | Importante |
| Priorização | 3 |
| Dependência com outro(s) requisito(s) | RF11, RF03 |
| Problema/Necessidade identificada | Calcular custo com um insumo sem custo cadastrado, com rendimento base zero, ou com custo desatualizado há meses gera um preço irreal sem que o usuário perceba. |
| Regras de Negócio | O sistema não calcula custo se houver insumo sem custo unitário cadastrado, rendimento base igual a zero, ou blend/subpreparação usado na receita sem custo completo de seus componentes, e retorna mensagem indicando qual insumo/receita/blend/subpreparação está incompleto. Alerta quando o custo de um insumo não é atualizado há mais de 90 dias, e quando há unidade incompatível sem fator de conversão cadastrado (RF26). Destaca quando um preço aplicado fica abaixo do custo total. |
| Critérios de Aceite | O usuário vê um alerta claro ao tentar calcular custo com dados incompletos, com custo desatualizado ou ao aplicar preço abaixo do custo, sem o sistema travar silenciosamente. |

### RF35 Salvar histórico de simulações de custo/preço

| Campo | Descrição |
| --- | --- |
| Importância | Desejável |
| Priorização | 3 |
| Dependência com outro(s) requisito(s) | RF33 |
| Problema/Necessidade identificada | Para auditar como um preço foi definido no passado, é preciso guardar os custos e conversões usados em cada simulação, não só o resultado final. |
| Regras de Negócio | Cada simulação de custo/preço gera um registro (SimulacaoCusto) com snapshot dos custos de insumo, parâmetros de custo indireto, fórmula aplicada e preço resultante no momento da simulação. |
| Critérios de Aceite | O usuário consulta simulações anteriores de um produto com os valores exatos usados em cada uma, mesmo que os custos atuais tenham mudado depois. |

## 2. Requisitos Não-Funcionais (RNF)

| Identificação | Descrição |
| --- | --- |
| RNF01 | O sistema deve ser uma aplicação web responsiva / PWA (Progressive Web App), acessível via navegador tanto em PC quanto em celular (Android obrigatório; iOS desejável), consumindo a mesma base de dados. No celular, deve permitir “Adicionar à tela inicial” para uso com aparência de aplicativo, sem exigir publicação em loja de aplicativos no MVP. |
| RNF02 | A interface deve ser simples e intuitiva, adequada a usuárias sem experiência técnica avançada. |
| RNF03 | O sistema deve responder às ações mais frequentes (registrar produção, registrar venda, consultar estoque) em no máximo 2 segundos em rede local e até 4 segundos em conexão móvel instável. O sistema é online (cliente-servidor local ou em nuvem leve), com nova tentativa automática em caso de falha de rede; não é exigido modo totalmente offline no MVP. |
| RNF04 | As informações de estoque, receitas e vendas devem ter backups automáticos diários, com retenção mínima de 30 dias e teste periódico de restauração (RPO de até 24 horas). |
| RNF05 | O acesso às funcionalidades deve ser restrito conforme o perfil do usuário autenticado. |
| RNF06 | O sistema deve manter a consistência e a integridade do estoque mesmo após falhas, fechamentos inesperados ou perda de conexão do aplicativo. Operações críticas de estoque (RF06, RF09, RF18, RF19, RF22) devem usar chaves de idempotência, de forma que uma nova tentativa automática após falha de rede (RNF03) nunca duplique uma baixa ou crédito já aplicado. |
| RNF07 | O acesso mobile deve funcionar em navegador Android (obrigatório) via PWA; suporte a iOS é desejável, mas não obrigatório no MVP. |
| RNF08 | O sistema deve suportar uso por 1 a 5 usuários simultâneos sem conflito nos dados de estoque, com controle de concorrência via transações atômicas (RF19), evitando saldo negativo mesmo em acessos simultâneos. |
| RNF09 | O código deve ser organizado em arquitetura que facilite manutenção e evolução futura (ex.: backend em API REST consumido por web e mobile). |
| RNF10 | Dados sensíveis (senhas e dados pessoais) devem ser protegidos conforme boas práticas de segurança e a LGPD: senha com no mínimo 8 caracteres armazenada com hash seguro, log de tentativas de acesso, e possibilidade de exclusão de dados pessoais mediante solicitação. |
| RNF11 | O fluxo de navegação deve ser otimizado para que as funções essenciais (registrar produção, dar baixa de estoque, registrar venda) sejam realizadas em no máximo 5 toques/cliques a partir da tela inicial. |
| RNF12 | A API deve seguir o padrão REST, com autenticação/autorização por token, versionamento de endpoints e documentação (ex.: OpenAPI/Swagger). |
| RNF13 | Cálculo determinístico e auditável: toda simulação de custo deve guardar os custos e conversões usados no momento (snapshot), permitindo reprodução exata posterior e consulta via RF35. |
| RNF14 | Desempenho de cálculo: calcular o custo de uma receita ou kit com até 50 itens/componentes em menos de 1 segundo. |
| RNF15 | Rastreabilidade de lote e versão: toda produção e venda deve referenciar a versão da receita utilizada e o snapshot de consumo/custo correspondente (RF10, ProducaoInsumo). Para venda de kits (RF21/RF22), o VendaItem deve registrar um snapshot dos componentes e de seus custos no momento da venda, preservando o histórico mesmo que a composição do kit mude depois. |
| RNF16 | Alertas de validade e custo defasado: o sistema deve notificar ou sinalizar insumos com custo desatualizado (RF34) e lotes/produtos próximos do vencimento. Para produtos acabados com validade definida (RF07), este alerta complementa o RF12 (estoque baixo), cobrindo também risco de vencimento, não apenas quantidade. |
| RNF17 | Hospedagem local de uso pessoal: o sistema deve poder ser hospedado em ambiente local de baixo custo (ex.: mini-servidor Linux/Android antigo via Termux ou PC antigo com Linux) usando banco leve (ex.: SQLite) e backend leve (ex.: FastAPI/Node.js), dimensionado para 1 a 3 usuárias e baixo volume de dados, sem perder a integridade transacional (RF19) nem a consistência após falhas (RNF06). |
| RNF18 | Backup externo e continuidade: além do backup local (RNF04), o sistema deve permitir exportação automática diária do banco de dados para armazenamento externo (ex.: Google Drive, PC ou HD externo), de modo que a perda ou falha do aparelho servidor não resulte em perda definitiva dos dados. |

## 3. Entidades Principais

Resumo das principais entidades do sistema e como se relacionam, como base para o modelo de dados.

| Entidade | Descrição | Relaciona-se com |
| --- | --- | --- |
| Usuário | Pessoa com acesso ao sistema (proprietária, colaboradora), vinculada a um perfil. | Perfil |
| Perfil | Define o que cada tipo de usuário pode acessar (ex.: Proprietária, Colaboradora). | Usuário |
| Insumo | Matéria-prima usada na produção (óleo, cera, essência, extrato, mica, embalagem primária/secundária, acabamento/decorativo, rótulo, erva seca, corante), com categoria, unidade de estoque, unidade de uso, custo unitário com data de atualização, densidade/fator de conversão e fator de perda opcionais, estoque atual, estoque mínimo, indicador ativo/inativo e uma observação livre sobre características sensoriais/visuais (ex.: cor, transparência, brilho, aroma). | Receita (via ReceitaComponente) |
| Receita | Composição de um produto: quais insumos e em que quantidade são necessários para produzi-lo, além do tipo (paramétrica, volumétrica, mistura seca, líquida espumante), rendimento base com quantidade e unidade (ex.: 1000g), unidades produzidas nesse rendimento, validade do produto gerado, instruções de processo/temperatura, status (ativa/inativa) e versão, para preservar o histórico de produções antigas mesmo que a receita seja alterada. | ReceitaComponente, TipoBase/RegraBase, Produto, Produção |
| ReceitaComponente | Liga uma Receita a um componente da receita, que pode ser um Insumo, um Blend/MisturaEssencia ou uma Subpreparacao (campo tipo: Insumo/Blend/Subpreparacao), guardando a quantidade de cada componente usada na receita, na unidade de medida compatível com a do componente. | Receita, Insumo, Blend, Subpreparacao |
| Produção | Registro de um lote produzido a partir de uma receita (guardando a versão utilizada), com a quantidade desejada do lote e o fator de escala aplicado (RF14). Registra status/etapa (em preparo, em descanso/secagem/maceração, liberado), data de início, data de liberação, validade, rendimento teórico e rendimento real de envase, e eventual sobra a granel ou perda (RF27, RF28). Ao ser criada (status Em preparo), valida e debita os insumos na quantidade proporcional em transação atômica e gera o snapshot de consumo (ProducaoInsumo). Ao ser liberada, registra o rendimento real de envase e credita o estoque do produto na quantidade convertida, registrando eventual sobra a granel ou perda. | Receita, Produto |
| Produto | Item final pronto para venda (ex.: Sabonete de Lavanda 100g), simples ou composto/kit (via KitComponente, com modo montado/virtual, RF21), com preço de venda atual, unidade de venda, conteúdo líquido por unidade, capacidade da embalagem e volume/peso de envase quando aplicável (RF07), receita de origem (quando aplicável), estoque atual e indicador ativo/inativo. | Receita, Produção, Venda |
| Venda | Registro de uma venda, com data, valor total, forma de pagamento, cliente opcional e status; contém um ou mais itens (VendaItem), cada um debitando o estoque do produto correspondente. A venda de um kit segue o modo definido no RF21/RF22: no modo “montado”, debita apenas o estoque do próprio kit; no modo “virtual”, debita diretamente os componentes do kit. | Produto |
| Combinação | Anotação de uma mistura/teste com vários insumos (ex.: essência de camomila + essência de aveia + extrato de amêndoa) e uma descrição livre, sem gerar baixa de estoque. Possui status (em teste / convertida em receita), pode estar relacionada a um Blend/MisturaEssencia, e pode virar uma Receita. | Insumo (via CombinacaoInsumo), Receita |
| ProducaoInsumo | Snapshot do consumo real de insumos em uma produção: insumo, quantidade consumida e custo unitário no momento da produção. Preserva o histórico mesmo se a receita ou o custo do insumo mudarem depois. | Produção, Insumo |
| VendaItem | Item de uma venda: produto, quantidade, preço unitário praticado, desconto e total do item. A baixa de estoque do produto ocorre por item. | Venda, Produto |
| MovimentoEstoque | Movimentação de estoque de insumos ou produtos: tipo (entrada por compra, ajuste manual, perda/quebra, consumo por produção, venda, devolução/correção), quantidade, data, motivo, usuário responsável, saldo anterior e saldo posterior. | Insumo, Produto, Usuário |
| Permissão | Matriz de permissões por perfil e funcionalidade (ex.: Proprietária: tudo; Colaboradora: registrar produção e venda, consultar estoque, sem alterar custos ou usuários). | Perfil |
| ConversaoUnidade | Associa uma unidade caseira (gota, colher de café, colher de sopa, cm de fita) a um insumo e seu equivalente em ml/g, usada para converter quantidades de receita em unidade de estoque. | Insumo |
| ReceitaAditivo / RegraFaixa | Para receitas paramétricas: insumo aditivo, quantidade mínima, padrão e máxima, unidade, e condição opcional (ex.: proibido em base transparente). | Receita, Insumo |
| Blend / MisturaEssencia | Composição percentual de duas ou mais essências (insumos) que soma 100%; pode ser usado como item de receita, com custo e consumo calculados proporcionalmente. | Insumo, Receita, Combinação |
| Subpreparacao | Preparo intermediário a partir de insumos convertidos (ex.: corante diluído, mentol diluído); pode gerar estoque intermediário próprio, usado em receitas. | Insumo, Receita |
| KitComponente | Componente de um produto composto/kit: aponta para um produto acabado ou um insumo (embalagem/acabamento), com quantidade, unidade e indicador opcional. | Produto, Insumo |
| CustoIndireto / ConfiguracaoCusto | Parâmetros de precificação: custo de embalagem por unidade, mão de obra por lote/hora, custos fixos mensais, produção mensal estimada, impostos e taxas de cartão/marketplace. | Produto |
| SimulacaoCusto | Snapshot de uma simulação de custo/preço: custos de insumo, parâmetros de custo indireto, fórmula aplicada e preço resultante no momento da simulação. | Produto, Receita |
| FichaBancada / Rótulo | Documentos gerados para impressão: ficha de bancada (ingredientes calculados e ordem de preparo) e rótulo técnico (composição, modo de uso, precauções, validade, contato). | Receita, Produto |
| TipoBase / RegraBase | Define, para receitas paramétricas por base (RF24), o nome da base (ex.: Base Transparente/Cristal), o limite total percentual de aditivos em conjunto e condições/regras específicas (ex.: bloquear manteiga em base transparente). | Receita |
| EstoqueIntermediario | Representa saldo de sobra a granel ou subpreparação pronta aguardando uso (RF28, RF31), tratado como um tipo de MovimentoEstoque/saldo específico, vinculado à receita/subpreparação de origem. | Receita, MovimentoEstoque |

**Fluxo resumido:** Insumo → compõe → Receita → gera, ao ser produzida → Produto → é vendido em → Venda.

## 4. Backlog de Melhorias Futuras

Itens identificados como importantes, mas fora do escopo do MVP inicial — podem virar requisitos formais em uma próxima versão.

| Item | Descrição |
| --- | --- |
| Cancelamento de venda / devolução | Permitir cancelar uma venda confirmada, estornando o estoque dos produtos envolvidos. |
| Cancelamento/estorno de produção | Permitir desfazer um registro de produção feito por engano, devolvendo insumos ao estoque. |
| Histórico de preços e custos | Guardar os valores anteriores de custo de insumo e preço de produto ao longo do tempo, não só o valor atual. |
| Conversão de unidades | Conversão automática avançada entre quaisquer unidades de compra e uso informadas livremente pelo usuário (além das já registradas em RF03/ConversaoUnidade e RF26), com histórico dos fatores de conversão utilizados. |
| Validade/lote de insumos | Registrar data de validade e lote de compra de insumos perecíveis. |
| Fornecedor e compra | Cadastrar fornecedores e vincular compras de insumos a eles, dando origem às entradas de estoque (RF18). |
| Alerta proativo de estoque baixo | Evoluir o RF12 (consulta) para notificação/alerta automático ao usuário, não apenas consulta sob demanda. |
| Auditoria | Registrar quem alterou estoque, receita, custo ou venda, para rastreabilidade completa. |
| Recuperação de senha, logout e política de senha | Fluxo de recuperação de senha, logout explícito e regras de complexidade/expiração de senha. |
| Exportação de relatórios | Exportar relatórios (RF13, RF18) em CSV ou PDF. |
| Dashboard/resumo operacional | Tela inicial com resumo de vendas do dia, estoque baixo e produções recentes. |
| Integração com impressora térmica de rótulos | Imprimir rótulos (RF30) diretamente em impressora térmica, em vez de apenas gerar o documento para impressão comum. |
| Validação regulatória do rótulo (ANVISA/INMETRO) | Checar automaticamente se o rótulo técnico (RF30) atende a requisitos regulatórios de cosméticos/saneantes artesanais. |

## 5. Priorização Recomendada (MVP)

1. RF01, RF02 e RF20 (permissões).
2. RF03, RF04 e RF18 (insumos com categorias, unidades e movimentações).
3. RF05, RF24 e RF14 (receitas paramétricas e escala).
4. RF07, RF23, RF21 e RF22 (produto simples/composto, kits e insumos de embalagem).
5. RF06, RF19, RF27 e RF28 (produção com transação, etapas e rendimento real).
6. RF08 e RF09 (estoque de produto e vendas com VendaItem).
7. RF11, RF17 e RF32–RF34 (custo e formação de preço).
8. RF10, RF12, RF13, RF15, RF16/RF25, RF26, RF29, RF30, RF31, RF35 conforme viabilidade.
9. Empacotamento PWA + hospedagem local (RNF01, RNF07, RNF17, RNF18) e backup externo diário.

**Nota de implantação do MVP:** o MVP deve ser entregue como aplicação web responsiva/PWA (RNF01/RNF07), com backend leve e banco SQLite (RNF17), backup local + exportação diária externa (RNF04/RNF18), permitindo acesso pelo PC e pelos celulares na mesma rede local (ou via túnel seguro, ex.: Tailscale/Cloudflare Tunnel, para acesso fora de casa).

## Conclusão da Revisão

Esta base foi revisada para corrigir a dependência circular entre RF06 e RF07; definir unidades, rendimento e momentos de débito/crédito de estoque; incluir movimentações de entrada; estruturar vendas com itens; registrar snapshot de consumo na produção; explicitar concorrência e transações atômicas; criar matriz de permissões; incorporar receitas paramétricas, blends, subpreparações, kits e insumos de embalagem; e detalhar o módulo de custos e formação de preço. As RNFs foram tornadas mensuráveis e adaptadas para uso pessoal com hospedagem local de baixo custo e acesso via PWA.

## Resumo das Alterações desta Versão

- **RNF01, RNF03, RNF07, RNF08 e RNF13** ajustados para uso pessoal (1 a 5 usuários simultâneos), acesso via PWA em PC e celular e resposta mensurável em rede local/móvel.
- **Novos RNF17 e RNF18:** hospedagem local de baixo custo (ex.: Android antigo via Termux ou PC com Linux + SQLite) e backup externo diário para armazenamento fora do servidor.
- **Limpeza de consistência:** entidade Produção ajustada (débito na criação, crédito na liberação); resquícios de ReceitaInsumo substituídos por ReceitaComponente; RF03, RF04, RF05 e RF08 alinhados ao novo fluxo; typo corrigido.
- **MVP:** inclui empacotamento PWA e rotina de backup externo diário como parte da entrega mínima.
