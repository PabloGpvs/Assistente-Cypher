// Onde fica o banco de dados.
//
// - TURSO_DATABASE_URL (libsql://...): banco SQLite na nuvem (Turso), usado no servidor
//   publicado na internet. Precisa também de TURSO_AUTH_TOKEN.
// - DATABASE_URL (file:./cypher.db): arquivo SQLite local, em prisma/.
// - Nenhum dos dois: MODO DEMONSTRAÇÃO (dados em memória).

const path = require("path");

const RAIZ = path.join(__dirname, "../..");
const limpar = valor => String(valor || "").trim().replace(/^"|"$/g, "");

function banco() {
    const turso = limpar(process.env.TURSO_DATABASE_URL);
    if (turso) {
        return { remoto: true, url: turso, authToken: limpar(process.env.TURSO_AUTH_TOKEN) || undefined, arquivo: null };
    }
    const local = limpar(process.env.DATABASE_URL);
    if (!local) return null;
    if (!local.startsWith("file:")) {
        throw new Error("DATABASE_URL precisa começar com file: (banco local). Para o Turso, use TURSO_DATABASE_URL.");
    }
    // Caminho relativo à pasta prisma/, como o Prisma faz
    const arquivo = path.resolve(RAIZ, "prisma", local.replace(/^file:/, ""));
    // URL do libSQL: barras normais (Windows) e caracteres especiais codificados
    const caminho = arquivo.split(path.sep).join("/").replace(/[%?#]/g, c => encodeURIComponent(c));
    return { remoto: false, url: `file:${caminho}`, authToken: undefined, arquivo };
}

module.exports = { banco, usaBanco: () => Boolean(banco()) };
