// Dados de vendas (clientes, oportunidades, tarefas, propostas, linha do tempo, condições especiais
// e perguntas sem resposta).
//
// Fica separado do repository.js porque não é catálogo: não entra no cache de
// 15 s nem no histórico do painel, e cada vendedor vê só o que é dele.
// - Com banco (DATABASE_URL local ou TURSO_DATABASE_URL): SQLite via Prisma.
// - Sem banco: memória (modo demonstração), some ao reiniciar.

const USE_DB = require("./config").usaBanco();
const { lojaAtual } = require("../modules/shared/lojas");
const prismaReal = USE_DB ? require("./prisma") : null;
const HttpError = require("../modules/shared/http-error");

// Banco ainda sem as tabelas novas (a atualização automática ao iniciar falhou):
// em vez de "Erro interno", explica o que fazer.
const AVISO = "O banco ainda não tem as tabelas novas (clientes, agenda ou prova). Reinicie o servidor (Ctrl+C e npm run dev): ele atualiza o banco sozinho ao iniciar. Se continuar, veja a mensagem no terminal.";
const prisma = USE_DB ? new Proxy({}, {
    get(_, nome) {
        const delegate = prismaReal[nome];
        if (!delegate) throw new HttpError(503, AVISO);
        return new Proxy(delegate, {
            get(alvo, metodo) {
                const fn = alvo[metodo];
                if (typeof fn !== "function") return fn;
                return async (...args) => {
                    try { return await fn.apply(alvo, args); } catch (erro) {
                        if (erro.code === "P2021" || /no such table/i.test(erro.message || "")) throw new HttpError(503, AVISO);
                        throw erro;
                    }
                };
            }
        });
    }
}) : null;

const DELEGATES = {
    customers: "customer",
    opportunities: "opportunity",
    tasks: "task",
    proposals: "proposal",
    events: "customerEvent",
    quiz: "quizAttempt",
    conditions: "specialCondition",
    questions: "unansweredQuestion"
};

// Tabelas separadas por loja (coluna store). A loja vem do contexto da requisição
// (shared/lojas.js): listar e buscar só enxergam a loja atual e criar grava nela.
// Sem contexto (página pública da simulação, scripts), não filtra. A linha do tempo
// (events) segue o cliente, que já é da loja.
const POR_LOJA = ["customers", "opportunities", "tasks", "proposals", "quiz", "conditions", "questions"];
const daLoja = tabela => (POR_LOJA.includes(tabela) ? lojaAtual() : null);
const comFiltro = (tabela, where = {}) => {
    const loja = daLoja(tabela);
    return loja && where.store === undefined ? { ...where, store: loja } : where;
};
const visivel = (tabela, row) => {
    const loja = daLoja(tabela);
    return !row || !loja || (row.store || "leapmotor") === loja;
};

// Campos de data: na memória ficam como texto ISO; no Prisma viram Date
const DATAS = ["createdAt", "updatedAt", "closedAt", "stageAt", "dueAt", "doneAt", "validUntil", "firstViewAt", "lastViewAt", "lastAt"];

// Valores padrão (os mesmos do schema.prisma) para o modo memória
const PADROES = {
    customers: () => ({ store: "leapmotor", phone: null, email: null, city: null, origin: "LOJA", currentCar: null, notes: null, ownerId: null, usageProfile: null }),
    opportunities: () => ({ store: "leapmotor", ownerId: null, modelSlug: null, stage: "NOVO", value: null, lostReason: null, lostTo: null, lostNote: null, closedAt: null, stageAt: new Date().toISOString() }),
    tasks: () => ({ store: "leapmotor", customerId: null, opportunityId: null, ownerId: null, kind: "LIGAR", doneAt: null, notes: null }),
    proposals: () => ({ store: "leapmotor", customerId: null, opportunityId: null, ownerId: null, clientPhone: null, versionId: null, modelSlug: null, listPrice: null, financed: false, competitor: null, status: "ENVIADA", viewCount: 0, firstViewAt: null, lastViewAt: null }),
    events: () => ({ userId: null }),
    quiz: () => ({ store: "leapmotor", topic: null, wrongIds: null }),
    questions: () => ({ store: "leapmotor", origin: "assistente", count: 1, status: "ABERTA", lastUserId: null, lastAt: new Date().toISOString() }),
    conditions: () => ({ store: "leapmotor", title: null, modelSlug: null, versionName: null, price: null, financing: null, eligibility: null, documents: null, notes: null, source: null, validUntil: null, confirmed: false })
};
const COM_UPDATED = ["customers", "opportunities", "proposals", "conditions", "questions"];

let memoria = null;
// Condições especiais de exemplo: no banco entram com a migration; aqui, quando a memória é criada
function condicoesIniciais() {
    const agora = new Date().toISOString();
    return require("../modules/condicoes/condicoes-iniciais").CONDICOES_INICIAIS
        .map((c, i) => ({ ...PADROES.conditions(), ...c, id: i + 1, createdAt: agora, updatedAt: agora }));
}
const mem = () => (memoria ||= { customers: [], opportunities: [], tasks: [], proposals: [], events: [], quiz: [], conditions: condicoesIniciais(), questions: [] });
const proximoId = rows => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;

