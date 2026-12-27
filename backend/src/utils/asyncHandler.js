// Envolve um handler de rota para encaminhar excecoes (sincronas ou de Promise) ao errorHandler.
function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
