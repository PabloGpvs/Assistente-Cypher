// Prepara o banco toda vez que o servidor inicia (npm run dev / npm start).
//
// 0. Falta alguma dependência do package.json (ex.: depois de atualizar o projeto): roda npm install.
// 1. Sem .env: cria a partir do .env.example (banco SQLite em prisma/cypher.db).
// 2. schema.prisma mudou: regenera o acesso ao banco (Prisma Client). Só no PC: na nuvem
//    isso é feito na instalação (build do Render).
// 3. Estrutura, base inicial e catálogo: preparar-banco.js (vale para o arquivo local e para o Turso).
//
// Roda ANTES de carregar o Prisma, então no Windows nada fica travado.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { banco } = require("./config");

const RAIZ = path.join(__dirname, "../..");
const PRISMA_CLI = path.join(RAIZ, "node_modules/prisma/build/index.js");

function rodar(args, { mostrar = false } = {}) {
    const r = spawnSync(process.execPath, args, { cwd: RAIZ, env: process.env, encoding: "utf8", stdio: mostrar ? "inherit" : "pipe" });
    return { ok: r.status === 0, saida: `${r.stdout || ""}\n${r.stderr || ""}` };
}

// Dependências que estão no package.json mas não em node_modules
function dependenciasFaltando() {
    const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, "package.json"), "utf8"));
    return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
        .filter(nome => !fs.existsSync(path.join(RAIZ, "node_modules", nome, "package.json")));
}

function instalarDependencias() {
    const faltando = dependenciasFaltando();
    if (!faltando.length) return;
    console.log(`Instalando dependências novas (${faltando.join(", ")})...`);
    const r = spawnSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: RAIZ, stdio: "inherit", shell: process.platform === "win32" });
    if (r.status !== 0) console.error("Não consegui instalar as dependências. Rode: npm install");
}

const SEGREDOS_DE_EXEMPLO = ["", "troque_por_um_segredo"];

function garantirSegredo(env) {
    const atual = String(process.env.JWT_SECRET || "").replace(/^"|"$/g, "");
    if (!SEGREDOS_DE_EXEMPLO.includes(atual) || !fs.existsSync(env)) return;
    const segredo = crypto.randomBytes(48).toString("hex");
    let texto = fs.readFileSync(env, "utf8");
    texto = /^JWT_SECRET=.*$/m.test(texto)
        ? texto.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET="${segredo}"`)
        : `${texto.trimEnd()}\nJWT_SECRET="${segredo}"\n`;
    fs.writeFileSync(env, texto);
    process.env.JWT_SECRET = segredo;
    console.log("Gerei um JWT_SECRET aleatório no .env.");
}

// Regenera o Prisma Client quando o schema.prisma muda (guarda o hash da última geração)
function gerarAcessoAoBanco() {
    if (!fs.existsSync(PRISMA_CLI)) {
        console.error("Prisma não encontrado. Rode: npm install");
        return;
    }
    const schema = fs.readFileSync(path.join(RAIZ, "prisma/schema.prisma"), "utf8").replace(/\r\n/g, "\n");
    const hash = crypto.createHash("sha256").update(schema).digest("hex");
    const marca = path.join(RAIZ, "node_modules/.prisma/client/.cypher-schema");
    const anterior = fs.existsSync(marca) ? fs.readFileSync(marca, "utf8").trim() : "";
    if (anterior === hash) return;
    console.log("Preparando o acesso ao banco...");
    const r = rodar([PRISMA_CLI, "generate"]);
    if (r.ok) fs.writeFileSync(marca, hash);
    else console.error("\nNão consegui preparar o acesso ao banco. Detalhes:\n" + r.saida.trim().split("\n").slice(-15).join("\n") + "\n");
}

function preparar() {
    // 0. Dependências
    instalarDependencias();

    // 1. .env (e um JWT_SECRET aleatório se estiver vazio ou com o valor de exemplo).
    //    Na nuvem as configurações vêm das variáveis de ambiente do Render, sem .env.
    const env = path.join(RAIZ, ".env");
    if (!process.env.TURSO_DATABASE_URL && !fs.existsSync(env) && fs.existsSync(path.join(RAIZ, ".env.example"))) {
        fs.copyFileSync(path.join(RAIZ, ".env.example"), env);
        require("dotenv").config({ path: env, override: false });
        console.log("Criei o arquivo .env com as configurações padrão.");
    }
    garantirSegredo(env);

    const destino = banco();
    if (!destino) return; // modo demonstração: nada a preparar

    // 2. Prisma Client (no PC)
    if (!destino.remoto) gerarAcessoAoBanco();

    // 3. Estrutura, base inicial e catálogo
    const r = rodar([path.join(__dirname, "preparar-banco.js")], { mostrar: true });
    if (!r.ok && destino.remoto) process.exit(1); // na nuvem, sem banco não adianta subir
}

module.exports = { preparar };
