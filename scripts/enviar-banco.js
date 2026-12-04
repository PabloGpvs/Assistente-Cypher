// Copia o banco do PC (prisma/cypher.db) para o Turso (nuvem): contas, clientes, agenda,
// simulações, fotos, histórico e catálogo. O que estiver no Turso é SUBSTITUÍDO.
//
// Uso: npm run enviar-banco
// O script pede a URL e o token do Turso (os mesmos colocados no Render).
// Depois, reinicie o serviço no Render para ele recarregar os dados.

require("dotenv").config();
const readline = require("readline/promises");
const { createClient } = require("@libsql/client");
const { migrar } = require("../src/database/migrar");

const LOTE_LINHAS = 200;
const LOTE_BYTES = 2 * 1024 * 1024;

async function perguntar(texto) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const resposta = (await rl.question(texto)).trim();
    rl.close();
    return resposta;
}

// Tabelas em ordem de dependência (quem é referenciado vem antes)
async function tabelasEmOrdem(client) {
    const r = await client.execute(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT IN ('_prisma_migrations')`);
    const nomes = r.rows.map(l => l.name);
    const depende = new Map();
    for (const nome of nomes) {
        const fks = await client.execute(`PRAGMA foreign_key_list("${nome}")`);
        depende.set(nome, new Set(fks.rows.map(f => f.table).filter(t => t !== nome && nomes.includes(t))));
    }
    const ordem = [];
    const visitar = (nome, caminho = new Set()) => {
        if (ordem.includes(nome) || caminho.has(nome)) return;
        caminho.add(nome);
        for (const d of depende.get(nome)) visitar(d, caminho);
        ordem.push(nome);
    };
    nomes.sort().forEach(n => visitar(n));
    return ordem;
}

const tamanho = valor => (valor instanceof ArrayBuffer ? valor.byteLength : typeof valor === "string" ? valor.length : 8);

async function main() {
    const { banco } = require("../src/database/config");
    const origem = banco();
    if (!origem || origem.remoto) {
        console.error("\nEste script copia o banco do PC: configure DATABASE_URL=\"file:./cypher.db\" no .env.\n");
        process.exit(1);
    }

    console.log("\nCopiar o banco do PC para o Turso (nuvem)");
    console.log("ATENÇÃO: os dados que já estiverem no Turso serão substituídos pelos do PC.\n");
    const url = process.env.ENVIAR_TURSO_URL || await perguntar("URL do Turso (libsql://...): ");
    const authToken = process.env.ENVIAR_TURSO_TOKEN || await perguntar("Token do Turso: ");
    const teste = process.env.ENVIAR_TURSO_URL?.startsWith("file:"); // usado nos testes
    if (!teste && (!/^libsql:\/\//.test(url) || !authToken)) {
        console.error("\nURL ou token inválidos. A URL começa com libsql:// e o token é um texto longo.\n");
        process.exit(1);
    }
    if (!process.env.ENVIAR_TURSO_URL && !/^s(im)?$/i.test(await perguntar("Confirma a substituição dos dados do Turso? (s/n) "))) {
        console.log("Nada foi alterado.");
        return;
    }

    const local = createClient({ url: origem.url });
    const nuvem = createClient({ url, authToken });

    // Os dois bancos com a mesma estrutura
    await migrar(local, { log: () => {} });
    await migrar(nuvem, { log: () => {} });

    const tabelas = await tabelasEmOrdem(local);

    // Apaga do Turso de trás para frente (quem depende sai primeiro)
    await nuvem.execute(`CREATE TABLE IF NOT EXISTS "_cypher_meta" ("chave" TEXT PRIMARY KEY NOT NULL, "valor" TEXT)`);
    for (const tabela of [...tabelas].reverse()) await nuvem.execute(`DELETE FROM "${tabela}"`);

    for (const tabela of tabelas) {
        const r = await local.execute(`SELECT * FROM "${tabela}"`);
        if (!r.rows.length) continue;
        const colunas = r.columns.map(c => `"${c}"`).join(", ");
        const marcadores = r.columns.map(() => "?").join(", ");
        let lote = [];
        let bytes = 0;
        const enviar = async () => {
            if (!lote.length) return;
            await nuvem.batch(lote, "write");
            lote = [];
            bytes = 0;
        };
        for (const linha of r.rows) {
            const args = r.columns.map(c => linha[c] instanceof ArrayBuffer ? new Uint8Array(linha[c]) : linha[c]);
            const peso = r.columns.reduce((t, c) => t + tamanho(linha[c]), 0);
            if (lote.length >= LOTE_LINHAS || (lote.length && bytes + peso > LOTE_BYTES)) await enviar();
            lote.push({ sql: `INSERT INTO "${tabela}" (${colunas}) VALUES (${marcadores})`, args });
            bytes += peso;
        }
        await enviar();
        console.log(`  ${tabela}: ${r.rows.length}`);
    }

    local.close();
    nuvem.close();
    console.log("\nPronto! Os dados do PC estão no Turso.");
    console.log("Agora reinicie o serviço no Render (Manual Deploy > Restart service) para ele recarregar os dados.\n");
}

main().catch(erro => {
    console.error(`\nNão consegui copiar o banco: ${erro.message}\n`);
    process.exit(1);
});
