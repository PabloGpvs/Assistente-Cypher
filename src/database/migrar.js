// Aplica as migrations de prisma/migrations num banco libSQL (Turso ou arquivo),
// sem precisar do Prisma CLI. Registra o que já foi aplicado na mesma tabela que o
// Prisma usa (_prisma_migrations), então um banco copiado do PC continua em dia.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PASTA = path.join(__dirname, "../../prisma/migrations");

const TABELA = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id"                    TEXT PRIMARY KEY NOT NULL,
    "checksum"              TEXT NOT NULL,
    "finished_at"           DATETIME,
    "migration_name"        TEXT NOT NULL,
    "logs"                  TEXT,
    "rolled_back_at"        DATETIME,
    "started_at"            DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count"   INTEGER UNSIGNED NOT NULL DEFAULT 0
)`;

function migrationsDoProjeto() {
    return fs.readdirSync(PASTA, { withFileTypes: true })
        .filter(d => d.isDirectory() && fs.existsSync(path.join(PASTA, d.name, "migration.sql")))
        .map(d => d.name)
        .sort();
}

async function pendentes(client) {
    await client.execute(TABELA);
    const r = await client.execute(`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`);
    const feitas = new Set(r.rows.map(l => l.migration_name));
    return migrationsDoProjeto().filter(nome => !feitas.has(nome));
}

// Retorna a lista de migrations aplicadas agora
async function migrar(client, { log = console.log } = {}) {
    const lista = await pendentes(client);
    for (const nome of lista) {
        const sql = fs.readFileSync(path.join(PASTA, nome, "migration.sql"), "utf8");
        const checksum = crypto.createHash("sha256").update(sql).digest("hex");
        // Tudo ou nada: se um comando falhar, a migration inteira é desfeita
        const transacao = !/PRAGMA\s+foreign_keys/i.test(sql);
        try {
            await client.executeMultiple(transacao ? `BEGIN;\n${sql}\n;COMMIT;` : sql);
        } catch (erro) {
            if (transacao) await client.execute("ROLLBACK").catch(() => {});
            throw new Error(`Migration ${nome}: ${erro.message}`);
        }
        await client.execute({
            sql: `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, applied_steps_count) VALUES (?, ?, current_timestamp, ?, 1)`,
            args: [crypto.randomUUID(), checksum, nome]
        });
        log(`  estrutura aplicada: ${nome}`);
    }
    return lista;
}

module.exports = { migrar, pendentes };
