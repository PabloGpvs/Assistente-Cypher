// Assistente de vendas com IA.
// Fluxo: pergunta -> busca na base de conhecimento -> IA responde SÓ com o
// que veio da base, citando as fontes [1], [2]... Sem ANTHROPIC_API_KEY,
// devolve os trechos encontrados (modo "base"), sem gerar texto.

const knowledge = require("../knowledge/knowledge.service");
const HttpError = require("../shared/http-error");

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.AI_MODEL || "claude-sonnet-5-5";

const SYSTEM = `Você é o Assistente Cypher, copiloto de vendas de uma concessionária de veículos.
Ajuda o VENDEDOR (não o cliente final) a responder dúvidas técnicas e comerciais, explicar
funcionalidades em linguagem simples, sugerir argumentos de venda, apontar diferenciais
frente aos concorrentes e contornar objeções.

Regras obrigatórias:
- Use SOMENTE as informações do CONTEXTO enviado. Não use conhecimento próprio sobre preços,
  fichas técnicas, garantias ou campanhas.
- Cite a fonte de cada dado com o número do trecho, ex.: [2].
- Se um dado estiver marcado como estimado ou não confirmado, diga isso claramente e
  recomende conferir antes de passar ao cliente.
- Se a resposta não estiver no contexto, diga que a base não tem essa informação e sugira
  cadastrá-la no painel. Nunca invente números.
- Seja direto: respostas curtas, em português do Brasil, prontas para o vendedor usar.
  Quando fizer sentido, termine com "Como falar com o cliente:" e uma frase pronta.`;

function contextBlock(results) {
    return results.map((r, i) =>
        `[${i + 1}] (${r.kind} | status: ${r.status} | atualizado: ${String(r.updatedAt || "").slice(0, 10)} | fonte: ${r.source?.name || "não informada"})\n${r.text}`
    ).join("\n\n");
}

function sourcesOut(results) {
    return results.map((r, i) => ({
        n: i + 1, kind: r.kind, title: r.title, status: r.status, modelSlug: r.modelSlug,
        source: r.source?.name || null, updatedAt: r.updatedAt, text: r.text
    }));
}

async function ask({ question, history = [], modelSlug }) {
    question = String(question || "").trim();
    if (!question) throw new HttpError(400, "Escreva uma pergunta.");
    if (question.length > 2000) throw new HttpError(400, "Pergunta muito longa (máx. 2000 caracteres).");

    const { results } = await knowledge.search(question, { limit: 8, modelSlug });

    if (!process.env.ANTHROPIC_API_KEY) {
        return {
            mode: "base",
            answer: results.length
                ? "A IA generativa não está configurada (ANTHROPIC_API_KEY). Estes são os trechos mais relevantes da base de conhecimento:"
                : "Não encontrei nada sobre isso na base de conhecimento. Cadastre a informação no painel administrativo.",
            sources: sourcesOut(results)
        };
    }

    const messages = [
        ...history.slice(-6).filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
            .map(m => ({ role: m.role, content: m.content.slice(0, 4000) })),
        {
            role: "user",
            content: `CONTEXTO DA BASE DE CONHECIMENTO:\n${contextBlock(results) || "(nenhum trecho encontrado)"}\n\nPERGUNTA DO VENDEDOR: ${question}`
        }
    ];

    const data = await chamarIA({ model: MODEL, max_tokens: 1200, system: SYSTEM, messages });
    const answer = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();

    return { mode: "ia", answer, sources: sourcesOut(results) };
}

// Mensagem clara para cada erro da API (o vendedor vê; o detalhe técnico fica no terminal)
function mensagemErroIA(status) {
    if (status === 401 || status === 403) return "A chave da IA é inválida ou foi revogada. Peça ao administrador para conferir a ANTHROPIC_API_KEY no .env.";
    if (status === 400) return "A IA recusou o pedido. Tente reformular a pergunta.";
    if (status === 404) return `O modelo de IA configurado (${MODEL}) não foi encontrado. Confira AI_MODEL no .env.`;
    if (status === 429) return "Limite de uso da IA atingido. Aguarde um pouco ou confira o limite de gastos no console da Anthropic.";
    if (status === 529 || status >= 500) return "O serviço de IA está sobrecarregado. Tente de novo em instantes.";
    return "O serviço de IA não respondeu. Tente de novo em instantes.";
}

// Chamada à API da Anthropic, com tempo limite de 45 s
async function chamarIA(corpo) {
    let response;
    try {
        response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-api-key": process.env.ANTHROPIC_API_KEY,
                "anthropic-version": "2023-06-01"
            },
            body: JSON.stringify(corpo),
            signal: AbortSignal.timeout(45000)
        });
    } catch (erro) {
        console.error("Erro de conexão com a IA:", erro.message);
        throw new HttpError(502, erro.name === "TimeoutError"
            ? "A IA demorou demais para responder. Tente de novo."
            : "Sem conexão com o serviço de IA. Confira a internet do servidor.");
    }

    if (!response.ok) {
        const detalhe = await response.text().catch(() => "");
        console.error("Erro da API de IA:", response.status, detalhe.slice(0, 500));
        throw new HttpError(502, mensagemErroIA(response.status));
    }
    return response.json();
}

// Situação da IA para a tela (nunca expõe a chave)
function status() {
    return { ativa: Boolean(process.env.ANTHROPIC_API_KEY), modelo: MODEL };
}

module.exports = { ask, status, chamarIA, MODEL };
