// Clientes: cadastro leve (nome e WhatsApp) com as simulações e o perfil do "Qual combina?".
// O Cypher é um assistente informativo: sem funil, agenda ou painel de vendas.
//
// Regra de acesso: o VENDEDOR vê e mexe só nos clientes dele.
// GERENTE, DIRETOR e ADMIN veem todos (da loja) e podem passar o cliente para outro vendedor.
// Quando o usuário não pode ver um registro, a resposta é 404 (não revela que existe).

const db = require("../../database/crm-repository");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");

const gestor = user => ["ADMIN", "DIRETOR", "GERENTE"].includes(user.role);

const texto = (v, max) => {
    const t = String(v ?? "").trim().slice(0, max);
    return t || null;
};

// Telefone só com dígitos, sem o 55 do Brasil: (11) 99999-0000 -> 11999990000
function telefone(v) {
    let d = String(v ?? "").replace(/\D/g, "");
    if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
    if (!d) return null;
    if (d.length < 10 || d.length > 11) throw new HttpError(400, "Telefone inválido: use DDD + número, ex.: (11) 99999-0000.");
    return d;
}

async function vendedoresMapa() {
    const users = await repo.listUsers();
    return new Map(users.map(u => [u.id, u]));
}

// Dono escolhido: vendedor sempre fica com o cliente; gestor pode atribuir (a alguém da mesma loja)
async function donoValido(pedido, user) {
    if (!gestor(user) || pedido == null || pedido === "") return user.id;
    const id = Number(pedido);
    const u = (await repo.listUsersDaLoja()).find(x => x.id === id);
    if (!u || u.active === false) throw new HttpError(400, "Vendedor responsável inválido.");
    return id;
}

// Quais donos o usuário pode consultar: vendedor = ele mesmo; gestor = um ou todos
function filtroDono(user, owner) {
    if (!gestor(user)) return user.id;
    if (owner === undefined || owner === null || owner === "" || owner === "todos") return null;
    if (owner === "eu") return user.id;
    const id = Number(owner);
    if (!Number.isInteger(id)) throw new HttpError(400, "Vendedor inválido.");
    return id;
}

async function clienteAcessivel(id, user) {
    const c = await db.buscar("customers", Number(id));
    if (!c || (!gestor(user) && c.ownerId !== user.id)) throw new HttpError(404, "Cliente não encontrado.");
    return c;
}

async function telefoneRepetido(phone, ignorarId) {
    if (!phone) return null;
    return (await db.listar("customers", { phone })).find(c => c.id !== ignorarId) || null;
}

const vencida = p => new Date(p.validUntil).getTime() < Date.now();
const resumoSimulacao = p => p && ({
    id: p.id, number: p.number, vehicle: p.vehicle, price: p.price, status: p.status, financed: p.financed,
    viewCount: p.viewCount, lastViewAt: p.lastViewAt, createdAt: p.createdAt, validUntil: p.validUntil, expired: vencida(p)
});

// Meta: quem pode ver os clientes de todos e para quem dá para passar o cliente
async function meta(user) {
    const users = await repo.listUsersDaLoja();
    return {
        gestor: gestor(user),
        vendedores: gestor(user)
            ? users.filter(u => u.active !== false).map(u => ({ id: u.id, name: u.name, role: u.role }))
            : [{ id: user.id, name: user.name, role: user.role }]
    };
}

// Lista: GET /api/customers?q=&owner=
async function lista(user, { q, owner } = {}) {
    const dono = filtroDono(user, owner);
    const [clientes, propostas, vendedores] = await Promise.all([db.listar("customers"), db.listar("proposals"), vendedoresMapa()]);
    const busca = String(q || "").trim().toLowerCase();
    const buscaFone = busca.replace(/\D/g, "");
    const porCliente = new Map();
    for (const p of propostas) if (p.customerId) (porCliente.get(p.customerId) || porCliente.set(p.customerId, []).get(p.customerId)).push(p);

    return clientes
        .filter(c => dono == null || c.ownerId === dono)
        .filter(c => !busca || c.name?.toLowerCase().includes(busca) || (buscaFone.length >= 4 && c.phone?.includes(buscaFone)))
        .map(c => {
            const sims = (porCliente.get(c.id) || []).sort((a, b) => b.id - a.id);
            const ultima = sims[0] || null;
            const atividade = [c.updatedAt, ultima?.createdAt, ultima?.lastViewAt].filter(Boolean).sort().pop();
            return {
                id: c.id, name: c.name, phone: c.phone, createdAt: c.createdAt, activityAt: atividade,
                owner: c.ownerId ? { id: c.ownerId, name: vendedores.get(c.ownerId)?.name || "—" } : null,
                suggestion: c.usageProfile?.suggestion?.name || null,
                simulations: sims.length,
                lastSimulation: resumoSimulacao(ultima)
            };
        })
        .sort((a, b) => (b.activityAt || "").localeCompare(a.activityAt || ""));
}

