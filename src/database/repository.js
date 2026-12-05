// Camada de dados do Cypher.
//
// O catálogo de uma concessionária é pequeno (dezenas de modelos), então a
// leitura carrega tudo de uma vez e os módulos trabalham sobre um objeto em
// memória. Isso deixa busca, comparador e IA simples e rápidos.
//
// - Com banco (DATABASE_URL local ou TURSO_DATABASE_URL): lê e grava no SQLite via Prisma (cache de 15 s).
// - Sem banco: MODO DEMONSTRAÇÃO, usa a base inicial em memória.

const { buildFromSeed } = require("./seed-builder");
const { lojaAtual, PADRAO } = require("../modules/shared/lojas");

const USE_DB = require("./config").usaBanco();
const prisma = USE_DB ? require("./prisma") : null;

// Tabela do catálogo -> nome do delegate no Prisma
const DELEGATES = {
    sources: "source",
    brands: "brand",
    models: "vehicleModel",
    versions: "version",
    specs: "spec",
    arguments: "salesArgument",
    market: "marketEvent",
    documents: "document"
};

// Memória
const USER_DEFAULTS = () => ({ active: true, mustChangePassword: false, tokenVersion: 0, lastLoginAt: null });

let memory = null;

function memoryStore() {
    if (!memory) {
        memory = buildFromSeed();
        memory.users = [];
        memory.audit = [];
    }
    return memory;
}

function nextId(rows) {
    return rows.reduce((max, r) => Math.max(max, r.id || 0), 0) + 1;
}

// Banco
function plain(row) {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
        if (v && typeof v === "object" && typeof v.toNumber === "function") out[k] = v.toNumber();
        else if (v instanceof Date) out[k] = v.toISOString();
        else out[k] = v;
    }
    return out;
}

let cache = null;
let cacheAt = 0;
const CACHE_MS = 15000;

async function loadFromDb() {
    const tables = Object.keys(DELEGATES);
    const results = await Promise.all(tables.map(t => prisma[DELEGATES[t]].findMany({ orderBy: { id: "asc" } })));
    const competitors = await prisma.modelCompetitor.findMany();

    const catalog = { competitors };
    tables.forEach((t, i) => { catalog[t] = results[i].map(plain); });
    return catalog;
}

function invalidate() {
    cache = null;
}

// API
function modo() {
    return USE_DB ? "banco" : "demonstracao";
}

// Catálogo completo, como está no banco (ou na memória)
async function catalogoBase() {
    if (!USE_DB) return memoryStore();

    if (!cache || Date.now() - cacheAt > CACHE_MS) {
        cache = await loadFromDb();
        cacheAt = Date.now();
    }
    return cache;
}

// Catálogo visto pela loja da requisição:
// - "nossa marca" (brand.own) = marcas da loja (Brand.store). As marcas da outra loja do grupo
//   aparecem como concorrentes, como no mercado.
// - argumentos de venda: os da loja e os sem loja; os ligados a um modelo da outra loja ficam de fora.
// Fora de uma requisição com loja (scripts, página pública), vale o own gravado no banco.
function visaoDaLoja(base, loja) {
    if (!loja) return base;
    const brands = base.brands.map(b => ({ ...b, own: b.store ? b.store === loja : false }));
    const lojaDaMarca = new Map(base.brands.map(b => [b.id, b.store || null]));
    const lojaDoModelo = new Map(base.models.map(m => [m.id, lojaDaMarca.get(m.brandId)]));
    const args = base.arguments.filter(a => {
        if (a.store) return a.store === loja;
        const dona = a.modelId ? lojaDoModelo.get(a.modelId) : null;
        return !dona || dona === loja;
    });
    return { ...base, brands, arguments: args, loja };
}

async function catalog() {
    return visaoDaLoja(await catalogoBase(), lojaAtual());
}

async function findById(table, id) {
    const cat = await catalogoBase();
    return cat[table].find(r => r.id === id) || null;
}

async function audit(userId, entity, entityId, action, before, after) {
    const entry = { userId, entity, entityId, action, before: before || null, after: after || null };

    if (!USE_DB) {
        const store = memoryStore();
        store.audit.unshift({ id: nextId(store.audit), ...entry, createdAt: new Date().toISOString() });
        return;
    }
    await prisma.auditLog.create({ data: entry });
}

async function create(table, data, userId) {
    // Argumento criado pela tela de uma loja fica só naquela loja
    if (table === "arguments" && data.store === undefined && lojaAtual()) data = { ...data, store: lojaAtual() };
    let row;
    if (!USE_DB) {
        const rows = memoryStore()[table];
        row = { id: nextId(rows), ...data, updatedAt: new Date().toISOString() };
        rows.push(row);
    } else {
        row = plain(await prisma[DELEGATES[table]].create({ data }));
        invalidate();
    }
    await audit(userId, table, row.id, "CRIAR", null, row);
    return row;
}

