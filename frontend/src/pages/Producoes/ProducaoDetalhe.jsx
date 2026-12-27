import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, novaChaveIdempotencia } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import MensagemErro from '../../components/MensagemErro';

export default function ProducaoDetalhe() {
  const { id } = useParams();
  const { temPermissao } = useAuth();
  const [producao, setProducao] = useState(null);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  const [rendimentoReal, setRendimentoReal] = useState('');
  const [diferencaTipo, setDiferencaTipo] = useState('');

  async function carregar() {
    try {
      setProducao(await api.get(`/producoes/${id}`));
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function liberar(e) {
    e.preventDefault();
    setErro(null);
    setSucesso(null);
    try {
      await api.post(
        `/producoes/${id}/liberar`,
        { rendimento_real_unidades: Number(rendimentoReal), diferenca_tipo: diferencaTipo || undefined },
        { idempotencyKey: novaChaveIdempotencia() }
      );
      setSucesso('Produção liberada e estoque do produto creditado.');
      carregar();
    } catch (err) {
      setErro(err);
    }
  }

  if (!producao) return <MensagemErro erro={erro} />;

  const precisaDiferenca = rendimentoReal !== '' && Number(rendimentoReal) < producao.rendimento_teorico_unidades;
  const podeLiberarAgora = new Date(producao.data_prevista_liberacao.replace(' ', 'T') + 'Z') <= new Date();

  return (
    <div>
      <Link to="/producoes" className="texto-suave">‹ Produção</Link>
      <h2>{producao.receita_nome} <span className="selo">{producao.status.replaceAll('_', ' ')}</span></h2>
      <MensagemErro erro={erro} />
      {sucesso && <div className="mensagem-sucesso">{sucesso}</div>}

      <div className="cartao">
        <p><strong>Produto:</strong> {producao.produto_nome}</p>
        <p><strong>Lote:</strong> {producao.quantidade_desejada} {producao.unidade_desejada} (fator de escala {producao.fator_escala.toFixed(3)})</p>
        <p><strong>Rendimento teórico:</strong> {producao.rendimento_teorico_unidades} unidades</p>
        <p className="texto-suave">Início: {producao.data_inicio} · Liberação prevista: {producao.data_prevista_liberacao}</p>
        {producao.status === 'liberado' && (
          <>
            <p><strong>Rendimento real:</strong> {producao.rendimento_real_unidades} unidades</p>
            {producao.diferenca_tipo && (
              <p>
                <span className="selo selo-aviso">{producao.diferenca_tipo.replaceAll('_', ' ')}</span>{' '}
                {producao.diferenca_quantidade?.toFixed(2)} {producao.rendimento_teorico_unidade}
              </p>
            )}
          </>
        )}
      </div>

      <div className="cartao">
        <h3>Insumos consumidos (snapshot)</h3>
        <table>
          <thead><tr><th>Insumo</th><th>Quantidade</th><th>Custo</th></tr></thead>
          <tbody>
            {producao.insumos_consumidos.map((i) => (
              <tr key={i.id}>
                <td>{i.insumo_nome}</td>
                <td>{i.quantidade_consumida.toFixed(3)} {i.unidade}</td>
                <td>R$ {i.custo_total.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {producao.status !== 'liberado' && temPermissao('producao.liberar') && (
        <div className="cartao">
          <h3>Liberar produção</h3>
          {!podeLiberarAgora && (
            <p className="mensagem-erro">Só é possível liberar a partir de {producao.data_prevista_liberacao} (tempo mínimo de descanso/secagem/maceração).</p>
          )}
          <form onSubmit={liberar}>
            <div className="linha">
              <div className="campo">
                <label>Rendimento real (unidades efetivamente envasadas)</label>
                <input type="number" value={rendimentoReal} onChange={(e) => setRendimentoReal(e.target.value)} required />
              </div>
              {precisaDiferenca && (
                <div className="campo">
                  <label>O rendimento ficou menor que o teórico. O que aconteceu?</label>
                  <select value={diferencaTipo} onChange={(e) => setDiferencaTipo(e.target.value)} required>
                    <option value="">Selecione...</option>
                    <option value="sobra_granel">Sobra a granel (vira estoque intermediário)</option>
                    <option value="perda">Perda</option>
                  </select>
                </div>
              )}
            </div>
            <button className="botao" type="submit" disabled={!podeLiberarAgora}>Liberar produção</button>
          </form>
        </div>
      )}
    </div>
  );
}
