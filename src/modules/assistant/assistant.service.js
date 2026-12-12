// Assistente de vendas com IA.
// Fluxo: pergunta -> busca na base de conhecimento -> IA responde SÓ com o
// que veio da base, citando as fontes [1], [2]...
// Sem ANTHROPIC_API_KEY (sem custo): as respostas automáticas montam a resposta com os
// dados cadastrados (modo "auto"); se não reconhecerem a pergunta, mostra os trechos (modo "base").

const knowledge = require("../knowledge/knowledge.service");
const glossario = require("../glossario/glossario");
const respostas = require("./respostas-automaticas");
const mensagem = require("./mensagem-cliente");
const cortesia = require("./cortesia");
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

async function ask({ question, history = [], modelSlug, para, nome }) {
    question = String(question || "").trim();
    if (!question) throw new HttpError(400, "Escreva uma pergunta.");
    if (question.length > 2000) throw new HttpError(400, "Pergunta muito longa (máx. 2000 caracteres).");

    // Vendedor só cumprimentou ou agradeceu ("valeu!", "bom dia", "obrigado, me ajudou muito"): retribui.
    // Agradeceu e perguntou junto ("valeu! e o preço do C10?"): responde a pergunta, sem a parte da cortesia.
    let agradeceu = false;
    if (para !== "cliente") {
        const cort = cortesia.analisar(question);
        const retribuir = cortesia.responderVendedor(cort);
        if (retribuir) return { mode: "auto", answer: retribuir, sources: [] };
        if (cort.tem && cort.resto) { question = cort.resto; agradeceu = Boolean(cort.agradecimento || cort.elogio); }
    }
    const resposta = await responderPergunta({ question, history, modelSlug, para, nome });
    if (agradeceu && resposta?.answer && resposta.mode !== "base") resposta.answer = `${sortear(["Por nada!", "Imagina!", "De nada!"])}\n\n${resposta.answer}`;
    return resposta;
}

const sortear = lista => lista[Math.floor(Math.random() * lista.length)];

async function responderPergunta({ question, history = [], modelSlug, para, nome }) {

    // "O que é REEV?", "o que significa WLTP?": resposta do Explicador rápido (Guia de vendas)
    const explicacao = glossario.responderExplicacao(question);
    if (explicacao) {
        if (para === "cliente") {
            const frase = explicacao.answer.match(/Como falar com o cliente: "([\s\S]+)"$/)?.[1] || explicacao.answer;
            const primeiro = String(nome || "").trim().split(/\s+/)[0];
            return { mode: "cliente", answer: `${primeiro ? `Opa, ${primeiro}! ` : ""}${frase}`, aviso: null, sources: [] };
        }
        return explicacao;
    }

    // Copiloto: mensagem pronta para o cliente, no tom do vendedor (sem IA paga).
    // Se não souber montar, segue o fluxo normal do Assistente.
    if (para === "cliente" && !process.env.ANTHROPIC_API_KEY) {
        try {
            const msg = await mensagem.mensagemCliente({ question, history, nome })
                || await mensagem.respostaDaBase({ question, history, nome });
            if (msg) return msg;
        } catch (erro) { console.error("Mensagem para o cliente:", erro.message); }
        // Sem uma resposta certa para mandar ao cliente: não chuta. O vendedor pergunta pela caixa do Copiloto.
        return { mode: "sem-resposta", answer: "", sources: [] };
    }

    // Resposta montada por regras (grátis). Sem IA, ela é a resposta; com IA, vira apoio no contexto.
    let automatica = null;
    try { automatica = await respostas.responder({ question, history, modelSlug }); }
    catch (erro) { if (erro instanceof HttpError) throw erro; console.error("Respostas automáticas:", erro.message); }
    if (!process.env.ANTHROPIC_API_KEY && automatica) {
        // "Como falar com o cliente" no mesmo tom do Copiloto (informal, com pergunta no fim)
        try {
            const msg = await mensagem.mensagemCliente({ question, history, semCumprimento: true });
            if (msg && msg.answer) {
                automatica.answer = automatica.answer.replace(/\n*Como falar com o cliente:[\s\S]*?(?=\n\n|$)/, "")
                    + `\n\nComo falar com o cliente: "${msg.answer}"`;
            }
        } catch (erro) { console.error("Mensagem para o cliente:", erro.message); }
        return automatica;
    }

    const { results } = await knowledge.search(question, { limit: 8, modelSlug });

    if (!process.env.ANTHROPIC_API_KEY) {
        return {
            mode: "base",
            answer: results.length
                ? "Não consegui montar uma resposta pronta para essa pergunta. Estes são os trechos mais próximos da base:"
                : "Não encontrei nada sobre isso na base. Tente citar o modelo (B10, C10...) e o assunto (autonomia, preço, garantia...), ou cadastre a informação no painel.",
            sources: sourcesOut(results)
        };
    }

    const messages = [
        ...history.slice(-6).filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
            .map(m => ({ role: m.role, content: m.content.slice(0, 4000) })),
        {
            role: "user",
            content: `CONTEXTO DA BASE DE CONHECIMENTO:\n${contextBlock(results) || "(nenhum trecho encontrado)"}\n\n`
                + (automatica ? `ANÁLISE AUTOMÁTICA DO SISTEMA (números tirados da ficha cadastrada; use como apoio e reescreva com suas palavras):\n${automatica.answer.replace(/\s*\[\d+\]/g, "")}\n\n` : "")
                + `PERGUNTA DO VENDEDOR: ${question}`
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
async function chamarIA(corpo, chave = process.env.ANTHROPIC_API_KEY) {
    let response;
    try {
        response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-api-key": chave,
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

// Ativar pela tela (só ADMIN)
// Testa a chave com uma pergunta mínima; se responder, grava no .env e liga na hora.
const fs = require("fs");
const path = require("path");
const ARQUIVO_ENV = path.join(__dirname, "../../../.env");

function gravarNoEnv(nome, valor) {
    let texto = fs.existsSync(ARQUIVO_ENV) ? fs.readFileSync(ARQUIVO_ENV, "utf8") : "";
    const linha = `${nome}=${valor}`;
    const regra = new RegExp(`^${nome}=.*$`, "m");
    texto = regra.test(texto) ? texto.replace(regra, linha) : `${texto.replace(/\s*$/, "")}\n${linha}\n`;
    fs.writeFileSync(ARQUIVO_ENV, texto);
}

async function ativar(chave) {
    chave = String(chave || "").trim().replace(/^["']|["']$/g, "");
    if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(chave)) {
        throw new HttpError(400, "Isso não parece uma chave da Anthropic. Ela começa com sk-ant- e é bem longa: copie de novo no console.");
    }
    try {
        await chamarIA({ model: MODEL, max_tokens: 10, messages: [{ role: "user", content: "Responda só: ok" }] }, chave);
    } catch (erro) {
        throw new HttpError(400, `A chave não funcionou: ${erro.message}`);
    }
    gravarNoEnv("ANTHROPIC_API_KEY", chave);
    process.env.ANTHROPIC_API_KEY = chave;
    return status();
}

function desativar() {
    gravarNoEnv("ANTHROPIC_API_KEY", "");
    delete process.env.ANTHROPIC_API_KEY;
    return status();
}

module.exports = { ask, status, chamarIA, ativar, desativar, MODEL };