function plano(row) {
    if (!row) return null;
    const out = {};
    for (const [k, v] of Object.entries(row)) out[k] = v instanceof Date ? v.toISOString() : v;
    return out;
}

function paraBanco(data) {
    const out = { ...data };
    for (const k of DATAS) if (typeof out[k] === "string") out[k] = new Date(out[k]);
    return out;
}

function paraMemoria(data) {
    const out = { ...data };
    for (const k of DATAS) if (out[k] instanceof Date) out[k] = out[k].toISOString();
    return out;
}

// where: igualdade simples, ex.: { ownerId: 3, doneAt: null }
const confere = where => row => Object.entries(where).every(([k, v]) => (row[k] ?? null) === v);

async function listar(tabela, where = {}) {
    where = comFiltro(tabela, where);
    if (!USE_DB) return mem()[tabela].filter(confere(where)).map(r => ({ ...r }));
    const rows = await prisma[DELEGATES[tabela]].findMany({ where, orderBy: { id: "asc" } });
    return rows.map(plano);
}

async function buscar(tabela, id) {
    let row;
    if (!USE_DB) {
        const achado = mem()[tabela].find(r => r.id === id);
        row = achado ? { ...achado } : null;
    } else {
        row = plano(await prisma[DELEGATES[tabela]].findUnique({ where: { id } }));
    }
    return visivel(tabela, row) ? row : null; // registro de outra loja: como se não existisse
}

async function buscarPor(tabela, campo, valor) {
    const where = comFiltro(tabela, { [campo]: valor });
    if (!USE_DB) {
        const row = mem()[tabela].find(confere(where));
        return row ? { ...row } : null;
    }
    return plano(await prisma[DELEGATES[tabela]].findFirst({ where }));
}

async function criar(tabela, data) {
    const loja = daLoja(tabela);
    if (loja && data.store === undefined) data = { ...data, store: loja };
    if (!USE_DB) {
        const rows = mem()[tabela];
        const agora = new Date().toISOString();
        const row = {
            id: proximoId(rows), ...PADROES[tabela](), createdAt: agora,
            ...(COM_UPDATED.includes(tabela) ? { updatedAt: agora } : {}),
            ...paraMemoria(data)
        };
        rows.push(row);
        return { ...row };
    }
    return plano(await prisma[DELEGATES[tabela]].create({ data: paraBanco(data) }));
}

async function alterar(tabela, id, data) {
    if (!(await buscar(tabela, id))) return null;
    if (!USE_DB) {
        const row = mem()[tabela].find(r => r.id === id);
        if (!row) return null;
        Object.assign(row, paraMemoria(data), COM_UPDATED.includes(tabela) ? { updatedAt: new Date().toISOString() } : {});
        return { ...row };
    }
    try {
        return plano(await prisma[DELEGATES[tabela]].update({ where: { id }, data: paraBanco(data) }));
    } catch (erro) {
        if (erro.code === "P2025") return null;
        throw erro;
    }
}

// Alteração em lote, ex.: passar os clientes de um vendedor para outro
async function alterarVarios(tabela, where, data) {
    where = comFiltro(tabela, where);
    if (!USE_DB) {
        const rows = mem()[tabela].filter(confere(where));
        rows.forEach(r => Object.assign(r, paraMemoria(data)));
        return rows.length;
    }
    return (await prisma[DELEGATES[tabela]].updateMany({ where, data: paraBanco(data) })).count;
}

// Excluir cliente apaga oportunidades, tarefas e linha do tempo; as propostas ficam,
// sem o vínculo (mesmo comportamento das chaves estrangeiras do banco).
async function excluir(tabela, id) {
    if (!(await buscar(tabela, id))) return false;
    if (!USE_DB) {
        const m = mem();
        const i = m[tabela].findIndex(r => r.id === id);
        if (i < 0) return false;
        m[tabela].splice(i, 1);
        if (tabela === "customers") {
            const opps = m.opportunities.filter(o => o.customerId === id).map(o => o.id);
            m.opportunities = m.opportunities.filter(o => o.customerId !== id);
            m.tasks = m.tasks.filter(t => t.customerId !== id);
            m.events = m.events.filter(ev => ev.customerId !== id);
            m.proposals.forEach(p => { if (p.customerId === id) p.customerId = null; if (opps.includes(p.opportunityId)) p.opportunityId = null; });
        }
        if (tabela === "opportunities") {
            m.tasks.forEach(t => { if (t.opportunityId === id) t.opportunityId = null; });
            m.proposals.forEach(p => { if (p.opportunityId === id) p.opportunityId = null; });
        }
        return true;
    }
    try {
        await prisma[DELEGATES[tabela]].delete({ where: { id } });
        return true;
    } catch (erro) {
        if (erro.code === "P2025") return false;
        throw erro;
    }
}

// Só para os testes: zera os dados em memória
function limparMemoria() {
    memoria = null;
}

module.exports = { listar, buscar, buscarPor, criar, alterar, alterarVarios, excluir, limparMemoria };
