import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, novaChaveIdempotencia } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';
import Icone from '../../components/Icone';

export default function Vendas() {
  const { temPermissao } = useAuth();
  const [vendas, setVendas] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState('pix');
  const [clienteNome, setClienteNome] = useState('');
  const [itens, setItens] = useState([{ produto_id: '', quantidade: '', desconto: '' }]);
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function carregar() {
    try {
      const [v, p] = await Promise.all([api.get('/vendas'), api.get('/produtos')]);
      setVendas(v.vendas);
      setProdutos(p.filter((x) => x.ativo));
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function atualizarItem(idx, campo, valor) {
    const copia = [...itens];
    copia[idx] = { ...copia[idx], [campo]: valor };
    setItens(copia);
  }

  async function aoCriar(e) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await api.post(
        '/vendas',
        {
          forma_pagamento: formaPagamento,
          cliente_nome: clienteNome || undefined,
          itens: itens.map((i) => ({
            produto_id: Number(i.produto_id),
            quantidade: Number(i.quantidade),
            desconto: i.desconto ? Number(i.desconto) : 0,
          })),
        },
        { idempotencyKey: novaChaveIdempotencia() }
      );
      setItens([{ produto_id: '', quantidade: '', desconto: '' }]);
      setClienteNome('');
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
        <h2>Vendas</h2>
        {temPermissao('vendas.criar') && (
          <button className="botao" onClick={() => setMostrarForm((v) => !v)}>
            {mostrarForm ? 'Cancelar' : '+ Nova venda'}
          </button>
        )}
      </div>

      <MensagemErro erro={erro} />

      {mostrarForm && (
        <form className="cartao" onSubmit={aoCriar}>
          <div className="linha">
            <div className="campo">
              <label>Forma de pagamento</label>
              <select value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)}>
                <option value="pix">Pix</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao">Cartão</option>
              </select>
            </div>
            <div className="campo">
              <label>Cliente (opcional)</label>
              <input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} />
            </div>
          </div>

          <h3>Itens</h3>
          {itens.map((item, idx) => (
            <div className="linha" key={idx}>
              <div className="campo">
                <label>Produto</label>
                <select value={item.produto_id} onChange={(e) => atualizarItem(idx, 'produto_id', e.target.value)} required>
                  <option value="">Selecione...</option>
                  {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome} (R$ {p.preco_venda.toFixed(2)})</option>)}
                </select>
              </div>
              <div className="campo">
                <label>Quantidade</label>
                <input type="number" value={item.quantidade} onChange={(e) => atualizarItem(idx, 'quantidade', e.target.value)} required />
              </div>
              <div className="campo">
                <label>Desconto (R$)</label>
                <input type="number" step="any" value={item.desconto} onChange={(e) => atualizarItem(idx, 'desconto', e.target.value)} />
              </div>
              {itens.length > 1 && (
                <button type="button" className="botao-secundario" style={{ alignSelf: 'flex-end', marginBottom: '0.75rem' }} onClick={() => setItens(itens.filter((_, i) => i !== idx))}>
                  Remover
                </button>
              )}
            </div>
          ))}
          <button type="button" className="botao-secundario" onClick={() => setItens([...itens, { produto_id: '', quantidade: '', desconto: '' }])}>
            + Adicionar item
          </button>

          <div style={{ marginTop: '0.75rem' }}>
            <button className="botao" type="submit" disabled={enviando}>{enviando ? 'Registrando...' : 'Registrar venda'}</button>
          </div>
        </form>
      )}

      {vendas.length === 0 ? (
        <div className="lista-vazia">
          <div className="lista-vazia-icone"><Icone nome="vazio" tamanho={32} /></div>
          <p>Nenhuma venda registrada ainda.</p>
        </div>
      ) : (
        <div className="cartao tabela-scroll">
          <table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Pagamento</th><th>Total</th></tr></thead>
            <tbody>
              {vendas.map((v) => (
                <tr key={v.id}>
                  <td><Link to={`/vendas/${v.id}`}>{v.data}</Link></td>
                  <td className="texto-suave">{v.cliente_nome || '-'}</td>
                  <td className="texto-suave">{v.forma_pagamento}</td>
                  <td>R$ {v.valor_total.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
