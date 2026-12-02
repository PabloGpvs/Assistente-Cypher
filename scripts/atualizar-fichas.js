// Atualiza o catálogo do banco (marcas, modelos, versões, fichas, fontes, argumentos,
// mercado e documentos) com o que está em prisma/seed-data.js.
// NÃO mexe nas contas de usuário, nos clientes/agenda/propostas nem no histórico de alterações.
// Antes de mexer nos dados, faz uma cópia de segurança do banco em prisma/backups/.
// O servidor roda este script sozinho ao iniciar quando prisma/seed-data.js muda
// (com --automatico, que pula a migração: o preparar.js já fez).
// Para rodar à mão, feche o servidor antes: npm run atualizar-fichas

require("dotenv").config();
const fs = require("fs");
const path = require("path");

if (!process.env.DATABASE_URL) {
    console.log("\nSem DATABASE_URL no .env: o sistema está em modo demonstração e já usa a base nova ao reiniciar.\n");
    process.exit(0);
}

const { spawnSync } = require("child_process");
const RAIZ = path.join(__dirname, "..");
const AUTOMATICO = process.argv.includes("--automatico");

// 1. Aplica no banco as mudanças de estrutura pendentes (ex.: campo "Vendido no Brasil")
//    e regenera o Prisma Client. Feche o servidor antes: no Windows ele trava o arquivo do Prisma.
function rodar(titulo, args) {
    console.log(`\n> ${titulo}...`);
    const r = spawnSync("npx", args, { cwd: RAIZ, stdio: "inherit", shell: true });
    if (r.status !== 0) {
        console.error(`\nFalhou: ${titulo}. Feche o servidor (Ctrl+C no terminal do npm run dev) e rode de novo.`);
        process.exit(1);
    }
}
const backup = copiaDeSeguranca();
if (backup) console.log(`${AUTOMATICO ? "" : "\n"}Cópia de segurança: ${path.relative(RAIZ, backup)}`);
if (!AUTOMATICO) {
    rodar("Atualizando a estrutura do banco", ["prisma", "migrate", "deploy"]);
    rodar("Preparando o acesso ao banco", ["prisma", "generate"]);
}

const prisma = require("../src/database/prisma");
const { buildFromSeed } = require("../src/database/seed-builder");

function copiaDeSeguranca() {
    const arquivo = process.env.DATABASE_URL.replace(/^"|"$/g, "").replace(/^file:/, "");
    const banco = path.resolve(__dirname, "../prisma", arquivo);
    if (!fs.existsSync(banco)) return null;
    const pasta = path.join(__dirname, "../prisma/backups");
    fs.mkdirSync(pasta, { recursive: true });
    const destino = path.join(pasta, `cypher-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.db`);
    fs.copyFileSync(banco, destino);
    return destino;
}

async function main() {
    const d = buildFromSeed();
    const strip = rows => rows.map(({ updatedAt, ...r }) => r);
    const antes = await prisma.version.count();

    await prisma.$transaction([
        prisma.spec.deleteMany(),
        prisma.version.deleteMany(),
        prisma.modelCompetitor.deleteMany(),
        prisma.salesArgument.deleteMany(),
        prisma.marketEvent.deleteMany(),
        prisma.document.deleteMany(),
        prisma.vehicleModel.deleteMany(),
        prisma.brand.deleteMany(),
        prisma.source.deleteMany(),
        prisma.source.createMany({ data: d.sources }),
        prisma.brand.createMany({ data: d.brands }),
        prisma.vehicleModel.createMany({ data: strip(d.models) }),
        prisma.modelCompetitor.createMany({ data: d.competitors }),
        prisma.version.createMany({ data: strip(d.versions) }),
        prisma.spec.createMany({ data: strip(d.specs) }),
        prisma.salesArgument.createMany({ data: strip(d.arguments) }),
        prisma.marketEvent.createMany({ data: d.market }),
        prisma.document.createMany({ data: strip(d.documents) }),
        prisma.auditLog.create({ data: {
            entity: "catalogo", action: "ALTERAR",
            before: { versoes: antes },
            after: { origem: AUTOMATICO ? "atualização automática ao iniciar" : "npm run atualizar-fichas", modelos: d.models.length, versoes: d.versions.length, itensDeFicha: d.specs.length }
        } })
    ]);

    console.log(`Catálogo atualizado: ${d.models.length} modelos, ${d.versions.length} versões, ${d.specs.length} itens de ficha, ${d.sources.length} fontes.`);
    console.log(AUTOMATICO ? "Contas, clientes, agenda, simulações e histórico foram mantidos."
        : "Contas de usuário, clientes, agenda, simulações e histórico foram mantidos. Reinicie o servidor (npm run dev).\n");
}

main()
    .catch(e => {
        console.error("\nNão foi possível atualizar. Nada foi alterado no banco.");
        console.error(e.message);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