async function criarCliente(body = {}, user) {
    const name = texto(body.name, 80);
    if (!name) throw new HttpError(400, "Informe o nome do cliente.");
    const phone = telefone(body.phone);
    const ownerId = await donoValido(body.ownerId, user);

    const repetido = await telefoneRepetido(phone);
    if (repetido) {
        const vendedores = await vendedoresMapa();
        const meu = gestor(user) || repetido.ownerId === user.id;
        const quem = repetido.ownerId ? vendedores.get(repetido.ownerId)?.name : null;
        const erro = new HttpError(409, meu
            ? `Já existe um cliente com este telefone: ${repetido.name}.`
            : `Este telefone já é de um cliente atendido por ${quem || "outro vendedor"}. Fale com o gerente se precisar assumir o atendimento.`);
        erro.existente = meu ? repetido.id : null;
        throw erro;
    }
    return db.criar("customers", { name, phone, origin: "LOJA", ownerId });
}

async function detalhe(id, user) {
    const c = await clienteAcessivel(id, user);
    const [propostas, vendedores] = await Promise.all([db.listar("proposals", { customerId: c.id }), vendedoresMapa()]);
    return {
        id: c.id, name: c.name, phone: c.phone, ownerId: c.ownerId, createdAt: c.createdAt, updatedAt: c.updatedAt,
        usageProfile: c.usageProfile || null,
        owner: c.ownerId ? { id: c.ownerId, name: vendedores.get(c.ownerId)?.name || "Usuário removido" } : null,
        proposals: propostas.sort((a, b) => b.id - a.id).map(p => ({ ...resumoSimulacao(p), competitor: p.competitor, url: `/simulacao.html?c=${p.code}` }))
    };
}

async function editarCliente(id, body = {}, user) {
    const c = await clienteAcessivel(id, user);
    const dados = {};
    if (body.name !== undefined) {
        dados.name = texto(body.name, 80);
        if (!dados.name) throw new HttpError(400, "Informe o nome do cliente.");
    }
    if (body.phone !== undefined) {
        dados.phone = telefone(body.phone);
        if (dados.phone && await telefoneRepetido(dados.phone, c.id)) throw new HttpError(409, "Já existe outro cliente com este telefone.");
    }
    // Passar o cliente para outro vendedor: só gestor
    if (body.ownerId !== undefined && Number(body.ownerId) !== c.ownerId) {
        if (!gestor(user)) throw new HttpError(403, "Só o gerente pode passar o cliente para outro vendedor.");
        dados.ownerId = await donoValido(body.ownerId, user);
    }
    return db.alterar("customers", c.id, dados);
}

async function excluirCliente(id, user) {
    const c = await clienteAcessivel(id, user);
    await db.excluir("customers", c.id);
    await repo.audit(user.id, "clientes", c.id, "EXCLUIR", { name: c.name, phone: c.phone }, null);
}

// Perfil de uso ("Qual combina?"): guarda as respostas e o carro indicado no cadastro do cliente.
// versionId (opcional): o vendedor pode salvar uma das alternativas no lugar da principal.
async function salvarPerfil(customerId, body = {}, user) {
    const c = await clienteAcessivel(customerId, user);
    const rec = await require("../recomendacao/recomendacao.service").recomendar(body);
    const opcoes = [rec.main, ...rec.alternatives];
    const escolhida = body.versionId ? opcoes.find(v => v.versionId === Number(body.versionId)) : rec.main;
    if (!escolhida) throw new HttpError(400, "Escolha uma das versões indicadas.");

    const perfil = {
        answers: rec.answers, summary: rec.summary, type: escolhida.powertrain, typeLabel: escolhida.typeLabel || rec.typeLabel,
        suggestion: { versionId: escolhida.versionId, slug: escolhida.slug, name: escolhida.name },
        savedAt: new Date().toISOString(), savedBy: user.id
    };
    return db.alterar("customers", c.id, { usageProfile: perfil });
}

module.exports = {
    gestor, telefone, filtroDono, vendedoresMapa,
    meta, lista, criarCliente, detalhe, editarCliente, excluirCliente, salvarPerfil
};
