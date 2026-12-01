// Prepara o banco SQLite (arquivo prisma/cypher.db): cria as tabelas e carrega a base inicial.
// Uso: npm run setup   (ou dois cliques em configurar-banco.bat)
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const RAIZ = path.join(__dirname, "..");
const ENV = path.join(RAIZ, ".env");

let texto = fs.existsSync(ENV) ? fs.readFileSync(ENV, "utf8") : fs.readFileSync(path.join(RAIZ, ".env.example"), "utf8");
if (!/^DATABASE_URL=/m.test(texto)) texto = `DATABASE_URL="file:./cypher.db"\n${texto}`;
fs.writeFileSync(ENV, texto);

function rodar(titulo, cmd, args) {
    console.log(`\n> ${titulo}...`);
    return spawnSync(cmd, args, { cwd: RAIZ, stdio: "inherit", shell: true }).status === 0;
}

if (!rodar("Criando as tabelas", "npx", ["prisma", "migrate", "dev", "--name", "inicial"])) process.exit(1);
if (!rodar("Carregando a base inicial e as contas de teste", "node", ["prisma/seed.js"])) process.exit(1);
console.log("\nBanco pronto (prisma/cypher.db).");
