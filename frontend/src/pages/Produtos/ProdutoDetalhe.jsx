import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, novaChaveIdempotencia } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';
import TextareaAutoAjustavel from '../../components/TextareaAutoAjustavel';

export default function ProdutoDetalhe() {
  const { id } = useParams();
  const { temPermissao } = useAuth();
  const [produto, setProduto] = useState(null);
  const [rotulo, setRotulo] = useState(null);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  const [quantidadeMontar, setQuantidadeMontar] = useState('');
  const [formRotulo, setFormRotulo] = useState({ modo_uso: '', precaucoes: '', numero_aplicacoes: '' });

  async function carregar() {
    try {
      setProduto(await api.get(`/produtos/${id}`));
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function montarKit(e) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);
    try {
      await api.post(`/produtos/${id}/montar-kit`, { quantidade: Number(quantidadeMontar) }, { idempotencyKey: novaChaveIdempotencia() });
      setSucesso('Kit montado com sucesso.');
      setQuantidadeMontar('');
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  async function verRotulo() {
    setErro(null);
    try {
      setRotulo(await api.get(`/produtos/${id}/rotulo`));
    } catch (err) {
      setErro(err);
    }
  }

  async function salvarRotulo(e) {
    e.preventDefault();
    setErro(null);
    try {
      await api.put(`/produtos/${id}/rotulo`, {
        ...formRotulo,
        numero_aplicacoes: formRotulo.numero_aplicacoes ? Number(formRotulo.numero_aplicacoes) : null,
      });
      await verRotulo();
    } catch (err) {
      setErro(err);
    }
  }

  if (!produto) return <MensagemErro erro={erro} />;

  return (
    <div>
      <Link to="/produtos" className="texto-suave">‹ Produtos</Link>
      <h2>{produto.nome}</h2>
      <MensagemErro erro={erro} />
      {sucesso && <div className="mensagem-sucesso">{sucesso}</div>}

      <div className="cartao">
        {produto.linha_produto_nome && <span className="selo" style={{ marginBottom: 6 }}>{produto.linha_produto_nome}</span>}
        <p className="texto-suave">{produto.tipo === 'simples' ? 'Produto simples' : `Kit (modo ${produto.modo_kit})`}</p>
        <p><strong>Preço:</strong> R$ {produto.preco_venda.toFixed(2)} · <strong>Estoque:</strong> {produto.estoque_atual}</p>
        {produto.conteudo_liquido_quantidade && <p>Conteúdo líquido: {produto.conteudo_liquido_quantidade} {produto.conteudo_liquido_unidade}</p>}
      </div>

      {produto.tipo === 'composto_kit' && (
        <div className="cartao">
          <h3>Componentes</h3>
          <ul>
            {produto.componentes.map((c) => (
              <li key={c.id}>{c.quantidade} {c.unidade} de {c.produto_nome || c.insumo_nome}</li>
            ))}
          </ul>

          {produto.modo_kit === 'montado' && temPermissao('produtos.escrever') && (
            <form onSubmit={montarKit}>
              <div className="linha">
                <div className="campo">
                  <label>Quantidade de kits a montar</label>
                  <input type="number" value={quantidadeMontar} onChange={(e) => setQuantidadeMontar(e.target.value)} required />
                </div>
              </div>
              <button className="botao" type="submit">Montar kit</button>
            </form>
          )}
        </div>
      )}

      <div className="cartao">
        <h3>Rótulo técnico (RF30)</h3>
        {temPermissao('produtos.escrever') && (
          <form onSubmit={salvarRotulo}>
            <div className="campo">
              <label>Modo de uso</label>
              <TextareaAutoAjustavel value={formRotulo.modo_uso} onChange={(e) => setFormRotulo({ ...formRotulo, modo_uso: e.target.value })} />
            </div>
            <div className="campo">
              <label>Precauções</label>
              <TextareaAutoAjustavel value={formRotulo.precaucoes} onChange={(e) => setFormRotulo({ ...formRotulo, precaucoes: e.target.value })} />
            </div>
            <div className="campo">
              <label>Número de aplicações (opcional)</label>
              <input type="number" value={formRotulo.numero_aplicacoes} onChange={(e) => setFormRotulo({ ...formRotulo, numero_aplicacoes: e.target.value })} />
            </div>
            <div className="lista-acoes">
              <button className="botao-secundario" type="submit">Salvar rótulo</button>
              <button className="botao" type="button" onClick={verRotulo}>Gerar rótulo</button>
            </div>
          </form>
        )}

        {rotulo && (
          <div className="cartao" style={{ marginTop: '0.75rem' }}>
            {rotulo.linha_produto_nome && <span className="selo">{rotulo.linha_produto_nome}</span>}
            <h4>{rotulo.produto_nome}</h4>
            <p><strong>Composição:</strong> {rotulo.composicao.join(', ') || '-'}</p>
            {rotulo.modo_uso && <p><strong>Modo de uso:</strong> {rotulo.modo_uso}</p>}
            {rotulo.precaucoes && <p><strong>Precauções:</strong> {rotulo.precaucoes}</p>}
            <p><strong>Peso líquido:</strong> {rotulo.peso_liquido} {rotulo.unidade_peso_liquido}</p>
            {rotulo.validade_dias && <p><strong>Validade:</strong> {rotulo.validade_dias} dias após fabricação</p>}
            <p className="texto-suave">
              {rotulo.contato.nome_negocio} {rotulo.contato.whatsapp && `· ${rotulo.contato.whatsapp}`} {rotulo.contato.instagram && `· ${rotulo.contato.instagram}`}
            </p>
            <p className="texto-suave">Lote: _____ Fabricação: _____ Validade: _____</p>
          </div>
        )}
      </div>
    </div>
  );
}
