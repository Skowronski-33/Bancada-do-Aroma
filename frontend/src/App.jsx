import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Home from './pages/Home';
import Insumos from './pages/Insumos/Insumos';
import InsumoDetalhe from './pages/Insumos/InsumoDetalhe';
import Receitas from './pages/Receitas/Receitas';
import ReceitaDetalhe from './pages/Receitas/ReceitaDetalhe';
import Produtos from './pages/Produtos/Produtos';
import ProdutoDetalhe from './pages/Produtos/ProdutoDetalhe';
import Producoes from './pages/Producoes/Producoes';
import ProducaoDetalhe from './pages/Producoes/ProducaoDetalhe';
import Vendas from './pages/Vendas/Vendas';
import VendaDetalhe from './pages/Vendas/VendaDetalhe';
import Custos from './pages/Custos/Custos';
import Usuarios from './pages/Usuarios/Usuarios';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Home />} />
        <Route path="insumos" element={<Insumos />} />
        <Route path="insumos/:id" element={<InsumoDetalhe />} />
        <Route path="receitas" element={<Receitas />} />
        <Route path="receitas/:id" element={<ReceitaDetalhe />} />
        <Route path="produtos" element={<Produtos />} />
        <Route path="produtos/:id" element={<ProdutoDetalhe />} />
        <Route path="producoes" element={<Producoes />} />
        <Route path="producoes/:id" element={<ProducaoDetalhe />} />
        <Route path="vendas" element={<Vendas />} />
        <Route path="vendas/:id" element={<VendaDetalhe />} />
        <Route path="custos" element={<Custos />} />
        <Route path="usuarios" element={<Usuarios />} />
      </Route>
    </Routes>
  );
}
