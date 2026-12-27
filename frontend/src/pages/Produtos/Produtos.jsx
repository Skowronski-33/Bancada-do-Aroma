import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';
import Icone from '../../components/Icone';

const VAZIO = {
  nome: '', linha_produto_id: '', tipo: 'simples', modo_kit: 'montado', preco_venda: '', unidade_venda: 'un',
  conteudo_liquido_quantidade: '', conteudo_liquido_unidade: '', receita_id: '',
};

export default function Produtos() {
  const { temPermissao } = useAuth();
  const [produtos, setProdutos] = useState([]);
  const [receitas, setReceitas] = useState([]);
  const [linhas, setLinhas] = useState([]);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [mostrarFormLinha, setMostrarFormLinha] = useState(false);
  const [novaLinha, setNovaLinha] = useState({ nome: '', descricao: '' });
  const [form, setForm] = useState(VAZIO);
  const [componentes, setComponentes] = useState([{ componente_tipo: 'produto', produto_componente_id: '', quantidade: '', unidade: 'un' }]);
  const [erro, setErro] = useState(null);

  async function carregar() {
    try {
      const [p, r, l] = await Promise.all([api.get('/produtos'), api.get('/receitas'), api.get('/linhas-produto')]);
      setProdutos(p);
      setReceitas(r);
      setLinhas(l);
    } catch (err) {
      setErro(err);
    }
  }

  async function aoCriarLinha(e) {
    e.preventDefault();
    setErro(null);
    try {
      const nova = await api.post('/linhas-produto', novaLinha);
      setNovaLinha({ nome: '', descricao: '' });
      setMostrarFormLinha(false);
      await carregar();
      setForm((f) => ({ ...f, linha_produto_id: String(nova.id) }));
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function atualizarComponente(idx, campo, valor) {
    const copia = [...componentes];
    copia[idx] = { ...copia[idx], [campo]: valor };
    setComponentes(copia);
  }

  async function aoCriar(e) {
    e.preventDefault();
    setErro(null);
    try {
      const payload = {
        nome: form.nome,
        linha_produto_id: form.linha_produto_id ? Number(form.linha_produto_id) : null,
        tipo: form.tipo,
        preco_venda: Number(form.preco_venda),
        unidade_venda: form.unidade_venda,
      };
      if (form.tipo === 'simples') {
        payload.conteudo_liquido_quantidade = form.conteudo_liquido_quantidade ? Number(form.conteudo_liquido_quantidade) : null;
        payload.conteudo_liquido_unidade = form.conteudo_liquido_unidade || null;
        payload.receita_id = form.receita_id ? Number(form.receita_id) : null;
      } else {
        payload.modo_kit = form.modo_kit;
        payload.componentes = componentes.map((c) => ({
          componente_tipo: c.componente_tipo,
          produto_componente_id: c.componente_tipo === 'produto' ? Number(c.produto_componente_id) : undefined,
          insumo_componente_id: c.componente_tipo === 'insumo' ? Number(c.insumo_componente_id) : undefined,
          quantidade: Number(c.quantidade),
          unidade: c.unidade,
        }));
      }
      await api.post('/produtos', payload);
      setForm(VAZIO);
      setComponentes([{ componente_tipo: 'produto', produto_componente_id: '', quantidade: '', unidade: 'un' }]);
      setMostrarForm(false);
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  const produtosSimples = produtos.filter((p) => p.tipo === 'simples');

  return (
    <div>
      <div className="linha" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Produtos</h2>
        {temPermissao('produtos.escrever') && (
          <button className="botao" onClick={() => setMostrarForm((v) => !v)}>
            {mostrarForm ? 'Cancelar' : '+ Novo produto'}
          </button>
        )}
      </div>

      <MensagemErro erro={erro} />

      {mostrarForm && (
        <form className="cartao" onSubmit={aoCriar}>
          <div className="linha">
            <div className="campo">
              <label>Nome</label>
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Tipo</label>
              <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                <option value="simples">Simples</option>
                <option value="composto_kit">Composto / Kit</option>
              </select>
            </div>
            <div className="campo">
              <label>Preço de venda (R$)</label>
              <input type="number" step="any" value={form.preco_venda} onChange={(e) => setForm({ ...form, preco_venda: e.target.value })} required />
            </div>
          </div>

          <div className="linha" style={{ alignItems: 'flex-end' }}>
            <div className="campo">
              <label>Linha/marca (opcional)</label>
              <select value={form.linha_produto_id} onChange={(e) => setForm({ ...form, linha_produto_id: e.target.value })}>
                <option value="">Nenhuma</option>
                {linhas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
              </select>
            </div>
            <button type="button" className="botao-secundario" style={{ marginBottom: '0.75rem' }} onClick={() => setMostrarFormLinha((v) => !v)}>
              {mostrarFormLinha ? 'Cancelar' : '+ Nova linha'}
            </button>
          </div>

          {mostrarFormLinha && (
            <div className="cartao" style={{ background: 'var(--cor-fundo)' }}>
              <div className="linha">
                <div className="campo">
                  <label>Nome da linha</label>
                  <input value={novaLinha.nome} onChange={(e) => setNovaLinha({ ...novaLinha, nome: e.target.value })} placeholder="ex.: Bem-me-quer" />
                </div>
                <div className="campo">
                  <label>Descrição (opcional)</label>
                  <input value={novaLinha.descricao} onChange={(e) => setNovaLinha({ ...novaLinha, descricao: e.target.value })} />
                </div>
              </div>
              <button type="button" className="botao-secundario" onClick={aoCriarLinha}>Salvar linha</button>
            </div>
          )}

          {form.tipo === 'simples' ? (
            <div className="linha">
              <div className="campo">
                <label>Receita de origem (opcional)</label>
                <select value={form.receita_id} onChange={(e) => setForm({ ...form, receita_id: e.target.value })}>
                  <option value="">Nenhuma</option>
                  {receitas.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
                </select>
              </div>
              <div className="campo">
                <label>Conteúdo líquido por unidade</label>
                <input type="number" step="any" value={form.conteudo_liquido_quantidade} onChange={(e) => setForm({ ...form, conteudo_liquido_quantidade: e.target.value })} />
              </div>
              <div className="campo">
                <label>Unidade do conteúdo líquido</label>
                <input value={form.conteudo_liquido_unidade} onChange={(e) => setForm({ ...form, conteudo_liquido_unidade: e.target.value })} />
              </div>
            </div>
          ) : (
            <>
              <div className="campo">
                <label>Modo do kit</label>
                <select value={form.modo_kit} onChange={(e) => setForm({ ...form, modo_kit: e.target.value })}>
                  <option value="montado">Montado (tem estoque próprio)</option>
                  <option value="virtual">Virtual (debita componentes direto na venda)</option>
                </select>
              </div>
              <h3>Componentes do kit</h3>
              {componentes.map((c, idx) => (
                <div className="linha" key={idx}>
                  <div className="campo">
                    <label>Tipo</label>
                    <select value={c.componente_tipo} onChange={(e) => atualizarComponente(idx, 'componente_tipo', e.target.value)}>
                      <option value="produto">Produto simples</option>
                      <option value="insumo">Insumo (embalagem/acabamento)</option>
                    </select>
                  </div>
                  <div className="campo">
                    <label>Item</label>
                    {c.componente_tipo === 'produto' ? (
                      <select value={c.produto_componente_id} onChange={(e) => atualizarComponente(idx, 'produto_componente_id', e.target.value)} required>
                        <option value="">Selecione...</option>
                        {produtosSimples.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                      </select>
                    ) : (
                      <input placeholder="ID do insumo" value={c.insumo_componente_id || ''} onChange={(e) => atualizarComponente(idx, 'insumo_componente_id', e.target.value)} required />
                    )}
                  </div>
                  <div className="campo">
                    <label>Quantidade</label>
                    <input type="number" step="any" value={c.quantidade} onChange={(e) => atualizarComponente(idx, 'quantidade', e.target.value)} required />
                  </div>
                  <div className="campo">
                    <label>Unidade</label>
                    <input value={c.unidade} onChange={(e) => atualizarComponente(idx, 'unidade', e.target.value)} required />
                  </div>
                </div>
              ))}
              <button type="button" className="botao-secundario" onClick={() => setComponentes([...componentes, { componente_tipo: 'produto', produto_componente_id: '', quantidade: '', unidade: 'un' }])}>
                + Adicionar componente
              </button>
            </>
          )}

          <div style={{ marginTop: '0.75rem' }}>
            <button className="botao" type="submit">Salvar produto</button>
          </div>
        </form>
      )}

      {produtos.length === 0 ? (
        <div className="lista-vazia">
          <div className="lista-vazia-icone"><Icone nome="vazio" tamanho={32} /></div>
          <p>Nenhum produto cadastrado ainda.</p>
        </div>
      ) : (
        <div className="cartao tabela-scroll">
          <table>
            <thead><tr><th>Nome</th><th>Linha</th><th>Tipo</th><th>Estoque</th><th>Preço</th></tr></thead>
            <tbody>
              {produtos.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/produtos/${p.id}`}>{p.nome}</Link></td>
                  <td>{p.linha_produto_nome && <span className="selo">{p.linha_produto_nome}</span>}</td>
                  <td className="texto-suave">{p.tipo === 'simples' ? 'simples' : `kit (${p.modo_kit})`}</td>
                  <td>{p.estoque_atual}</td>
                  <td>R$ {p.preco_venda.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
