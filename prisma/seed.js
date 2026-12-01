// Popula o SQLite com a base inicial (prisma/seed-data.js).
// Uso: npm run prisma:migrate  e depois  npm run seed
// ATENÇÃO: apaga o catálogo atual antes de inserir.

require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../src/database/prisma");
const { buildFromSeed, seedUsers } = require("../src/database/seed-builder");

async function main() {
    const d = buildFromSeed();

    await prisma.$transaction([
        prisma.auditLog.deleteMany(),
        prisma.spec.deleteMany(),
        prisma.version.deleteMany(),
        prisma.modelCompetitor.deleteMany(),
        prisma.salesArgument.deleteMany(),
        prisma.marketEvent.deleteMany(),
        prisma.document.deleteMany(),
        prisma.vehicleModel.deleteMany(),
        prisma.brand.deleteMany(),
        prisma.source.deleteMany()
    ]);

    const strip = rows => rows.map(({ updatedAt, ...r }) => r);

    await prisma.source.createMany({ data: d.sources });
    await prisma.brand.createMany({ data: d.brands });
    await prisma.vehicleModel.createMany({ data: strip(d.models) });
    await prisma.modelCompetitor.createMany({ data: d.competitors });
    await prisma.version.createMany({ data: strip(d.versions) });
    await prisma.spec.createMany({ data: strip(d.specs) });
    await prisma.salesArgument.createMany({ data: strip(d.arguments) });
    await prisma.marketEvent.createMany({ data: d.market });
    await prisma.document.createMany({ data: strip(d.documents) });

    // Os ids vieram fixos do seed: o SQLite continua do maior id.

    for (const u of seedUsers) {
        await prisma.user.upsert({
            where: { email: u.email },
            update: {},
            create: { name: u.name, email: u.email, role: u.role, mustChangePassword: Boolean(u.mustChangePassword), passwordHash: await bcrypt.hash(u.password, 10) }
        });
    }

    console.log(`Seed concluído: ${d.models.length} modelos, ${d.versions.length} versões, ${d.specs.length} itens de ficha.`);
}

main()
    .catch(e => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
