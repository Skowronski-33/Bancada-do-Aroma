import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';
import TextareaAutoAjustavel from '../../components/TextareaAutoAjustavel';
import Icone from '../../components/Icone';

const TIPOS = [
  { valor: 'volumetrica', label: 'Volumétrica (com blends/subpreparações)' },
  { valor: 'parametrica_base', label: 'Paramétrica por base' },
  { valor: 'mistura_seca_fracionada', label: 'Mistura seca fracionada' },
  { valor: 'liquida_espumante', label: 'Líquida espumante' },
];

const TIPOS_PROCESSO = [
  { valor: 'sem_espera', label: 'Sem espera' },
  { valor: 'maceracao_curta', label: 'Maceração curta (24h)' },
  { valor: 'maceracao_longa', label: 'Maceração longa (3 ciclos 18h+6h)' },
  { valor: 'secagem', label: 'Secagem (12-24h)' },
];

const VAZIO = {
  nome: '', tipo: 'volumetrica', tipo_processo: 'sem_espera',
  rendimento_base_quantidade: '', rendimento_base_unidade: 'g', unidades_produzidas_rendimento_base: '',
  validade_dias: '', instrucoes_processo: '',
};

export default function Receitas() {
  const { temPermissao } = useAuth();
  const [receitas, setReceitas] = useState([]);
  const [insumos, setInsumos] = useState([]);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState(VAZIO);
  const [componentes, setComponentes] = useState([{ tipo_componente: 'insumo', insumo_id: '', quantidade: '', unidade: '' }]);
  const [erro, setErro] = useState(null);

  async function carregar() {
    try {
      const [r, i] = await Promise.all([api.get('/receitas'), api.get('/insumos')]);
      setReceitas(r);
      setInsumos(i);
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
    if (campo === 'insumo_id') {
      const insumo = insumos.find((i) => i.id === Number(valor));
      if (insumo) copia[idx].unidade = insumo.unidade_uso;
    }
    setComponentes(copia);
  }

  async function aoCriar(e) {
    e.preventDefault();
    setErro(null);
    try {
      await api.post('/receitas', {
        ...form,
        rendimento_base_quantidade: Number(form.rendimento_base_quantidade),
        unidades_produzidas_rendimento_base: Number(form.unidades_produzidas_rendimento_base),
        validade_dias: form.validade_dias ? Number(form.validade_dias) : null,
        componentes: componentes.map((c) => ({ ...c, insumo_id: Number(c.insumo_id), quantidade: Number(c.quantidade) })),
      });
      setForm(VAZIO);
      setComponentes([{ tipo_componente: 'insumo', insumo_id: '', quantidade: '', unidade: '' }]);
      setMostrarForm(false);
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  return (
    <div>
      <div className="linha" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Receitas</h2>
        {temPermissao('receitas.escrever') && (
          <button className="botao" onClick={() => setMostrarForm((v) => !v)}>
            {mostrarForm ? 'Cancelar' : '+ Nova receita'}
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
                {TIPOS.map((t) => <option key={t.valor} value={t.valor}>{t.label}</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Tipo de processo</label>
              <select value={form.tipo_processo} onChange={(e) => setForm({ ...form, tipo_processo: e.target.value })}>
                {TIPOS_PROCESSO.map((t) => <option key={t.valor} value={t.valor}>{t.label}</option>)}
              </select>
            </div>
          </div>
          <div className="linha">
            <div className="campo">
              <label>Rendimento base (quantidade)</label>
              <input type="number" step="any" value={form.rendimento_base_quantidade} onChange={(e) => setForm({ ...form, rendimento_base_quantidade: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Unidade do rendimento</label>
              <input value={form.rendimento_base_unidade} onChange={(e) => setForm({ ...form, rendimento_base_unidade: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Unidades produzidas nesse rendimento</label>
              <input type="number" value={form.unidades_produzidas_rendimento_base} onChange={(e) => setForm({ ...form, unidades_produzidas_rendimento_base: e.target.value })} required />
            </div>
            <div className="campo">
              <label>Validade (dias)</label>
              <input type="number" value={form.validade_dias} onChange={(e) => setForm({ ...form, validade_dias: e.target.value })} />
            </div>
          </div>
          <div className="campo">
            <label>Instruções de processo</label>
            <TextareaAutoAjustavel value={form.instrucoes_processo} onChange={(e) => setForm({ ...form, instrucoes_processo: e.target.value })} />
          </div>

          <h3>Componentes (insumos)</h3>
          {componentes.map((c, idx) => (
            <div className="linha" key={idx}>
              <div className="campo">
                <label>Insumo</label>
                <select value={c.insumo_id} onChange={(e) => atualizarComponente(idx, 'insumo_id', e.target.value)} required>
                  <option value="">Selecione...</option>
                  {insumos.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
                </select>
              </div>
              <div className="campo">
                <label>Quantidade</label>
                <input type="number" step="any" value={c.quantidade} onChange={(e) => atualizarComponente(idx, 'quantidade', e.target.value)} required />
              </div>
              <div className="campo">
                <label>Unidade</label>
                <input value={c.unidade} onChange={(e) => atualizarComponente(idx, 'unidade', e.target.value)} required />
              </div>
              {componentes.length > 1 && (
                <button type="button" className="botao-secundario" style={{ alignSelf: 'flex-end', marginBottom: '0.75rem' }} onClick={() => setComponentes(componentes.filter((_, i) => i !== idx))}>
                  Remover
                </button>
              )}
            </div>
          ))}
          <button type="button" className="botao-secundario" onClick={() => setComponentes([...componentes, { tipo_componente: 'insumo', insumo_id: '', quantidade: '', unidade: '' }])}>
            + Adicionar insumo
          </button>
          <p className="texto-suave" style={{ marginTop: '0.75rem' }}>
            Para usar blends ou subpreparações como componente, cadastre-os primeiro e edite a receita depois (ou use a API diretamente).
          </p>
          <div style={{ marginTop: '0.75rem' }}>
            <button className="botao" type="submit">Salvar receita</button>
          </div>
        </form>
      )}

      {receitas.length === 0 ? (
        <div className="lista-vazia">
          <div className="lista-vazia-icone"><Icone nome="vazio" tamanho={32} /></div>
          <p>Nenhuma receita ativa ainda.</p>
        </div>
      ) : (
        <div className="cartao tabela-scroll">
          <table>
            <thead><tr><th>Nome</th><th>Tipo</th><th>Rendimento base</th><th>Versão</th></tr></thead>
            <tbody>
              {receitas.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/receitas/${r.id}`}>{r.nome}</Link></td>
                  <td className="texto-suave">{r.tipo.replaceAll('_', ' ')}</td>
                  <td>{r.rendimento_base_quantidade} {r.rendimento_base_unidade}</td>
                  <td>v{r.versao}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
