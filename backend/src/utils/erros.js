class AppError extends Error {
  constructor(mensagem, statusCode = 400) {
    super(mensagem);
    this.statusCode = statusCode;
  }
}

class ErroEstoqueInsuficiente extends AppError {
  constructor(detalhes) {
    super('Estoque insuficiente para concluir a operacao.', 409);
    this.detalhes = detalhes;
  }
}

class ErroPermissaoNegada extends AppError {
  constructor(chave) {
    super(`Seu perfil nao tem permissao para: ${chave}`, 403);
  }
}

class ErroNaoAutenticado extends AppError {
  constructor(mensagem = 'Nao autenticado.') {
    super(mensagem, 401);
  }
}

module.exports = { AppError, ErroEstoqueInsuficiente, ErroPermissaoNegada, ErroNaoAutenticado };
