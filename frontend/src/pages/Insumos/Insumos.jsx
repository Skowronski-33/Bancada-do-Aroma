import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';
import TextareaAutoAjustavel from '../../components/TextareaAutoAjustavel';
import Icone from '../../components/Icone';

const CATEGORIAS = [
  'materia_prima',
  'embalagem_primaria',
  'embalagem_secundaria',
  'acabamento_decorativo',
  'rotulo',
  'erva_seca',
  'corante',
  'outro',
];

const VAZIO = {
  nome: '',
  categoria: 'materia_prima',
  unidade_estoque: '',
  unidade_uso: '',
  fator_conversao_uso_para_estoque: 1,
  custo_unitario: '',
  estoque_minimo: '',
  estoque_inicial: '',
  observacao: '',
};

export default function Insumos() {
  const { temPermissao } = useAuth();
  const [params] = useSearchParams();
  const [insumos, setInsumos] = useState([]);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState(VAZIO);
  const [erro, setErro] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const somenteEstoqueBaixo = params.get('estoque_baixo') === '1';

  async function carregar() {
    setCarregando(true);
    try {
      const query = somenteEstoqueBaixo ? '?estoque_baixo=true' : '';
      setInsumos(await api.get(`/insumos${query}`));
    } catch (err) {
      setErro(err);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [somenteEstoqueBaixo]);

  async function aoCriar(e) {
    e.preventDefault();
    setErro(null);
    try {
      await api.post('/insumos', {
        ...form,
        custo_unitario: Number(form.custo_unitario) || 0,
        estoque_minimo: Number(form.estoque_minimo) || 0,
        estoque_inicial: Number(form.estoque_inicial) || 0,
        fator_conversao_uso_para_estoque: Number(form.fator_conversao_uso_para_estoque) || 1,
      });
      setForm(VAZIO);
      setMostrarForm(false);
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  return (
    <div>
      <div className="linha" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Insumos {somenteEstoqueBaixo && <span className="selo selo-aviso">estoque baixo</span>}</h2>
        {temPermissao('insumos.escrever') && (
          <button className="botao" onClick={() => setMostrarForm((v) => !v)}>
            {mostrarForm ? 'Cancelar' : '+ Novo insumo'}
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
              <label>Categoria</label>
              <select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>
                {CATEGORIAS.map((c) => (
                  <option key={c} value={c}>
                    {c.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="linha">
            <div className="campo">
              <label>Unidade de estoque (ex.: kg, ml, un)</label>
              <input value={form.unidade_estoque} onChange={(e) => setForm({ ...form, unidade_estoque: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Unidade de uso (ex.: g, ml)</label>
              <input value={form.unidade_uso} onChange={(e) => setForm({ ...form, unidade_uso: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Fator conversão (1 uso = X estoque)</label>
              <input
                type="number"
                step="any"
                value={form.fator_conversao_uso_para_estoque}
                onChange={(e) => setForm({ ...form, fator_conversao_uso_para_estoque: e.target.value })}
              />
            </div>
          </div>
          <div className="linha">
            <div className="campo">
              <label>Custo unitário (por unidade de estoque)</label>
              <input type="number" step="any" value={form.custo_unitario} onChange={(e) => setForm({ ...form, custo_unitario: e.target.value })} />
            </div>
            <div className="campo">
              <label>Estoque mínimo</label>
              <input type="number" step="any" value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} />
            </div>
            <div className="campo">
              <label>Estoque inicial</label>
              <input type="number" step="any" value={form.estoque_inicial} onChange={(e) => setForm({ ...form, estoque_inicial: e.target.value })} />
            </div>
          </div>
          <div className="campo">
            <label>Observação (características sensoriais/visuais)</label>
            <TextareaAutoAjustavel value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
          </div>
          <button className="botao" type="submit">Salvar</button>
        </form>
      )}

      {carregando ? (
        <p className="texto-suave">Carregando...</p>
      ) : insumos.length === 0 ? (
        <div className="lista-vazia">
          <div className="lista-vazia-icone"><Icone nome="vazio" tamanho={32} /></div>
          <p>Nenhum insumo cadastrado ainda.</p>
        </div>
      ) : (
        <div className="cartao tabela-scroll">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Categoria</th>
                <th>Estoque</th>
                <th>Custo unit.</th>
              </tr>
            </thead>
            <tbody>
              {insumos.map((i) => (
                <tr key={i.id}>
                  <td>
                    <Link to={`/insumos/${i.id}`}>{i.nome}</Link>
                  </td>
                  <td className="texto-suave">{i.categoria.replaceAll('_', ' ')}</td>
                  <td>
                    {i.estoque_atual} {i.unidade_estoque}
                    {i.estoque_atual < i.estoque_minimo && <span className="selo selo-erro" style={{ marginLeft: 6 }}>baixo</span>}
                  </td>
                  <td>R$ {i.custo_unitario.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
