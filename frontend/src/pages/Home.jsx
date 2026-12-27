import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Icone from '../components/Icone';
import MensagemErro from '../components/MensagemErro';

const DATA_CRUA = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format(new Date());
const DATA_FORMATADA = DATA_CRUA.charAt(0).toUpperCase() + DATA_CRUA.slice(1);

// Datas do backend sao gravadas em UTC ("YYYY-MM-DD HH:MM:SS", sem sufixo).
// "Hoje" precisa ser calculado no fuso LOCAL de quem usa o app, entao buscamos
// vendas recentes e comparamos cada data (convertida corretamente de UTC)
// contra o dia local atual, em vez de filtrar por string no servidor.
function paraDataLocalYMD(sqliteDatetimeUtc) {
  return new Date(sqliteDatetimeUtc.replace(' ', 'T') + 'Z').toLocaleDateString('en-CA');
}

function formatarDataHoraLocal(sqliteDatetimeUtc) {
  return new Date(sqliteDatetimeUtc.replace(' ', 'T') + 'Z').toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const SELOS_STATUS = { em_preparo: 'selo-aviso', em_descanso: 'selo-aviso', liberado: 'selo-sucesso' };

export default function Home() {
  const { usuario, temPermissao } = useAuth();
  const [kpis, setKpis] = useState(null);
  const [estoqueBaixo, setEstoqueBaixo] = useState([]);
  const [ultimasProducoes, setUltimasProducoes] = useState([]);
  const [aguardandoLiberacao, setAguardandoLiberacao] = useState([]);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const chamadas = [];

        chamadas.push(temPermissao('vendas.ler') ? api.get('/vendas') : Promise.resolve(null));
        chamadas.push(temPermissao('producao.ler') ? api.get('/producoes') : Promise.resolve([]));
        chamadas.push(temPermissao('insumos.ler') ? api.get('/insumos?estoque_baixo=true') : Promise.resolve([]));

        const [vendas, producoes, insumosBaixos] = await Promise.all(chamadas);

        const agora = new Date();
        const hojeLocal = agora.toLocaleDateString('en-CA');
        const vendasDeHoje = (vendas?.vendas || []).filter((v) => paraDataLocalYMD(v.data) === hojeLocal);
        const vendasHojeValor = vendas ? vendasDeHoje.reduce((acc, v) => acc + v.valor_total, 0) : null;

        const naoLiberadas = (producoes || []).filter((p) => p.status !== 'liberado');
        const prontasPraLiberar = naoLiberadas.filter((p) => new Date(p.data_prevista_liberacao.replace(' ', 'T') + 'Z') <= agora);
        const aindaEmProcesso = naoLiberadas.filter((p) => new Date(p.data_prevista_liberacao.replace(' ', 'T') + 'Z') > agora);

        setKpis({
          vendasHojeValor,
          emProcesso: aindaEmProcesso.length,
          estoqueBaixo: (insumosBaixos || []).length,
          aguardandoLiberacao: prontasPraLiberar.length,
        });
        setEstoqueBaixo((insumosBaixos || []).slice(0, 5));
        setUltimasProducoes((producoes || []).slice(0, 5));
        setAguardandoLiberacao(prontasPraLiberar.slice(0, 5));
      } catch (err) {
        setErro(err);
      }
    })();
  }, [temPermissao]);

  return (
    <div>
      <h2 style={{ marginBottom: '0.1rem' }}>Olá, {usuario?.nome?.split(' ')[0]}</h2>
      <p className="texto-suave">{DATA_FORMATADA}</p>

      <MensagemErro erro={erro} />

      {kpis && (
        <div className="grade-kpi">
          {kpis.vendasHojeValor !== null && (
            <Link to="/vendas" className="cartao-kpi-principal">
              <span className="rotulo-kpi"><Icone nome="vendas" tamanho={16} /> Vendas hoje</span>
              <strong className="valor-kpi-principal">R$ {kpis.vendasHojeValor.toFixed(2)}</strong>
            </Link>
          )}
          <div className="grade-kpi-chips">
            <Link to="/producoes" className="chip-kpi">
              <span className="rotulo-kpi"><Icone nome="producao" tamanho={13} /> Em produção</span>
              <strong>{kpis.emProcesso}</strong>
            </Link>
            <Link to="/producoes" className={`chip-kpi ${kpis.aguardandoLiberacao > 0 ? 'chip-kpi-aviso' : ''}`}>
              <span className="rotulo-kpi"><Icone nome="relogio" tamanho={13} /> Aguardando liberação</span>
              <strong>{kpis.aguardandoLiberacao}</strong>
            </Link>
            <Link to="/insumos?estoque_baixo=1" className={`chip-kpi ${kpis.estoqueBaixo > 0 ? 'chip-kpi-erro' : ''}`}>
              <span className="rotulo-kpi"><Icone nome="alerta" tamanho={13} /> Estoque baixo</span>
              <strong>{kpis.estoqueBaixo}</strong>
            </Link>
          </div>
        </div>
      )}

      <section>
        <h3>Ações rápidas</h3>
        <div className="grade-acoes">
          {temPermissao('producao.criar') && (
            <Link className="cartao cartao-acao" to="/producoes">
              <span className="icone-acao icone-acao-producao"><Icone nome="producao" tamanho={22} /></span>
              <div style={{ flex: 1 }}>
                <strong>Registrar novo lote</strong>
                <p className="texto-suave">Nova produção</p>
              </div>
              <Icone nome="seta" tamanho={18} />
            </Link>
          )}
          {temPermissao('vendas.criar') && (
            <Link className="cartao cartao-acao" to="/vendas">
              <span className="icone-acao icone-acao-venda"><Icone nome="vendas" tamanho={22} /></span>
              <div style={{ flex: 1 }}>
                <strong>Registrar venda</strong>
                <p className="texto-suave">Nova venda</p>
              </div>
              <Icone nome="seta" tamanho={18} />
            </Link>
          )}
          {temPermissao('insumos.escrever') && (
            <Link className="cartao cartao-acao" to="/insumos">
              <span className="icone-acao icone-acao-insumo"><Icone nome="insumos" tamanho={22} /></span>
              <div style={{ flex: 1 }}>
                <strong>Cadastrar insumo</strong>
                <p className="texto-suave">Novo insumo</p>
              </div>
              <Icone nome="seta" tamanho={18} />
            </Link>
          )}
        </div>
      </section>

      <section>
        <h3>Visão geral</h3>
        <div className="grade-status">
          {temPermissao('insumos.ler') && (
            <div className="cartao">
              <h3>Estoque baixo</h3>
              {estoqueBaixo.length === 0 ? (
                <div className="estado-vazio-cartao">
                  <div className="estado-vazio-cartao-linha">
                    <Icone nome="vazio" tamanho={22} />
                    <p className="texto-suave">Nenhum insumo abaixo do mínimo.</p>
                  </div>
                </div>
              ) : (
                <>
                  <ul className="lista-resumo">
                    {estoqueBaixo.map((i) => (
                      <li key={i.id}>
                        <span>{i.nome}</span>
                        <span className="selo selo-erro">{i.estoque_atual} / mín. {i.estoque_minimo} {i.unidade_estoque}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to="/insumos?estoque_baixo=1" className="texto-suave">Ver todos →</Link>
                </>
              )}
            </div>
          )}

          {temPermissao('producao.ler') && (
            <div className="cartao">
              <h3>Lotes aguardando liberação</h3>
              {aguardandoLiberacao.length === 0 ? (
                <div className="estado-vazio-cartao">
                  <div className="estado-vazio-cartao-linha">
                    <Icone nome="vazio" tamanho={22} />
                    <p className="texto-suave">Nenhum lote pronto para liberar.</p>
                  </div>
                </div>
              ) : (
                <ul className="lista-resumo">
                  {aguardandoLiberacao.map((p) => (
                    <li key={p.id}>
                      <Link to={`/producoes/${p.id}`}>{p.receita_nome}</Link>
                      <span className="texto-suave">pronto desde {formatarDataHoraLocal(p.data_prevista_liberacao)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {temPermissao('producao.ler') && (
            <div className="cartao">
              <h3>Últimas produções</h3>
              {ultimasProducoes.length === 0 ? (
                <div className="estado-vazio-cartao">
                  <div className="estado-vazio-cartao-linha">
                    <Icone nome="vazio" tamanho={22} />
                    <p className="texto-suave">Nenhuma produção registrada ainda.</p>
                  </div>
                  {temPermissao('producao.criar') && (
                    <Link to="/producoes" className="botao">Registrar primeira produção</Link>
                  )}
                </div>
              ) : (
                <ul className="lista-resumo">
                  {ultimasProducoes.map((p) => (
                    <li key={p.id}>
                      <Link to={`/producoes/${p.id}`}>{p.receita_nome}</Link>
                      <span className={`selo ${SELOS_STATUS[p.status]}`}>{p.status.replaceAll('_', ' ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
