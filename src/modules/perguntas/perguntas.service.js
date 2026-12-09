// Perguntas sem resposta: o que a equipe perguntou ao Cypher (Assistente, busca do Início ou
// Copiloto) e ele não soube responder. A mesma pergunta (sem acento e sem pontuação) vira uma
// linha só, com o número de vezes. O gerente completa a base a partir da lista.

const db = require("../../database/crm-repository");
const HttpError = require("../shared/http-error");

const STATUS = ["ABERTA", "RESOLVIDA", "IGNORADA"];

// "Tem teto solar no B10?" e "tem teto solar no b10" viram a mesma chave
function chave(texto) {
    return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
        .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

// Não guarda cumprimentos, "ok" e afins
const IGNORAR = /^(oi|ola|bom dia|boa tarde|boa noite|ok|okay|obrigad[oa]|valeu|tchau|teste|blz|beleza|sim|nao)$/;

async function registrar({ question, user, origin = "assistente" }) {
    const texto = String(question || "").trim().slice(0, 300);
    const k = chave(texto);
    if (k.length < 4 || k.split(" ").length < 2 && k.length < 8 || IGNORAR.test(k)) return null;
    const agora = new Date().toISOString();
    try {
        const existente = await db.buscarPor("questions", "key", k);
        if (existente) {
            return db.alterar("questions", existente.id, {
                count: existente.count + 1, text: texto, lastAt: agora, lastUserId: user?.id || null,
                ...(existente.status === "RESOLVIDA" ? { status: "ABERTA" } : {}) // respondeu e voltou a falhar: abre de novo
            });
        }
        return db.criar("questions", { key: k, text: texto, origin, lastUserId: user?.id || null, lastAt: agora });
    } catch (erro) {
        console.error("Pergunta sem resposta:", erro.message); // nunca atrapalha a resposta ao vendedor
        return null;
    }
}

async function listar({ status = "ABERTA" } = {}) {
    const lista = await db.listar("questions", STATUS.includes(status) ? { status } : {});
    return lista
        .sort((a, b) => b.count - a.count || String(b.lastAt).localeCompare(String(a.lastAt)))
        .slice(0, 200)
        .map(q => ({ id: q.id, text: q.text, count: q.count, origin: q.origin, status: q.status, lastAt: q.lastAt, createdAt: q.createdAt }));
}

async function alterarStatus(id, status) {
    if (!STATUS.includes(status)) throw new HttpError(400, "Situação inválida.");
    const q = await db.alterar("questions", Number(id), { status });
    if (!q) throw new HttpError(404, "Pergunta não encontrada.");
    return q;
}

module.exports = { registrar, listar, alterarStatus, chave };
