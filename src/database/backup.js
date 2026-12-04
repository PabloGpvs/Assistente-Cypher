// Backup diário do banco SQLite em prisma/backups/diario-AAAA-MM-DD.db.
// Roda ao iniciar o servidor e confere de hora em hora se o backup do dia já existe.
// Mantém os últimos BACKUP_DIAS arquivos (padrão 14).
// Usa VACUUM INTO, que gera uma cópia consistente mesmo com o servidor gravando.

const fs = require("fs");
const path = require("path");

const PASTA = path.join(__dirname, "../../prisma/backups");
const PREFIXO = "diario-";
const UMA_HORA = 60 * 60 * 1000;

function hoje() {
    // Data no fuso de Brasília (en-CA formata como AAAA-MM-DD)
    return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

function limparAntigos(manter) {
    const arquivos = fs.readdirSync(PASTA).filter(f => f.startsWith(PREFIXO) && f.endsWith(".db")).sort();
    for (const f of arquivos.slice(0, Math.max(0, arquivos.length - manter))) {
        fs.unlinkSync(path.join(PASTA, f));
    }
}

async function fazerBackup() {
    const destino = path.join(PASTA, `${PREFIXO}${hoje()}.db`);
    if (fs.existsSync(destino)) return null;

    fs.mkdirSync(PASTA, { recursive: true });
    const prisma = require("./prisma");
    await prisma.$executeRawUnsafe(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
    limparAntigos(Math.max(1, Number(process.env.BACKUP_DIAS) || 14));
    return path.relative(path.join(__dirname, "../.."), destino);
}

function iniciar() {
    // Só para o arquivo local. No Turso o próprio serviço guarda o histórico do banco.
    const destino = require("./config").banco();
    if (!destino || destino.remoto) return;

    const rodar = () => fazerBackup()
        .then(arquivo => { if (arquivo) console.log(`Backup do banco salvo em ${arquivo}`); })
        .catch(erro => console.error("Não consegui fazer o backup do banco:", erro.message));

    rodar();
    setInterval(rodar, UMA_HORA).unref();
}

module.exports = { iniciar, fazerBackup };
