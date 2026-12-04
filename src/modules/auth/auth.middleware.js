const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("./auth.service");
const repo = require("../../database/repository");
const { lojaDoUsuario, comLoja } = require("../shared/lojas");

// Rotas liberadas enquanto a troca de senha obrigatória não é feita
const LIVRES_NA_TROCA = ["/api/auth/me", "/api/auth/password"];

// Valida o token JWT e coloca o usuário em req.user ({ id, email, role, name, store }).
// Abre o contexto da loja da requisição (req.loja): a do usuário, ou a escolhida pelo ADMIN
// no cabeçalho X-Loja.
// O perfil, o status e a versão do token são lidos do cadastro a cada requisição,
// então desativar a conta ou redefinir a senha vale na hora.
async function authMiddleware(req, res, next) {
    const [type, token] = (req.headers.authorization || "").split(" ");

    if (type !== "Bearer" || !token) {
        return res.status(401).json({ error: "Faça login para continuar." });
    }

    let payload;
    try {
        payload = jwt.verify(token, JWT_SECRET);
    } catch (error) {
        return res.status(401).json({ error: "Sessão expirada. Entre novamente." });
    }

    try {
        const user = await repo.findUserById(payload.id);
        if (!user) return res.status(401).json({ error: "Usuário não encontrado." });
        if (user.active === false) return res.status(401).json({ error: "Conta desativada." });
        if ((payload.tv || 0) !== (user.tokenVersion || 0)) {
            return res.status(401).json({ error: "Sua senha foi alterada. Entre novamente." });
        }
        if (user.mustChangePassword && !LIVRES_NA_TROCA.includes(req.path)) {
            return res.status(403).json({ error: "Troque sua senha para continuar.", code: "TROCA_SENHA" });
        }

        req.user = { id: user.id, email: user.email, role: user.role, name: user.name, store: user.store || null };
        req.loja = lojaDoUsuario(req.user, req.get("X-Loja"));
        comLoja(req.loja, () => next());
    } catch (error) {
        next(error);
    }
}

module.exports = authMiddleware;
