require("dotenv").config();

// Cria/atualiza o banco antes de subir o servidor
require("./src/database/preparar").preparar();

const app = require("./src/app");
const repo = require("./src/database/repository");
const backup = require("./src/database/backup");

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
    console.log(`Assistente Cypher rodando em http://localhost:${PORT}`);
    const destino = require("./src/database/config").banco();
    console.log(repo.modo() !== "banco"
        ? "Dados: MODO DEMONSTRAÇÃO (memória). Configure DATABASE_URL para usar o banco."
        : destino.remoto ? "Dados: Turso (SQLite na nuvem)" : "Dados: SQLite (Prisma)");
    backup.iniciar();
});

server.on("error", error => {
    if (error.code === "EADDRINUSE") {
        console.error(`\nA porta ${PORT} já está em uso. Feche o outro processo ou use outra porta no .env (PORT=3001).\n`);
        process.exit(1);
    }
    throw error;
});
