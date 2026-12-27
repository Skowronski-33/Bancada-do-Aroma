import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, novaChaveIdempotencia } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';

const TIPOS_MOVIMENTO = [
  { valor: 'entrada_compra', label: 'Entrada por compra' },
  { valor: 'ajuste_manual', label: 'Ajuste manual' },
  { valor: 'perda_quebra', label: 'Perda/quebra' },
  { valor: 'devolucao_correcao', label: 'Devolução/correção' },
];

export default function InsumoDetalhe() {
  const { id } = useParams();
  const { temPermissao } = useAuth();
  const [insumo, setInsumo] = useState(null);
  const [movimentos, setMovimentos] = useState([]);
  const [conversoes, setConversoes] = useState([]);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  const [mov, setMov] = useState({ tipo: 'entrada_compra', quantidade: '', motivo: '' });
  const [conv, setConv] = useState({ unidade_caseira: '', equivalente_quantidade: '', equivalente_unidade: '' });

  async function carregar() {
    try {
      const [i, m, c] = await Promise.all([
        api.get(`/insumos/${id}`),
        api.get(`/insumos/${id}/movimentos`),
        api.get(`/insumos/${id}/conversoes`),
      ]);
      setInsumo(i);
      setMovimentos(m);
      setConversoes(c);
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function registrarMovimento(e) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);
    try {
      await api.post(
        `/insumos/${id}/movimentos`,
        { tipo: mov.tipo, quantidade: Number(mov.quantidade), motivo: mov.motivo || undefined },
        { idempotencyKey: novaChaveIdempotencia() }
      );
      setMov({ tipo: 'entrada_compra', quantidade: '', motivo: '' });
      setSucesso('Movimentação registrada.');
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  async function adicionarConversao(e) {
    e.preventDefault();
    setErro(null);
    try {
      await api.post(`/insumos/${id}/conversoes`, {
        ...conv,
        equivalente_quantidade: Number(conv.equivalente_quantidade),
      });
      setConv({ unidade_caseira: '', equivalente_quantidade: '', equivalente_unidade: '' });
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  if (!insumo) return <MensagemErro erro={erro} />;

  return (
    <div>
      <Link to="/insumos" className="texto-suave">‹ Insumos</Link>
      <h2>{insumo.nome}</h2>
      <MensagemErro erro={erro} />
      {sucesso && <div className="mensagem-sucesso">{sucesso}</div>}

      <div className="cartao">
        <div className="linha">
          <div><strong>Estoque atual:</strong> {insumo.estoque_atual} {insumo.unidade_estoque}</div>
          <div><strong>Mínimo:</strong> {insumo.estoque_minimo} {insumo.unidade_estoque}</div>
          <div><strong>Custo unitário:</strong> R$ {insumo.custo_unitario.toFixed(4)} / {insumo.unidade_estoque}</div>
        </div>
        <p className="texto-suave">Categoria: {insumo.categoria.replaceAll('_', ' ')} · Unidade de uso: {insumo.unidade_uso}</p>
        {insumo.observacao && <p>{insumo.observacao}</p>}
      </div>

      {temPermissao('estoque.ajustar') && (
        <div className="cartao">
          <h3>Registrar movimentação</h3>
          <form onSubmit={registrarMovimento}>
            <div className="linha">
              <div className="campo">
                <label>Tipo</label>
                <select value={mov.tipo} onChange={(e) => setMov({ ...mov, tipo: e.target.value })}>
                  {TIPOS_MOVIMENTO.map((t) => (
                    <option key={t.valor} value={t.valor}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="campo">
                <label>Quantidade {mov.tipo === 'ajuste_manual' ? '(use negativo para reduzir)' : ''}</label>
                <input type="number" step="any" value={mov.quantidade} onChange={(e) => setMov({ ...mov, quantidade: e.target.value })} required />
              </div>
              <div className="campo">
                <label>Motivo</label>
                <input value={mov.motivo} onChange={(e) => setMov({ ...mov, motivo: e.target.value })} />
              </div>
            </div>
            <button className="botao" type="submit">Registrar</button>
          </form>
        </div>
      )}

      <div className="cartao tabela-scroll">
        <h3>Histórico de movimentações</h3>
        {movimentos.length === 0 ? (
          <p className="texto-suave">Nenhuma movimentação ainda.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Data</th><th>Tipo</th><th>Qtd.</th><th>Saldo depois</th><th>Motivo</th></tr>
            </thead>
            <tbody>
              {movimentos.map((m) => (
                <tr key={m.id}>
                  <td>{m.data}</td>
                  <td className="texto-suave">{m.tipo.replaceAll('_', ' ')}</td>
                  <td>{m.quantidade > 0 ? '+' : ''}{m.quantidade}</td>
                  <td>{m.saldo_posterior}</td>
                  <td className="texto-suave">{m.motivo || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="cartao">
        <h3>Conversões de unidade caseira</h3>
        <p className="texto-suave">Ex.: 1 colher de sopa = 15 ml</p>
        {conversoes.length > 0 && (
          <ul>
            {conversoes.map((c) => (
              <li key={c.id}>1 {c.unidade_caseira} = {c.equivalente_quantidade} {c.equivalente_unidade}</li>
            ))}
          </ul>
        )}
        {temPermissao('insumos.escrever') && (
          <form onSubmit={adicionarConversao}>
            <div className="linha">
              <div className="campo">
                <label>Unidade caseira</label>
                <input value={conv.unidade_caseira} onChange={(e) => setConv({ ...conv, unidade_caseira: e.target.value })} required />
              </div>
              <div className="campo">
                <label>Equivale a</label>
                <input type="number" step="any" value={conv.equivalente_quantidade} onChange={(e) => setConv({ ...conv, equivalente_quantidade: e.target.value })} required />
              </div>
              <div className="campo">
                <label>Unidade</label>
                <input value={conv.equivalente_unidade} onChange={(e) => setConv({ ...conv, equivalente_unidade: e.target.value })} required />
              </div>
            </div>
            <button className="botao-secundario" type="submit">Adicionar conversão</button>
          </form>
        )}
      </div>
    </div>
  );
}
