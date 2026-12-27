const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./modules/auth/auth.routes');
const usuariosRoutes = require('./modules/usuarios/usuarios.routes');
const perfisRoutes = require('./modules/perfis/perfis.routes');
const insumosRoutes = require('./modules/insumos/insumos.routes');
const receitasRoutes = require('./modules/receitas/receitas.routes');
const tiposBaseRoutes = require('./modules/receitas/tiposBase.routes');
const produtosRoutes = require('./modules/produtos/produtos.routes');
const producaoRoutes = require('./modules/producao/producao.routes');
const vendasRoutes = require('./modules/vendas/vendas.routes');
const custosRoutes = require('./modules/custos/custos.routes');
const blendsRoutes = require('./modules/blends/blends.routes');
const subpreparacoesRoutes = require('./modules/subpreparacoes/subpreparacoes.routes');
const combinacoesRoutes = require('./modules/combinacoes/combinacoes.routes');
const configuracaoNegocioRoutes = require('./modules/configuracaoNegocio/configuracaoNegocio.routes');
const linhasProdutoRoutes = require('./modules/linhasProduto/linhasProduto.routes');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/perfis', perfisRoutes);
app.use('/api/insumos', insumosRoutes);
app.use('/api/receitas', receitasRoutes);
app.use('/api/tipos-base', tiposBaseRoutes);
app.use('/api/produtos', produtosRoutes);
app.use('/api/producoes', producaoRoutes);
app.use('/api/vendas', vendasRoutes);
app.use('/api/custos', custosRoutes);
app.use('/api/blends', blendsRoutes);
app.use('/api/subpreparacoes', subpreparacoesRoutes);
app.use('/api/combinacoes', combinacoesRoutes);
app.use('/api/configuracao-negocio', configuracaoNegocioRoutes);
app.use('/api/linhas-produto', linhasProdutoRoutes);

app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota nao encontrada.' }));
app.use(errorHandler);

// Em producao (Termux/PC), o build do PWA (frontend/dist) e' servido pelo mesmo
// processo Node - um unico servidor, sem Nginx. Em desenvolvimento, o frontend
// roda separado via `vite` (porta 5173) com proxy para /api, e esse bloco e'
// simplesmente ignorado por nao encontrar a pasta dist.
const distPath = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
}

module.exports = app;
