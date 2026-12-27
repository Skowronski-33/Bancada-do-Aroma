import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import Icone from './Icone';

const GRUPOS_NAV = [
  {
    rotulo: 'Operação',
    itens: [
      { to: '/', label: 'Início', icone: 'inicio', chave: null },
      { to: '/producoes', label: 'Produção', icone: 'producao', chave: 'producao.ler' },
      { to: '/vendas', label: 'Vendas', icone: 'vendas', chave: 'vendas.ler' },
    ],
  },
  {
    rotulo: 'Cadastros',
    itens: [
      { to: '/insumos', label: 'Insumos', icone: 'insumos', chave: 'insumos.ler' },
      { to: '/receitas', label: 'Receitas', icone: 'receitas', chave: 'receitas.ler' },
      { to: '/produtos', label: 'Produtos', icone: 'produtos', chave: 'produtos.ler' },
    ],
  },
  {
    rotulo: 'Gestão',
    itens: [{ to: '/custos', label: 'Custos', icone: 'custos', chave: 'custos.ler' }],
  },
  {
    rotulo: 'Sistema',
    itens: [{ to: '/usuarios', label: 'Perfis', icone: 'usuarias', chave: 'usuarios.gerenciar' }],
  },
];

function useAlertas(temPermissao) {
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        let estoqueBaixo = 0;
        let aguardandoLiberacao = 0;
        if (temPermissao('insumos.ler')) {
          const insumos = await api.get('/insumos?estoque_baixo=true');
          estoqueBaixo = insumos.length;
        }
        if (temPermissao('producao.ler')) {
          const producoes = await api.get('/producoes');
          const agora = new Date();
          aguardandoLiberacao = producoes.filter(
            (p) => p.status !== 'liberado' && new Date(p.data_prevista_liberacao.replace(' ', 'T') + 'Z') <= agora
          ).length;
        }
        if (!cancelado) setTotal(estoqueBaixo + aguardandoLiberacao);
      } catch {
        // sino e' um indicador discreto - falha silenciosa nao deve atrapalhar a navegacao
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [temPermissao]);

  return total;
}

export default function Layout() {
  const { usuario, logout, temPermissao } = useAuth();
  const location = useLocation();
  const [drawerAberto, setDrawerAberto] = useState(false);
  const alertasTotal = useAlertas(temPermissao);

  useEffect(() => {
    setDrawerAberto(false);
  }, [location.pathname]);

  const grupos = GRUPOS_NAV.map((grupo) => ({
    ...grupo,
    itens: grupo.itens.filter((item) => !item.chave || temPermissao(item.chave)),
  })).filter((grupo) => grupo.itens.length > 0);

  const nomeExibido =
    usuario?.nome && usuario?.perfil_nome && usuario.nome !== usuario.perfil_nome
      ? `${usuario.nome} · ${usuario.perfil_nome}`
      : usuario?.nome || usuario?.perfil_nome;

  return (
    <div className="app-shell">
      {drawerAberto && <div className="drawer-fundo" onClick={() => setDrawerAberto(false)} aria-hidden="true" />}

      <nav className={`nav-lateral ${drawerAberto ? 'aberto' : ''}`}>
        {grupos.map((grupo) => (
          <div className="grupo-nav" key={grupo.rotulo}>
            <span className="rotulo-grupo-nav">{grupo.rotulo}</span>
            {grupo.itens.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => (isActive ? 'ativo' : '')}>
                <span className="icone-nav"><Icone nome={item.icone} /></span>
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="app-coluna-principal">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
            <button className="botao-menu" onClick={() => setDrawerAberto((v) => !v)} aria-label="Abrir menu">
              <Icone nome="menu" tamanho={22} />
            </button>
            <strong>
              <img src="/icons/icon-192.png" alt="" className="logo-topo" />
              <span className="nome-app-texto">Bancada do Aroma</span>
            </strong>
          </div>
          <div className="topbar-usuario">
            <Link to="/" className="botao-sino" aria-label="Alertas">
              <Icone nome="sino" tamanho={20} />
              {alertasTotal > 0 && <span className="marcador-sino">{alertasTotal > 9 ? '9+' : alertasTotal}</span>}
            </Link>
            <span className="texto-suave">{nomeExibido}</span>
            <button className="botao-sair" onClick={logout}>Sair</button>
          </div>
        </header>
        <main className="app-conteudo">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
