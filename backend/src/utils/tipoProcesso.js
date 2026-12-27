// RF27: tempo minimo de liberacao padrao por tipo de processo, em horas.
// A receita pode sobrescrever explicitamente (ex.: secagem varia de 12 a 24h).
const TEMPO_MINIMO_PADRAO_HORAS = {
  maceracao_curta: 24, // maceracao curta: 24h
  maceracao_longa: 72, // 3 ciclos de 18h escuro + 6h luz = 72h
  secagem: 24, // secagem: 12 a 24h (usamos o teto como padrao, ajustavel)
  sem_espera: 0,
};

function tempoMinimoLiberacaoHoras(tipoProcesso, valorInformado) {
  if (valorInformado !== undefined && valorInformado !== null) return Number(valorInformado);
  return TEMPO_MINIMO_PADRAO_HORAS[tipoProcesso] ?? 0;
}

module.exports = { TEMPO_MINIMO_PADRAO_HORAS, tempoMinimoLiberacaoHoras };
