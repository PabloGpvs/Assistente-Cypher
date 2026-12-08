// Painel administrativo: cadastro genérico com lista de campos permitidos
// por tabela. Todo CRIAR / ALTERAR / EXCLUIR vai para o histórico (AuditLog).

const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { SPEC_KEYS, chaveValida, normalizarChave } = require("../shared/spec-keys");
const { lerLoja } = require("../shared/lojas");

const STATUS = ["OFICIAL", "ESTIMADO", "NAO_CONFIRMADO"];

// Tipos: str (obrigatório), str? (opcional), int, int?, num?, bool, date, tags, loja? (loja do grupo ou vazio),
// ["A","B"] (lista fechada)
const FIELDS = {
    sources: { name: "str", url: "str?", kind: ["OFICIAL", "IMPRENSA", "INTERNO", "ESTIMATIVA"], checkedAt: "date" },
    brands: { name: "str", slug: "str", country: "str?", store: "loja?" }, // loja que vende a marca; vazio = concorrente
    models: {
        brandId: "int", name: "str", slug: "str", bodyType: "str", segment: "str?",
        powertrain: ["BEV", "REEV", "PHEV", "HEV", "MHEV", "ICE"], tagline: "str?", description: "str?", color: "str?", soldInBrazil: "bool"
    },
    versions: { modelId: "int", name: "str", modelYear: "int?", price: "num?", priceStatus: STATUS, sourceId: "int?" },
    // key: uma chave do dicionário ou um campo novo com nome próprio ("extra:Nome")
    specs: { versionId: "int", key: "chave-spec", value: "str", numeric: "num?", status: STATUS, sourceId: "int?" },
    arguments: {
        modelId: "int?", store: "loja?", type: ["DIFERENCIAL", "OBJECAO", "FAQ", "ARGUMENTO"], title: "str", body: "str",
        tags: "tags", status: STATUS, sourceId: "int?"
    },
    market: {
        brandId: "int?", modelId: "int?", kind: ["LANCAMENTO", "PRECO", "CAMPANHA", "VERSAO", "EQUIPAMENTO"],
        title: "str", detail: "str?", date: "date", status: STATUS, sourceId: "int?"
    },
    documents: { modelId: "int?", title: "str", kind: ["CATALOGO", "MANUAL", "FICHA", "VIDEO", "TREINAMENTO"], url: "str?", content: "str?", sourceId: "int?" }
};

function readBody(table, body, partial) {
    const fields = FIELDS[table];
    if (!fields) throw new HttpError(404, "Cadastro desconhecido.");

    const data = {};
    for (const [field, type] of Object.entries(fields)) {
        let v = body?.[field];
        if (v === undefined) {
            if (partial) continue;
            if (typeof type === "string" && (type.endsWith("?") || type === "bool" || type === "tags")) continue;
            if (type === "date") { data[field] = new Date().toISOString(); continue; }
            if (Array.isArray(type) && (type === STATUS)) { data[field] = "ESTIMADO"; continue; }
            throw new HttpError(400, `Campo obrigatório: ${field}.`);
        }

        if (v === "" || v === null) {
            if (typeof type === "string" && type.endsWith("?")) { data[field] = null; continue; }
            throw new HttpError(400, `Campo obrigatório: ${field}.`);
        }

        if (Array.isArray(type)) {
            if (!type.includes(v)) throw new HttpError(400, `Valor inválido para ${field}.`);
        } else if (type === "chave-spec") {
            v = normalizarChave(String(v).trim());
            if (!chaveValida(v)) throw new HttpError(400, "Item da ficha inválido. Escolha um da lista ou dê um nome (2 a 40 letras) ao campo novo.");
        } else if (type.startsWith("str")) {
            v = String(v).trim();
            if (!v && !type.endsWith("?")) throw new HttpError(400, `Campo obrigatório: ${field}.`);
        } else if (type.startsWith("int")) {
            v = Number(v);
            if (!Number.isInteger(v)) throw new HttpError(400, `${field} deve ser um número inteiro.`);
        } else if (type === "num?") {
            v = Number(String(v).replace(",", "."));
            if (!Number.isFinite(v)) throw new HttpError(400, `${field} deve ser um número.`);
        } else if (type === "bool") {
            v = v === true || v === "true";
        } else if (type === "date") {
            const d = new Date(v);
            if (Number.isNaN(d.getTime())) throw new HttpError(400, `${field} deve ser uma data.`);
            v = d.toISOString();
        } else if (type === "loja?") {
            v = lerLoja(String(v));
        } else if (type === "tags") {
            v = (Array.isArray(v) ? v : String(v).split(",")).map(t => String(t).trim()).filter(Boolean);
        }
        data[field] = v;
    }

    if (table === "brands" && data.slug) data.slug = slugify(data.slug);
    if (table === "brands" && data.store !== undefined) data.own = Boolean(data.store); // campo antigo
    if (table === "models" && data.slug) data.slug = slugify(data.slug);
    // Ficha técnica: se o valor é número, guarda também em numeric (para o comparador)
    if (table === "specs" && data.value !== undefined && data.numeric == null) {
        const n = Number(String(data.value).replace(",", "."));
        data.numeric = Number.isFinite(n) ? n : null;
    }
    return data;
}

function slugify(text) {
    return String(text).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function list(table) {
    if (!FIELDS[table]) throw new HttpError(404, "Cadastro desconhecido.");
    const cat = await repo.catalog();
    return cat[table];
}

async function create(table, body, user) {
    return repo.create(table, readBody(table, body, false), user.id);
}

async function update(table, id, body, user) {
    const row = await repo.update(table, id, readBody(table, body, true), user.id);
    if (!row) throw new HttpError(404, "Registro não encontrado.");
    return row;
}

async function remove(table, id, user) {
    if (!FIELDS[table]) throw new HttpError(404, "Cadastro desconhecido.");
    const ok = await repo.remove(table, id, user.id);
    if (!ok) throw new HttpError(404, "Registro não encontrado.");
}

// Histórico com o nome de quem fez cada alteração
async function historico(limit) {
    const [lista, usuarios] = await Promise.all([repo.listAudit(limit), repo.listUsers()]);
    const nomes = new Map(usuarios.map(u => [u.id, u.name]));
    return lista.map(a => ({ ...a, userName: a.userId ? nomes.get(a.userId) || `#${a.userId}` : null }));
}

module.exports = { FIELDS, list, create, update, remove, historico };
