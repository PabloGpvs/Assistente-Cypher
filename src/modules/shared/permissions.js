// Papéis do Cypher:
//   ADMIN    - dono da plataforma: tudo, inclusive usuários
//   GERENTE  - cadastra e atualiza catálogo, preços, argumentos e mercado
//   VENDEDOR - consulta, compara, usa o assistente e a calculadora

const ROLES = ["ADMIN", "GERENTE", "VENDEDOR"];

const canEditCatalog = role => role === "ADMIN" || role === "GERENTE";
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

module.exports = { ROLES, canEditCatalog, canManageUsers, requireRole };
