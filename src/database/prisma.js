const { PrismaClient } = require("@prisma/client");
const { PrismaLibSQL } = require("@prisma/adapter-libsql");
const { banco } = require("./config");

// Uma única conexão com o banco, compartilhada por todos os módulos.
// O mesmo adaptador (libSQL) serve o arquivo local (file:) e o Turso na nuvem (libsql://).
const destino = banco();
if (!destino) throw new Error("Banco não configurado: defina DATABASE_URL (arquivo local) ou TURSO_DATABASE_URL (Turso).");

const prisma = new PrismaClient({
    adapter: new PrismaLibSQL({ url: destino.url, authToken: destino.authToken })
});

module.exports = prisma;
