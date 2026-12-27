// Chaves de permissao fixas do sistema (RF20). Cada chave e' usada em
// requerPermissao(chave) nas rotas. A matriz padrao abaixo e' aplicada no seed
// e pode ser ajustada depois via /api/perfis/:id/permissoes.
const CHAVES_PERMISSAO = [
  'usuarios.gerenciar',
  'perfis.gerenciar',
  'insumos.ler',
  'insumos.escrever',
  'estoque.ler',
  'estoque.ajustar',
  'receitas.ler',
  'receitas.escrever',
  'produtos.ler',
  'produtos.escrever',
  'producao.ler',
  'producao.criar',
  'producao.liberar',
  'vendas.ler',
  'vendas.criar',
  'custos.ler',
  'custos.escrever',
];

const MATRIZ_PADRAO = {
  Proprietaria: CHAVES_PERMISSAO, // acesso total
  Colaboradora: [
    'insumos.ler',
    'estoque.ler',
    'receitas.ler',
    'produtos.ler',
    'producao.ler',
    'producao.criar',
    'producao.liberar',
    'vendas.ler',
    'vendas.criar',
  ],
};

module.exports = { CHAVES_PERMISSAO, MATRIZ_PADRAO };
