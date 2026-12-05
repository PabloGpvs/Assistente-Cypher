// Papéis do Cypher:
//   ADMIN    - dono da plataforma: tudo, inclusive usuários
//   DIRETOR  - o mesmo que o gerente, mas nas duas lojas (troca pela aba do menu)
//   GERENTE  - cadastra e atualiza catálogo, preços, argumentos e mercado
//   VENDEDOR - consulta, compara, usa o assistente e a calculadora

const ROLES = ["ADMIN", "DIRETOR", "GERENTE", "VENDEDOR"];

const canEditCatalog = role => role === "ADMIN" || role === "DIRETOR" || role === "GERENTE";
// Quem acessa todas as lojas (e não tem loja fixa na conta)
const todasAsLojas = role => role === "ADMIN" || role === "DIRETOR";
const canManageUsers = role => role === "ADMIN";

// Middleware: exige um dos papéis. Use depois do authMiddleware.
function requireRole(check) {
    return (req, res, next) => {
        if (!req.user || !check(req.user.role)) {
            return res.status(403).json({ error: "Seu perfil não tem permissão para esta ação." });
        }
        next();
    };
}

module.exports = { ROLES, canEditCatalog, canManageUsers, todasAsLojas, requireRole };
