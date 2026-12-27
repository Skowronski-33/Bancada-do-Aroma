import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, novaChaveIdempotencia } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';
import Icone from '../../components/Icone';

const SELOS_STATUS = {
  em_preparo: 'selo-aviso',
  em_descanso: 'selo-aviso',
  liberado: 'selo-sucesso',
};

export default function Producoes() {
  const { temPermissao } = useAuth();
  const [producoes, setProducoes] = useState([]);
  const [receitas, setReceitas] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState({ receita_id: '', produto_id: '', quantidade_desejada: '' });
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function carregar() {
    try {
      const [p, r, pr] = await Promise.all([api.get('/producoes'), api.get('/receitas'), api.get('/produtos?tipo=simples')]);
      setProducoes(p);
      setReceitas(r);
      setProdutos(pr);
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function aoCriar(e) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await api.post(
        '/producoes',
        {
          receita_id: Number(form.receita_id),
          produto_id: Number(form.produto_id),
          quantidade_desejada: Number(form.quantidade_desejada),
        },
        { idempotencyKey: novaChaveIdempotencia() }
      );
      setForm({ receita_id: '', produto_id: '', quantidade_desejada: '' });
      setMostrarForm(false);
      carregar();
    } catch (err) {
      setErro(err);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <div className="linha" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Produção</h2>
        {temPermissao('producao.criar') && (
          <button className="botao" onClick={() => setMostrarForm((v) => !v)}>
            {mostrarForm ? 'Cancelar' : '+ Nova produção'}
          </button>
        )}
      </div>

      <MensagemErro erro={erro} />

      {mostrarForm && (
        <form className="cartao" onSubmit={aoCriar}>
          <p className="texto-suave">Ao criar, os insumos da receita escalada são debitados imediatamente do estoque.</p>
          <div className="linha">
            <div className="campo">
              <label>Receita</label>
              <select value={form.receita_id} onChange={(e) => setForm({ ...form, receita_id: e.target.value })} required>
                <option value="">Selecione...</option>
                {receitas.map((r) => <option key={r.id} value={r.id}>{r.nome} (v{r.versao})</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Produto a creditar na liberação</label>
              <select value={form.produto_id} onChange={(e) => setForm({ ...form, produto_id: e.target.value })} required>
                <option value="">Selecione...</option>
                {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Quantidade desejada do lote</label>
              <input type="number" step="any" value={form.quantidade_desejada} onChange={(e) => setForm({ ...form, quantidade_desejada: e.target.value })} required />
            </div>
          </div>
          <button className="botao" type="submit" disabled={enviando}>{enviando ? 'Criando...' : 'Criar produção'}</button>
        </form>
      )}

      {producoes.length === 0 ? (
        <div className="lista-vazia">
          <div className="lista-vazia-icone"><Icone nome="vazio" tamanho={32} /></div>
          <p>Nenhuma produção registrada ainda.</p>
        </div>
      ) : (
        <div className="cartao tabela-scroll">
          <table>
            <thead><tr><th>Receita</th><th>Produto</th><th>Status</th><th>Início</th></tr></thead>
            <tbody>
              {producoes.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/producoes/${p.id}`}>{p.receita_nome}</Link></td>
                  <td className="texto-suave">{p.produto_nome}</td>
                  <td><span className={`selo ${SELOS_STATUS[p.status]}`}>{p.status.replaceAll('_', ' ')}</span></td>
                  <td className="texto-suave">{p.data_inicio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
