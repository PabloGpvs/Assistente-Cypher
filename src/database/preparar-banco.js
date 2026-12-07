// Prepara o banco ao iniciar o servidor (chamado pelo preparar.js). Vale para o arquivo
// local (prisma/cypher.db) e para o Turso na nuvem.
//
// 1. Atualizações de estrutura pendentes (prisma/migrations): no arquivo local, faz cópia de
//    segurança em prisma/backups/ antes. Os dados ficam como estão.
// 2. Banco vazio: carrega a base inicial (catálogo).
// 3. prisma/seed-data.js mudou: recarrega o catálogo (fichas, preços, argumentos), sem mexer
//    em contas, clientes, agenda, simulações e histórico.
//
// A marca do catálogo carregado fica no próprio banco (tabela _cypher_meta), porque no
// servidor da nuvem os arquivos somem a cada reinício.

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { createClient } = require("@libsql/client");
const { banco } = require("./config");
const { migrar, pendentes } = require("./migrar");

const RAIZ = path.join(__dirname, "../..");

function rodar(script, args = []) {
    const r = spawnSync(process.execPath, [path.join(RAIZ, script), ...args], { cwd: RAIZ, env: process.env, stdio: "inherit" });
    return r.status === 0;
}

function copiaDeSeguranca(arquivo) {
    if (!arquivo || !fs.existsSync(arquivo)) return null;
    const pasta = path.join(RAIZ, "prisma/backups");
    fs.mkdirSync(pasta, { recursive: true });
    const destino = path.join(pasta, `cypher-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.db`);
    fs.copyFileSync(arquivo, destino);
    return path.relative(RAIZ, destino);
}

async function main() {
    const destino = banco();
    const onde = destino.remoto ? "o banco na nuvem (Turso)" : "o banco";
    const arquivoNovo = !destino.remoto && !fs.existsSync(destino.arquivo);
    const client = createClient({ url: destino.url, authToken: destino.authToken });

    // 1. Estrutura
    const faltam = await pendentes(client);
    if (faltam.length) {
        const vazio = arquivoNovo || faltam.length === fs.readdirSync(path.join(RAIZ, "prisma/migrations")).filter(n => !n.endsWith(".toml")).length;
        const copia = destino.remoto || vazio ? null : copiaDeSeguranca(destino.arquivo);
        console.log(vazio ? `Criando ${onde}...` : `Atualizando a estrutura d${onde}${copia ? ` (cópia de segurança em ${copia})` : ""}...`);
        await migrar(client, { log: () => {} });
        // Condições especiais de exemplo: entram uma vez, junto com a tabela
        const condicoes = require("../modules/condicoes/condicoes-iniciais");
        if (faltam.includes(condicoes.MIGRATION)) await condicoes.inserirNoBanco(client);
        console.log(vazio ? "Banco criado." : "Banco atualizado. Seus dados foram mantidos.");
    }

    // 2 e 3. Catálogo
    await client.execute(`CREATE TABLE IF NOT EXISTS "_cypher_meta" ("chave" TEXT PRIMARY KEY NOT NULL, "valor" TEXT)`);
    const seed = fs.readFileSync(path.join(RAIZ, "prisma/seed-data.js"), "utf8").replace(/\r\n/g, "\n");
    const hash = crypto.createHash("sha256").update(seed).digest("hex");
    let marca = (await client.execute(`SELECT valor FROM "_cypher_meta" WHERE chave = 'seed-hash'`)).rows[0]?.valor || "";
    // Bancos locais antigos guardavam a marca no arquivo prisma/.seed-hash
    const arquivoMarca = path.join(RAIZ, "prisma/.seed-hash");
    if (!marca && !destino.remoto && fs.existsSync(arquivoMarca)) {
        marca = fs.readFileSync(arquivoMarca, "utf8").trim();
        if (marca === hash) await client.execute({ sql: `INSERT INTO "_cypher_meta" (chave, valor) VALUES ('seed-hash', ?)`, args: [hash] });
    }

    const marcas = Number((await client.execute(`SELECT COUNT(*) AS n FROM "Brand"`)).rows[0].n);
    client.close(); // fecha antes de rodar os scripts (no Windows o arquivo fica livre)

    if (!marcas) {
        console.log("Carregando a base inicial...");
        if (!rodar("prisma/seed.js")) throw new Error("não consegui carregar a base inicial.");
    } else if (marca !== hash) {
        console.log("Fichas técnicas mudaram: atualizando o catálogo...");
        if (!rodar("scripts/atualizar-fichas.js", ["--automatico"])) {
            console.error("Não consegui atualizar o catálogo. O sistema segue com o catálogo anterior.");
            return;
        }
    } else {
        return;
    }
    const c2 = createClient({ url: destino.url, authToken: destino.authToken });
    await c2.execute({ // marca do catálogo carregado
        sql: `INSERT INTO "_cypher_meta" (chave, valor) VALUES ('seed-hash', ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`,
        args: [hash]
    });
    c2.close();
}

main().catch(erro => {
    console.error(`\nNão consegui preparar o banco: ${erro.message}`);
    if (banco()?.remoto) console.error("Confira TURSO_DATABASE_URL e TURSO_AUTH_TOKEN nas variáveis de ambiente.\n");
    process.exit(1);
});
