// Backup do banco do site (Turso), trancado com senha.
//
// Roda sozinho todo dia no GitHub (.github/workflows/backup-banco.yml) e guarda o arquivo por 30 dias
// na aba Actions do repositório. Como o repositório é público, o arquivo sai criptografado
// (AES-256-GCM): sem a senha BACKUP_SENHA ninguém lê os dados dos clientes.
//
// Gerar (o GitHub faz isso; também funciona no PC):
//   node scripts/backup-banco.js gerar <arquivo.cypherbk>
//   usa TURSO_DATABASE_URL e TURSO_AUTH_TOKEN (ou o DATABASE_URL do .env) e BACKUP_SENHA
//
// Abrir um backup baixado do GitHub:
//   npm run abrir-backup -- caminho/do/arquivo.cypherbk
//   pede a senha e cria prisma/restaurado-AAAA-MM-DD.db, um banco SQLite normal.
//   Para devolver esses dados ao site: DATABASE_URL="file:./restaurado-AAAA-MM-DD.db" no .env
//   e depois npm run enviar-banco.

require("dotenv").config();
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const readline = require("readline/promises");

const CABECALHO = Buffer.from("CYPHERBK1");
const LOTE_LINHAS = 200;

function chave(senha, sal) {
    return crypto.scryptSync(senha, sal, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

function trancar(dados, senha) {
    const sal = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const cifra = crypto.createCipheriv("aes-256-gcm", chave(senha, sal), iv);
    const corpo = Buffer.concat([cifra.update(dados), cifra.final()]);
    return Buffer.concat([CABECALHO, sal, iv, cifra.getAuthTag(), corpo]);
}

function destrancar(arquivo, senha) {
    if (!arquivo.subarray(0, CABECALHO.length).equals(CABECALHO)) throw new Error("este arquivo não é um backup do Cypher");
    let p = CABECALHO.length;
    const sal = arquivo.subarray(p, p += 16);
    const iv = arquivo.subarray(p, p += 12);
    const tag = arquivo.subarray(p, p += 16);
    const decifra = crypto.createDecipheriv("aes-256-gcm", chave(senha, sal), iv);
    decifra.setAuthTag(tag);
    try {
        return Buffer.concat([decifra.update(arquivo.subarray(p)), decifra.final()]);
    } catch {
        throw new Error("senha errada (ou arquivo corrompido)");
    }
}

// Copia estrutura e dados de um banco libSQL para um arquivo SQLite novo
async function copiar(origem, arquivoDestino) {
    const { createClient } = require("@libsql/client");
    const destino = createClient({ url: `file:${arquivoDestino.split(path.sep).join("/")}` });
    const esquema = await origem.execute(
        `SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END`);
    const tabelas = esquema.rows.filter(l => l.type === "table").map(l => l.name);
    for (const l of esquema.rows.filter(l => l.type === "table")) await destino.execute(l.sql);

    const contagem = {};
    for (const tabela of tabelas) {
        const r = await origem.execute(`SELECT * FROM "${tabela}"`);
        contagem[tabela] = r.rows.length;
        if (!r.rows.length) continue;
        const colunas = r.columns.map(c => `"${c}"`).join(", ");
        const marcadores = r.columns.map(() => "?").join(", ");
        for (let i = 0; i < r.rows.length; i += LOTE_LINHAS) {
            await destino.batch(r.rows.slice(i, i + LOTE_LINHAS).map(linha => ({
                sql: `INSERT INTO "${tabela}" (${colunas}) VALUES (${marcadores})`,
                args: r.columns.map(c => linha[c] instanceof ArrayBuffer ? new Uint8Array(linha[c]) : linha[c])
            })), "write");
        }
    }
    // Índices por último (mais rápido e não atrapalha a cópia)
    for (const l of esquema.rows.filter(l => l.type !== "table")) await destino.execute(l.sql);
    destino.close();
    return contagem;
}

async function gerar(saida) {
    const senha = process.env.BACKUP_SENHA || "";
    if (senha.length < 12) throw new Error("defina BACKUP_SENHA com pelo menos 12 caracteres");
    const { banco } = require("../src/database/config");
    const conf = banco();
    if (!conf) throw new Error("sem banco configurado: defina TURSO_DATABASE_URL e TURSO_AUTH_TOKEN");

    const { createClient } = require("@libsql/client");
    const origem = createClient({ url: conf.url, authToken: conf.authToken });
    const temp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cypher-bk-")), "banco.db");
    try {
        const contagem = await copiar(origem, temp);
        const dados = fs.readFileSync(temp);
        fs.mkdirSync(path.dirname(path.resolve(saida)), { recursive: true });
        fs.writeFileSync(saida, trancar(dados, senha));
        const total = Object.values(contagem).reduce((a, b) => a + b, 0);
        console.log(`Backup pronto: ${saida} (${(dados.length / 1024).toFixed(0)} KB, ${total} registros em ${Object.keys(contagem).length} tabelas)`);
        for (const [t, n] of Object.entries(contagem)) if (n) console.log(`  ${t}: ${n}`);
    } finally {
        origem.close();
        fs.rmSync(path.dirname(temp), { recursive: true, force: true });
    }
}

async function abrir(entrada) {
    if (!entrada || !fs.existsSync(entrada)) throw new Error("informe o arquivo: npm run abrir-backup -- caminho/do/arquivo.cypherbk");
    let senha = process.env.BACKUP_SENHA;
    if (!senha) {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        senha = (await rl.question("Senha do backup: ")).trim();
        rl.close();
    }
    const dados = destrancar(fs.readFileSync(entrada), senha);
    const data = (path.basename(entrada).match(/\d{4}-\d{2}-\d{2}/) || [new Date().toISOString().slice(0, 10)])[0];
    const destino = path.join(__dirname, "../prisma", `restaurado-${data}.db`);
    fs.writeFileSync(destino, dados);
    console.log(`\nPronto! Banco aberto em prisma/${path.basename(destino)}`);
    console.log(`Para ver no PC: DATABASE_URL="file:./${path.basename(destino)}" no .env e npm run dev.`);
    console.log("Para devolver ao site: com esse DATABASE_URL, rode npm run enviar-banco.\n");
}

if (require.main === module) {
    const [acao, arquivo] = process.argv.slice(2);
    const tarefa = acao === "gerar" ? gerar(arquivo || `backup/cypher-${new Date().toISOString().slice(0, 10)}.cypherbk`)
        : acao === "abrir" ? abrir(arquivo)
        : Promise.reject(new Error("use: gerar <arquivo> | abrir <arquivo>"));
    tarefa.catch(erro => {
        console.error(`\nBackup: ${erro.message}\n`);
        process.exit(1);
    });
}

module.exports = { trancar, destrancar, copiar };
