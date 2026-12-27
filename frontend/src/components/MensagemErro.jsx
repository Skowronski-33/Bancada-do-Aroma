export default function MensagemErro({ erro }) {
  if (!erro) return null;
  const texto = typeof erro === 'string' ? erro : erro.message;
  const detalhes = typeof erro === 'object' ? erro.detalhes : null;
  return (
    <div className="mensagem-erro">
      {texto}
      {detalhes ? `\n${JSON.stringify(detalhes, null, 2)}` : ''}
    </div>
  );
}
