import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import MensagemErro from '../../components/MensagemErro';

export default function Custos() {
  const [config, setConfig] = useState(null);
  const [produtos, setProdutos] = useState([]);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  const [simForm, setSimForm] = useState({
    produto_id: '', quantidade_desejada: '', tipo_simulacao: 'markup', markup: '1', margem: '0.5',
    horas_trabalhadas: '', incluir_indiretos: true,
  });
  const [resultado, setResultado] = useState(null);

  async function carregar() {
    try {
      const [c, p] = await Promise.all([api.get('/custos/configuracao'), api.get('/produtos?tipo=simples')]);
      setConfig(c);
      setProdutos(p);
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function salvarConfig(e) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);
    try {
      await api.put('/custos/configuracao', config);
      setSucesso('Configuração de custos salva.');
    } catch (err) {
      setErro(err);
    }
  }

  async function simular(e) {
    e.preventDefault();
    setErro(null);
    setResultado(null);
    try {
      const payload = {
        produto_id: Number(simForm.produto_id),
        quantidade_desejada: Number(simForm.quantidade_desejada) || undefined,
        tipo_simulacao: simForm.tipo_simulacao,
        incluir_indiretos: simForm.incluir_indiretos,
        horas_trabalhadas: simForm.horas_trabalhadas ? Number(simForm.horas_trabalhadas) : undefined,
      };
      if (simForm.tipo_simulacao === 'markup') payload.markup = Number(simForm.markup);
      else payload.margem = Number(simForm.margem);
      setResultado(await api.post('/custos/simular', payload));
    } catch (err) {
      setErro(err);
    }
  }

  async function aplicarPreco(confirmar) {
    setErro(null);
    setSucesso(null);
    try {
      await api.post(`/custos/simulacoes/${resultado.simulacao_id}/aplicar`, { confirmar });
      setSucesso('Preço aplicado ao produto.');
    } catch (err) {
      setErro(err);
    }
  }

  if (!config) return <MensagemErro erro={erro} />;

  return (
    <div>
      <h2>Custos e formação de preço</h2>
      <MensagemErro erro={erro} />
      {sucesso && <div className="mensagem-sucesso">{sucesso}</div>}

      <div className="cartao">
        <h3>Configuração (RF32)</h3>
        <form onSubmit={salvarConfig}>
          <div className="linha">
            <div className="campo">
              <label>Mão de obra</label>
              <select value={config.mao_de_obra_tipo} onChange={(e) => setConfig({ ...config, mao_de_obra_tipo: e.target.value })}>
                <option value="por_lote">Valor fixo por lote</option>
                <option value="por_hora">Por hora trabalhada</option>
              </select>
            </div>
            <div className="campo">
              <label>Valor (R$)</label>
              <input type="number" step="any" value={config.mao_de_obra_valor} onChange={(e) => setConfig({ ...config, mao_de_obra_valor: Number(e.target.value) })} />
            </div>
          </div>
          <div className="linha">
            <div className="campo">
              <label>Custo fixo mensal (R$)</label>
              <input type="number" step="any" value={config.custo_fixo_mensal} onChange={(e) => setConfig({ ...config, custo_fixo_mensal: Number(e.target.value) })} />
            </div>
            <div className="campo">
              <label>Produção mensal estimada (unidades)</label>
              <input type="number" step="any" value={config.producao_mensal_estimada} onChange={(e) => setConfig({ ...config, producao_mensal_estimada: Number(e.target.value) })} />
            </div>
          </div>
          <div className="linha">
            <div className="campo">
              <label>Impostos (%)</label>
              <input type="number" step="any" value={config.impostos_percentual} onChange={(e) => setConfig({ ...config, impostos_percentual: Number(e.target.value) })} />
            </div>
            <div className="campo">
              <label>Taxas de cartão/marketplace (%)</label>
              <input type="number" step="any" value={config.taxas_percentual} onChange={(e) => setConfig({ ...config, taxas_percentual: Number(e.target.value) })} />
            </div>
          </div>
          <button className="botao" type="submit">Salvar configuração</button>
        </form>
      </div>

      <div className="cartao">
        <h3>Simular preço (RF17/RF33)</h3>
        <form onSubmit={simular}>
          <div className="linha">
            <div className="campo">
              <label>Produto (com receita vinculada)</label>
              <select value={simForm.produto_id} onChange={(e) => setSimForm({ ...simForm, produto_id: e.target.value })} required>
                <option value="">Selecione...</option>
                {produtos.filter((p) => p.receita_id).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Tamanho do lote (vazio = rendimento base)</label>
              <input type="number" step="any" value={simForm.quantidade_desejada} onChange={(e) => setSimForm({ ...simForm, quantidade_desejada: e.target.value })} />
            </div>
          </div>
          <div className="linha">
            <div className="campo">
              <label>Estratégia</label>
              <select value={simForm.tipo_simulacao} onChange={(e) => setSimForm({ ...simForm, tipo_simulacao: e.target.value })}>
                <option value="markup">Markup</option>
                <option value="margem">Margem desejada</option>
                <option value="margem_com_taxas">Margem com impostos/taxas</option>
              </select>
            </div>
            {simForm.tipo_simulacao === 'markup' ? (
              <div className="campo">
                <label>Markup (ex.: 1 = 100%)</label>
                <input type="number" step="any" value={simForm.markup} onChange={(e) => setSimForm({ ...simForm, markup: e.target.value })} />
              </div>
            ) : (
              <div className="campo">
                <label>Margem desejada (ex.: 0.5 = 50%)</label>
                <input type="number" step="any" value={simForm.margem} onChange={(e) => setSimForm({ ...simForm, margem: e.target.value })} />
              </div>
            )}
            <div className="campo">
              <label>Custos indiretos</label>
              <label className="rotulo-checkbox">
                <input type="checkbox" checked={simForm.incluir_indiretos} onChange={(e) => setSimForm({ ...simForm, incluir_indiretos: e.target.checked })} />
                Incluir custos indiretos
              </label>
              {config.mao_de_obra_tipo === 'por_hora' && (
                <input type="number" placeholder="horas trabalhadas" value={simForm.horas_trabalhadas} onChange={(e) => setSimForm({ ...simForm, horas_trabalhadas: e.target.value })} />
              )}
            </div>
          </div>
          <button className="botao" type="submit">Simular</button>
        </form>

        {resultado && (
          <div className="cartao" style={{ marginTop: '0.75rem' }}>
            <p><strong>Custo unitário total:</strong> R$ {resultado.custo_unitario_total.toFixed(2)}</p>
            <p><strong>Preço sugerido:</strong> R$ {resultado.preco_resultante.toFixed(2)}</p>
            <p><strong>Lucro por unidade:</strong> R$ {resultado.lucro_por_unidade.toFixed(2)} · <strong>Margem de contribuição:</strong> {resultado.margem_contribuicao_percentual?.toFixed(1)}%</p>
            {resultado.ponto_equilibrio_unidades_mes && (
              <p className="texto-suave">Ponto de equilíbrio: {resultado.ponto_equilibrio_unidades_mes.toFixed(1)} un/mês · Faturamento mínimo: R$ {resultado.faturamento_minimo_estimado.toFixed(2)}</p>
            )}
            {resultado.preco_abaixo_do_custo && <p className="selo selo-erro">Preço abaixo do custo!</p>}
            {resultado.alertas_custo_desatualizado.length > 0 && (
              <p className="selo selo-aviso">Custo desatualizado: {resultado.alertas_custo_desatualizado.map((a) => a.insumo_nome).join(', ')}</p>
            )}
            <div className="lista-acoes">
              <button className="botao" onClick={() => aplicarPreco(false)}>Aplicar preço ao produto</button>
              {resultado.preco_abaixo_do_custo && (
                <button className="botao botao-perigo" onClick={() => aplicarPreco(true)}>Aplicar mesmo assim</button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
