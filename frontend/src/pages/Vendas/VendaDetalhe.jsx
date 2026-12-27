import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../api/client';
import MensagemErro from '../../components/MensagemErro';

export default function VendaDetalhe() {
  const { id } = useParams();
  const [venda, setVenda] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    api.get(`/vendas/${id}`).then(setVenda).catch(setErro);
  }, [id]);

  if (!venda) return <MensagemErro erro={erro} />;

  return (
    <div>
      <Link to="/vendas" className="texto-suave">‹ Vendas</Link>
      <h2>Venda #{venda.id}</h2>
      <MensagemErro erro={erro} />
      <div className="cartao">
        <p className="texto-suave">{venda.data} · {venda.forma_pagamento} · {venda.cliente_nome || 'sem cliente informado'}</p>
        <p><strong>Total: R$ {venda.valor_total.toFixed(2)}</strong></p>
      </div>
      <div className="cartao tabela-scroll">
        <h3>Itens</h3>
        <table>
          <thead><tr><th>Produto</th><th>Qtd.</th><th>Preço unit.</th><th>Desconto</th><th>Total</th></tr></thead>
          <tbody>
            {venda.itens.map((i) => (
              <tr key={i.id}>
                <td>{i.produto_nome}</td>
                <td>{i.quantidade}</td>
                <td>R$ {i.preco_unitario.toFixed(2)}</td>
                <td>R$ {i.desconto.toFixed(2)}</td>
                <td>R$ {i.total_item.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {venda.itens.some((i) => i.snapshot_componentes) && (
          <div style={{ marginTop: '0.75rem' }}>
            <p className="texto-suave">Itens de kit virtual debitaram diretamente seus componentes:</p>
            {venda.itens.filter((i) => i.snapshot_componentes).map((i) => (
              <ul key={i.id}>
                {i.snapshot_componentes.map((c, idx) => (
                  <li key={idx} className="texto-suave">{c.nome}: {c.quantidade} {c.unidade}</li>
                ))}
              </ul>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