async function update(table, id, data, userId) {
    const before = await findById(table, id);
    if (!before) return null;

    let row;
    if (!USE_DB) {
        const snapshot = { ...before };
        Object.assign(before, data, { updatedAt: new Date().toISOString() });
        await audit(userId, table, id, "ALTERAR", snapshot, { ...before });
        return before;
    }
    row = plain(await prisma[DELEGATES[table]].update({ where: { id }, data }));
    invalidate();
    await audit(userId, table, id, "ALTERAR", before, row);
    return row;
}

async function remove(table, id, userId) {
    const before = await findById(table, id);
    if (!before) return false;

    if (!USE_DB) {
        const rows = memoryStore()[table];
        rows.splice(rows.indexOf(before), 1);
    } else {
        await prisma[DELEGATES[table]].delete({ where: { id } });
        invalidate();
    }
    await audit(userId, table, id, "EXCLUIR", before, null);
    return true;
}

async function listAudit(limit = 100) {
    if (!USE_DB) return memoryStore().audit.slice(0, limit);
    const rows = await prisma.auditLog.findMany({ orderBy: { id: "desc" }, take: limit });
    return rows.map(plain);
}

// Usuários
async function findUserByEmail(email) {
    if (!USE_DB) return memoryStore().users.find(u => u.email === email) || null;
    return prisma.user.findUnique({ where: { email } });
}

async function findUserById(id) {
    if (!USE_DB) return memoryStore().users.find(u => u.id === id) || null;
    return prisma.user.findUnique({ where: { id } });
}

const stripUser = ({ passwordHash, tokenVersion, ...u }) => u;

async function listUsers() {
    if (!USE_DB) return memoryStore().users.map(u => stripUser({ store: null, ...u }));
    return (await prisma.user.findMany({ orderBy: { name: "asc" } })).map(u => stripUser(plain(u)));
}

// Equipe da loja da requisição: quem trabalha nela, os ADMIN e os DIRETOR (que acessam todas)
async function listUsersDaLoja() {
    const loja = lojaAtual();
    const todos = await listUsers();
    if (!loja) return todos;
    return todos.filter(u => u.role === "ADMIN" || u.role === "DIRETOR" || (u.store || PADRAO) === loja);
}

async function createUser({ name, email, passwordHash, role, store = null, mustChangePassword = false }) {
    if (!USE_DB) {
        const users = memoryStore().users;
        const now = new Date().toISOString();
        const user = { id: nextId(users), name, email, passwordHash, role, store, ...USER_DEFAULTS(), mustChangePassword, createdAt: now, updatedAt: now };
        users.push(user);
        return user;
    }
    return plain(await prisma.user.create({ data: { name, email, passwordHash, role, store, mustChangePassword } }));
}

// data: campos de User (name, email, role, store, active, passwordHash, mustChangePassword, lastLoginAt).
// bumpToken: invalida as sessões abertas do usuário.
async function updateUser(id, data, { bumpToken = false } = {}) {
    if (!USE_DB) {
        const user = memoryStore().users.find(u => u.id === id);
        if (!user) return null;
        Object.assign(user, data, { updatedAt: new Date().toISOString() });
        if (bumpToken) user.tokenVersion += 1;
        return user;
    }
    try {
        return plain(await prisma.user.update({
            where: { id },
            data: { ...data, ...(bumpToken ? { tokenVersion: { increment: 1 } } : {}) }
        }));
    } catch (error) {
        if (error.code === "P2025") return null;
        throw error;
    }
}

async function updateUserRole(id, role) {
    return updateUser(id, { role });
}

async function deleteUser(id) {
    if (!USE_DB) {
        const users = memoryStore().users;
        const i = users.findIndex(u => u.id === id);
        if (i < 0) return false;
        users.splice(i, 1);
        memoryStore().audit.forEach(a => { if (a.userId === id) a.userId = null; });
        return true;
    }
    await prisma.auditLog.updateMany({ where: { userId: id }, data: { userId: null } });
    await prisma.user.delete({ where: { id } });
    return true;
}

async function countUsers() {
    if (!USE_DB) return memoryStore().users.length;
    return prisma.user.count();
}

async function countActiveAdmins() {
    if (!USE_DB) return memoryStore().users.filter(u => u.role === "ADMIN" && u.active).length;
    return prisma.user.count({ where: { role: "ADMIN", active: true } });
}

module.exports = {
    modo, catalog, catalogoBase, findById, create, update, remove, listAudit, audit,
    findUserByEmail, findUserById, listUsers, listUsersDaLoja, createUser, updateUser, updateUserRole, deleteUser, countUsers, countActiveAdmins
};
