// Erro com status HTTP. Os services lançam este erro e o middleware de erros
// do app.js devolve a resposta adequada.
class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

// Envolve um controller async para que erros caiam no middleware central
const handle = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function parseId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = HttpError;
module.exports.HttpError = HttpError;
module.exports.handle = handle;
module.exports.parseId = parseId;
