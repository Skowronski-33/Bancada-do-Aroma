import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../api/client';
import MensagemErro from '../../components/MensagemErro';

export default function ReceitaDetalhe() {
  const { id } = useParams();
  const [receita, setReceita] = useState(null);
  const [erro, setErro] = useState(null);
  const [quantidade, setQuantidade] = useState('');
  const [escala, setEscala] = useState(null);
  const [ficha, setFicha] = useState(null);

  async function carregar() {
    try {
      setReceita(await api.get(`/receitas/${id}`));
    } catch (err) {
      setErro(err);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function simularEscala(e) {
    e.preventDefault();
    setErro(null);
    setFicha(null);
    try {
      setEscala(await api.post(`/receitas/${id}/escala`, { quantidade_desejada: Number(quantidade) }));
    } catch (err) {
      setErro(err);
      setEscala(null);
    }
  }

  async function gerarFicha() {
    setErro(null);
    try {
      const q = Number(quantidade) || receita.rendimento_base_quantidade;
      setFicha(await api.get(`/receitas/${id}/ficha-bancada?quantidade_desejada=${q}`));
    } catch (err) {
      setErro(err);
    }
  }

  if (!receita) return <MensagemErro erro={erro} />;

  return (
    <div>
      <Link to="/receitas" className="texto-suave">‹ Receitas</Link>
      <h2>{receita.nome} <span className="selo">v{receita.versao}</span></h2>
      <MensagemErro erro={erro} />

      <div className="cartao">
        <p className="texto-suave">
          Tipo: {receita.tipo.replaceAll('_', ' ')} · Processo: {receita.tipo_processo.replaceAll('_', ' ')} ·
          Tempo mínimo de liberação: {receita.tempo_minimo_liberacao_horas}h
        </p>
        <p><strong>Rendimento base:</strong> {receita.rendimento_base_quantidade} {receita.rendimento_base_unidade} → {receita.unidades_produzidas_rendimento_base} unidades</p>
        {receita.instrucoes_processo && <p>{receita.instrucoes_processo}</p>}

        <h3>Componentes</h3>
        <ul>
          {receita.componentes.map((c) => (
            <li key={c.id}>
              {c.quantidade} {c.unidade} de {c.insumo_nome || c.blend_nome || c.subpreparacao_nome} ({c.tipo_componente})
            </li>
          ))}
        </ul>

        {receita.aditivos.length > 0 && (
          <>
            <h3>Aditivos (faixas, receita paramétrica)</h3>
            <ul>
              {receita.aditivos.map((a) => (
                <li key={a.id}>
                  {a.insumo_nome}: {a.quantidade_minima} a {a.quantidade_maxima} {a.unidade} (padrão {a.quantidade_padrao})
                  {a.condicao && <span className="texto-suave"> — {a.condicao}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="cartao">
        <h3>Simular escala de lote (RF14)</h3>
        <form onSubmit={simularEscala}>
          <div className="linha">
            <div className="campo">
              <label>Tamanho do lote desejado ({receita.rendimento_base_unidade})</label>
              <input type="number" step="any" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} required />
            </div>
          </div>
          <div className="lista-acoes">
            <button className="botao" type="submit">Calcular</button>
            <button className="botao-secundario" type="button" onClick={gerarFicha}>Gerar ficha de bancada</button>
          </div>
        </form>

        {escala && !ficha && (
          <div style={{ marginTop: '0.75rem' }}>
            <p className="texto-suave">Fator de escala: {escala.fator_escala.toFixed(3)} · Unidades estimadas: {escala.unidades_produto_estimadas}</p>
            <table>
              <thead><tr><th>Insumo</th><th>Quantidade</th><th>Estoque</th></tr></thead>
              <tbody>
                {escala.consumos.map((c) => (
                  <tr key={c.insumo_id}>
                    <td>{c.insumo_nome}</td>
                    <td>{c.quantidade.toFixed(3)} {c.unidade}</td>
                    <td>
                      {c.estoque_atual} {!c.estoque_suficiente && <span className="selo selo-erro">insuficiente</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {ficha && (
          <div style={{ marginTop: '0.75rem' }} className="cartao">
            <h3>Ficha de bancada — {ficha.receita_nome}</h3>
            <p className="texto-suave">Lote: {ficha.quantidade_lote} {ficha.unidade_lote}</p>
            <table>
              <thead><tr><th>Ingrediente</th><th>Quantidade</th></tr></thead>
              <tbody>
                {ficha.ingredientes.map((i, idx) => (
                  <tr key={idx}><td>{i.insumo_nome}</td><td>{i.quantidade.toFixed(3)} {i.unidade}</td></tr>
                ))}
              </tbody>
            </table>
            {ficha.faixas_aditivos.length > 0 && (
              <>
                <h4>Aditivos (faixas para este lote)</h4>
                <table>
                  <thead><tr><th>Insumo</th><th>Mín.</th><th>Padrão</th><th>Máx.</th></tr></thead>
                  <tbody>
                    {ficha.faixas_aditivos.map((a, idx) => (
                      <tr key={idx}><td>{a.insumo_nome}</td><td>{a.minima.toFixed(2)}</td><td>{a.padrao.toFixed(2)}</td><td>{a.maxima.toFixed(2)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            {ficha.ordem_preparo && <p><strong>Ordem de preparo:</strong> {ficha.ordem_preparo}</p>}
            {(ficha.temperatura_min || ficha.temperatura_max) && (
              <p><strong>Temperatura:</strong> {ficha.temperatura_min}–{ficha.temperatura_max}°C</p>
            )}
            <p className="texto-suave">Lote: _____ Data: _____ Rendimento real: _____ Observações: _____</p>
          </div>
        )}
      </div>
    </div>
  );
}
