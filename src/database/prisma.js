const { PrismaClient } = require("@prisma/client");

// Uma única conexão com o banco, compartilhada por todos os módulos.
const prisma = new PrismaClient();

module.exports = prisma;
