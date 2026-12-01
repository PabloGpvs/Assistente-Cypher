// Limite simples de requisições por usuário (ou IP), em memória.
function rateLimit({ max = 20, windowMs = 60000, key: chave, message = "Muitas perguntas em pouco tempo. Aguarde um minuto." } = {}) {
    const hits = new Map();

    return (req, res, next) => {
        const key = chave ? chave(req) : req.user?.id ? `u${req.user.id}` : req.ip;
        const now = Date.now();
        const list = (hits.get(key) || []).filter(t => now - t < windowMs);

        if (list.length >= max) {
            res.set("Retry-After", String(Math.ceil(windowMs / 1000)));
            return res.status(429).json({ error: message });
        }

        list.push(now);
        hits.set(key, list);
        next();
    };
}

module.exports = rateLimit;
