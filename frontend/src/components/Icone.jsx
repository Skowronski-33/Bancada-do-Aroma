const CAMINHOS = {
  inicio: 'M3 10.5 12 3l9 7.5M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5',
  insumos: 'M9 2h6M10 2v6.5L4.7 18.8A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.3-2.2L14 8.5V2M7.5 14h9',
  receitas: 'M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v4h4M9 12h6M9 16h6',
  produtos: 'M10 2h4v3.3l1.6 2.6v12.6a1.5 1.5 0 0 1-1.5 1.5h-4.2A1.5 1.5 0 0 1 8.4 20.5V7.9L10 5.3V2zM8.5 11h7',
  producao: 'M6 8h12l-1.1 11.2a2 2 0 0 1-2 1.8H9.1a2 2 0 0 1-2-1.8L6 8zM4.5 8h15M9 8V5.5a3 3 0 0 1 6 0V8',
  vendas: 'M3 4h2l2.4 12.5a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L20 8H6M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  custos: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9.3 9.6h3.9a1.6 1.6 0 1 1 0 3.2h-2.4a1.6 1.6 0 1 0 0 3.2h4',
  usuarias: 'M9 8.3a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.2 2.7-5.3 6-5.3s6 2.1 6 5.3M17 9.8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM15.2 14.8c2.6.4 4.8 2.2 4.8 5.2',
  vazio: 'M4 20c8.5 0 14.5-6.2 16-16-10.3 2-16.5 8-16 16zM6.3 17.7c3-3 6.3-6.3 10-10',
  alerta: 'M12 3 2 20h20L12 3zM12 10v4M12 16.8v.1',
  relogio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.2 2',
  seta: 'M9 5l7 7-7 7',
  sino: 'M12 3a1 1 0 0 0-1 1v.6A6 6 0 0 0 6 10.5v4.3l-1.4 2a1 1 0 0 0 .8 1.6h13.2a1 1 0 0 0 .8-1.6l-1.4-2v-4.3A6 6 0 0 0 13 4.6V4a1 1 0 0 0-1-1zM9.5 19a2.5 2.5 0 0 0 5 0',
  menu: 'M4 7h16M4 12h16M4 17h16',
  fechar: 'M6 6l12 12M18 6 6 18',
};

export default function Icone({ nome, tamanho = 20 }) {
  const caminho = CAMINHOS[nome];
  if (!caminho) return null;
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={caminho} />
    </svg>
  );
}
