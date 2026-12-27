// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error(err);
  }
  const resposta = { erro: err.message || 'Erro interno.' };
  if (err.detalhes) {
    resposta.detalhes = err.detalhes;
  }
  res.status(statusCode).json(resposta);
}

module.exports = errorHandler;
