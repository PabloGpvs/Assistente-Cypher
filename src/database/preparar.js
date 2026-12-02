// Prepara o banco toda vez que o servidor inicia (npm run dev / npm start).
//
// 1. Sem .env: cria a partir do .env.example (banco SQLite em prisma/cypher.db).
// 2. Atualizações de estrutura pendentes (pasta prisma/migrations): faz cópia de
//    segurança do banco em prisma/backups/ e aplica. Os dados ficam como estão.
// 3. schema.prisma mudou: regenera o acesso ao banco (Prisma Client).
// 4. Banco novo (arquivo não existia): carrega a base inicial.
// 5. prisma/seed-data.js mudou: recarrega o catálogo (fichas, preços, argumentos), sem mexer
//    em contas, clientes, agenda, simulações e histórico. Faz cópia de segurança antes.
//
// Roda ANTES de carregar o Prisma, então no Windows nada fica travado.

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const RAIZ = path.join(__dirname, "../..");
const PRISMA_CLI = path.join(RAIZ, "node_modules/prisma/build/index.js");

function rodar(args, { mostrar = false } = {}) {
    const r = spawnSync(process.execPath, args, { cwd: RAIZ, env: process.env, encoding: "utf8", stdio: mostrar ? "inherit" : "pipe" });
    return { ok: r.status === 0, saida: `${r.stdout || ""}\n${r.stderr || ""}` };
}
const prisma = (...args) => rodar([PRISMA_CLI, ...args]);

function arquivoDoBanco() {
    const url = String(process.env.DATABASE_URL || "").replace(/^"|"$/g, "");
    if (!url.startsWith("file:")) return null;
    return path.resolve(RAIZ, "prisma", url.replace(/^file:/, ""));
}

function copiaDeSeguranca(banco) {
    if (!banco || !fs.existsSync(banco)) return null;
    const pasta = path.join(RAIZ, "prisma/backups");
    fs.mkdirSync(pasta, { recursive: true });
    const destino = path.join(pasta, `cypher-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.db`);
    fs.copyFileSync(banco, destino);
    return path.relative(RAIZ, destino);
}

const SEGREDOS_DE_EXEMPLO = ["", "troque_por_um_segredo"];

function garantirSegredo(env) {
    const atual = String(process.env.JWT_SECRET || "").replace(/^"|"$/g, "");
    if (!SEGREDOS_DE_EXEMPLO.includes(atual) || !fs.existsSync(env)) return;
    const segredo = require("crypto").randomBytes(48).toString("hex");
    let texto = fs.readFileSync(env, "utf8");
    texto = /^JWT_SECRET=.*$/m.test(texto)
        ? texto.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET="${segredo}"`)
        : `${texto.trimEnd()}\nJWT_SECRET="${segredo}"\n`;
    fs.writeFileSync(env, texto);
    process.env.JWT_SECRET = segredo;
    console.log("Gerei um JWT_SECRET aleatório no .env.");
}

function preparar() {
    // 1. .env (e um JWT_SECRET aleatório se estiver vazio ou com o valor de exemplo)
    const env = path.join(RAIZ, ".env");
    if (!fs.existsSync(env) && fs.existsSync(path.join(RAIZ, ".env.example"))) {
        fs.copyFileSync(path.join(RAIZ, ".env.example"), env);
        require("dotenv").config({ path: env, override: false });
        console.log("Criei o arquivo .env com as configurações padrão.");
    }
    garantirSegredo(env);
    if (!process.env.DATABASE_URL) return; // modo demonstração: nada a preparar
    if (!fs.existsSync(PRISMA_CLI)) {
        console.error("Prisma não encontrado. Rode: npm install");
        return;
    }

    const banco = arquivoDoBanco();
    const novo = banco && !fs.existsSync(banco);

    // 2. Estrutura do banco
    const status = prisma("migrate", "status");
    const emDia = status.ok && /up to date/i.test(status.saida);
    if (!emDia) {
        const copia = novo ? null : copiaDeSeguranca(banco);
        console.log(novo ? "Criando o banco de dados..." : `Atualizando a estrutura do banco${copia ? ` (cópia de segurança em ${copia})` : ""}...`);
        const r = prisma("migrate", "deploy");
        if (!r.ok) {
            console.error("\nNão consegui atualizar o banco. Detalhes:\n" + r.saida.trim().split("\n").slice(-15).join("\n") + "\n");
        } else {
            console.log("Banco atualizado. Seus dados foram mantidos.");
        }
    }

    // 3. Acesso ao banco (Prisma Client): regenera quando o schema.prisma muda.
    //    Guarda um resumo (hash) do schema usado na última geração.
    const schema = fs.readFileSync(path.join(RAIZ, "prisma/schema.prisma"), "utf8").replace(/\r\n/g, "\n");
    const hash = require("crypto").createHash("sha256").update(schema).digest("hex");
    const marca = path.join(RAIZ, "node_modules/.prisma/client/.cypher-schema");
    const anterior = fs.existsSync(marca) ? fs.readFileSync(marca, "utf8").trim() : "";
    if (anterior !== hash || !emDia) {
        console.log("Preparando o acesso ao banco...");
        const r = prisma("generate");
        if (r.ok) fs.writeFileSync(marca, hash);
        else console.error("\nNão consegui preparar o acesso ao banco. Detalhes:\n" + r.saida.trim().split("\n").slice(-15).join("\n") + "\n");
    }

    // 4. Banco novo: base inicial
    const seed = fs.readFileSync(path.join(RAIZ, "prisma/seed-data.js"), "utf8").replace(/\r\n/g, "\n");
    const hashSeed = require("crypto").createHash("sha256").update(seed).digest("hex");
    const marcaSeed = path.join(RAIZ, "prisma/.seed-hash");
    if (novo && banco && fs.existsSync(banco)) {
        console.log("Carregando a base inicial...");
        if (rodar([path.join(RAIZ, "prisma/seed.js")], { mostrar: true }).ok) fs.writeFileSync(marcaSeed, hashSeed);
        return;
    }

    // 5. Catálogo mudou: recarrega
    const seedAnterior = fs.existsSync(marcaSeed) ? fs.readFileSync(marcaSeed, "utf8").trim() : "";
    if (banco && fs.existsSync(banco) && seedAnterior !== hashSeed) {
        console.log("Fichas técnicas mudaram: atualizando o catálogo...");
        if (rodar([path.join(RAIZ, "scripts/atualizar-fichas.js"), "--automatico"], { mostrar: true }).ok) fs.writeFileSync(marcaSeed, hashSeed);
        else console.error("Não consegui atualizar o catálogo. O sistema segue com o catálogo anterior.");
    }
}

module.exports = { preparar };
