// Vendas: clientes, funil (oportunidades), agenda (tarefas) e linha do tempo.
//
// Regra de acesso: o VENDEDOR vê e mexe só nos clientes dele.
// GERENTE, DIRETOR e ADMIN veem todos e podem passar clientes de um vendedor para outro.
// Quando o usuário não pode ver um registro, a resposta é 404 (não revela que existe).

const db = require("../../database/crm-repository");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const C = require("./crm.constants");

const gestor = user => ["ADMIN", "DIRETOR", "GERENTE"].includes(user.role);
const DIA = 86400000;

// Validação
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

function email(v) {
    const t = texto(v, 120);
    if (t && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) throw new HttpError(400, "E-mail inválido.");
    return t ? t.toLowerCase() : null;
}

function dataHora(v, campo = "Data") {
    const d = new Date(v);
    if (!v || Number.isNaN(d.getTime())) throw new HttpError(400, `${campo} inválida.`);
    return d.toISOString();
}

function valor(v) {
    if (v === "" || v == null) return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 50000000) throw new HttpError(400, "Valor inválido.");
    return n;
}

function umDe(lista, v, campo) {
    if (!C.ids(lista).includes(v)) throw new HttpError(400, `${campo} inválido.`);
    return v;
}

// Apoio
async function vendedoresMapa() {
    const users = await repo.listUsers();
    return new Map(users.map(u => [u.id, u]));
}

async function modelosMapa() {
    const cat = await repo.catalog();
    const marcas = new Map(cat.brands.map(b => [b.id, b]));
    return new Map(cat.models.map(m => [m.slug, { slug: m.slug, name: m.name, brand: marcas.get(m.brandId)?.name || "", own: Boolean(marcas.get(m.brandId)?.own) }]));
}

const nomeModelo = (mapa, slug) => {
    const m = slug && mapa.get(slug);
    return m ? `${m.brand} ${m.name}`.trim() : null;
};

async function slugValido(slug) {
    const s = texto(slug, 80);
    if (!s) return null;
    if (!(await modelosMapa()).has(s)) throw new HttpError(400, "Modelo de interesse não encontrado.");
    return s;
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
const doDono = dono => row => dono == null || row.ownerId === dono;

async function clienteAcessivel(id, user) {
    const c = await db.buscar("customers", Number(id));
    if (!c || (!gestor(user) && c.ownerId !== user.id)) throw new HttpError(404, "Cliente não encontrado.");
    return c;
}

async function oportunidadeAcessivel(id, user) {
    const o = await db.buscar("opportunities", Number(id));
    if (!o || (!gestor(user) && o.ownerId !== user.id)) throw new HttpError(404, "Negociação não encontrada.");
    return o;
}

async function registrar(customerId, userId, kind, text) {
    if (!customerId) return null;
    return db.criar("events", { customerId, userId: userId || null, kind, text: String(text).slice(0, 500) });
}

// Avança a negociação automaticamente (nunca volta etapa e não mexe nas fechadas)
async function avancar(oportunidadeId, etapa, userId, motivo) {
    const o = oportunidadeId && await db.buscar("opportunities", oportunidadeId);
    if (!o || !C.ABERTAS.includes(o.stage) || C.ordemEtapa(etapa) <= C.ordemEtapa(o.stage)) return o;
    const nova = await db.alterar("opportunities", o.id, { stage: etapa, stageAt: new Date().toISOString() });
    await registrar(o.customerId, userId, "ETAPA", `Etapa: ${C.rotulo(C.ETAPAS, o.stage)} → ${C.rotulo(C.ETAPAS, etapa)}${motivo ? ` (${motivo})` : ""}`);
    return nova;
}

// Negociação aberta mais recente do cliente (ou a mais recente, se todas fechadas)
function principal(opps) {
    const ord = [...opps].sort((a, b) => b.id - a.id);
    return ord.find(o => C.ABERTAS.includes(o.stage)) || ord[0] || null;
}

// Meta
async function meta(user) {
    const users = await repo.listUsersDaLoja();
    const modelos = [...(await modelosMapa()).values()].filter(m => m.own).map(m => ({ slug: m.slug, name: `${m.brand} ${m.name}` }));
    const cat = await repo.catalog();
    const vendidos = new Set(cat.models.filter(m => m.soldInBrazil !== false).map(m => m.slug));
    return {
        marca: cat.brands.filter(b => b.own).map(b => b.name).join(" / "),
        etapas: C.ETAPAS, abertas: C.ABERTAS, origens: C.ORIGENS, motivosPerda: C.MOTIVOS_PERDA, tiposTarefa: C.TIPOS_TAREFA,
        modelos: modelos.filter(m => vendidos.has(m.slug)),
        gestor: gestor(user),
        vendedores: gestor(user)
            ? users.filter(u => u.active !== false).map(u => ({ id: u.id, name: u.name, role: u.role }))
            : [{ id: user.id, name: user.name, role: user.role }]
    };
}

// Funil
async function funil(user, { owner, q, dias } = {}) {
    const dono = filtroDono(user, owner);
    const [opps, clientes, tarefas, propostas, vendedores, modelos] = await Promise.all([
        db.listar("opportunities"), db.listar("customers"), db.listar("tasks", { doneAt: null }), db.listar("proposals"),
        vendedoresMapa(), modelosMapa()
    ]);
    const porCliente = new Map(clientes.map(c => [c.id, c]));
    const busca = String(q || "").trim().toLowerCase();
    const buscaFone = busca.replace(/\D/g, "");
    const limiteFechadas = Date.now() - (Number(dias) > 0 ? Number(dias) : 30) * DIA;
    const agora = Date.now();

    return opps
        .filter(doDono(dono))
        .filter(o => C.ABERTAS.includes(o.stage) || new Date(o.closedAt || o.updatedAt).getTime() >= limiteFechadas)
        .map(o => {
            const c = porCliente.get(o.customerId) || {};
            const pendentes = tarefas.filter(t => t.opportunityId === o.id || (!t.opportunityId && t.customerId === o.customerId))
                .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
            const props = propostas.filter(p => p.opportunityId === o.id).sort((a, b) => b.id - a.id);
            const proxima = pendentes[0] || null;
            return {
                id: o.id, stage: o.stage, stageAt: o.stageAt, value: o.value, modelSlug: o.modelSlug,
                modelName: nomeModelo(modelos, o.modelSlug), createdAt: o.createdAt, closedAt: o.closedAt, lostReason: o.lostReason,
                customer: { id: c.id, name: c.name, phone: c.phone, origin: c.origin },
                owner: o.ownerId ? { id: o.ownerId, name: vendedores.get(o.ownerId)?.name || "—" } : null,
                nextTask: proxima && { id: proxima.id, kind: proxima.kind, title: proxima.title, dueAt: proxima.dueAt },
                overdue: Boolean(proxima && new Date(proxima.dueAt).getTime() < agora),
                proposals: { count: props.length, viewed: props.some(p => p.viewCount > 0), status: props[0]?.status || null, price: props[0]?.price ?? null },
                daysInStage: Math.floor((agora - new Date(o.stageAt).getTime()) / DIA)
            };
        })
        .filter(o => !busca || o.customer.name?.toLowerCase().includes(busca) || (buscaFone.length >= 4 && o.customer.phone?.includes(buscaFone)) || o.modelName?.toLowerCase().includes(busca))
        .sort((a, b) => (b.stageAt || "").localeCompare(a.stageAt || ""));
}

// Clientes
async function dadosCliente(body) {
    if (body.name !== undefined && !texto(body.name, 80)) throw new HttpError(400, "Informe o nome do cliente.");
    const out = {};
    if (body.name !== undefined) out.name = texto(body.name, 80);
    if (body.phone !== undefined) out.phone = telefone(body.phone);
    if (body.email !== undefined) out.email = email(body.email);
    if (body.city !== undefined) out.city = texto(body.city, 60);
    if (body.origin !== undefined) out.origin = umDe(C.ORIGENS, body.origin || "LOJA", "Origem");
    if (body.currentCar !== undefined) out.currentCar = texto(body.currentCar, 80);
    if (body.notes !== undefined) out.notes = texto(body.notes, 1000);
    return out;
}

async function telefoneRepetido(phone, ignorarId) {
    if (!phone) return null;
    const outro = (await db.listar("customers", { phone })).find(c => c.id !== ignorarId);
    return outro || null;
}

async function criarCliente(body = {}, user) {
    if (!texto(body.name, 80)) throw new HttpError(400, "Informe o nome do cliente.");
    const dados = await dadosCliente({ origin: "LOJA", ...body });
    const ownerId = await donoValido(body.ownerId, user);
    const modelSlug = await slugValido(body.modelSlug);

    const repetido = await telefoneRepetido(dados.phone);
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

    const cliente = await db.criar("customers", { ...dados, ownerId });
    const etapa = body.stage && C.ABERTAS.includes(body.stage) ? body.stage : "NOVO";
    const opp = await db.criar("opportunities", { customerId: cliente.id, ownerId, modelSlug, stage: etapa, value: valor(body.value) });
    await registrar(cliente.id, user.id, "CADASTRO", `Cliente cadastrado${modelSlug ? ` com interesse no ${nomeModelo(await modelosMapa(), modelSlug)}` : ""}.`);

    if (body.task && body.task.dueAt) {
        await criarTarefa({ ...body.task, customerId: cliente.id, opportunityId: opp.id }, user);
    }
    return { ...cliente, opportunityId: opp.id };
}

async function detalhe(id, user) {
    const c = await clienteAcessivel(id, user);
    const [opps, tarefas, propostas, eventos, vendedores, modelos] = await Promise.all([
        db.listar("opportunities", { customerId: c.id }), db.listar("tasks", { customerId: c.id }),
        db.listar("proposals", { customerId: c.id }), db.listar("events", { customerId: c.id }),
        vendedoresMapa(), modelosMapa()
    ]);
    const nome = uid => uid ? vendedores.get(uid)?.name || "Usuário removido" : null;
    return {
        ...c,
        owner: c.ownerId ? { id: c.ownerId, name: nome(c.ownerId) } : null,
        opportunities: opps.sort((a, b) => b.id - a.id).map(o => ({ ...o, modelName: nomeModelo(modelos, o.modelSlug), ownerName: nome(o.ownerId) })),
        tasks: tarefas.sort((a, b) => (a.doneAt ? 1 : 0) - (b.doneAt ? 1 : 0) || a.dueAt.localeCompare(b.dueAt)),
        proposals: propostas.sort((a, b) => b.id - a.id).map(p => ({ ...p, url: `/simulacao.html?c=${p.code}`, token: undefined, code: undefined, expired: new Date(p.validUntil).getTime() < Date.now() })),
        events: eventos.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id).slice(0, 200).map(ev => ({ ...ev, userName: nome(ev.userId) }))
    };
}

async function editarCliente(id, body = {}, user) {
    const c = await clienteAcessivel(id, user);
    const dados = await dadosCliente(body);
    if (dados.phone && await telefoneRepetido(dados.phone, c.id)) throw new HttpError(409, "Já existe outro cliente com este telefone.");

    // Trocar o vendedor responsável: só gestor; leva junto negociações abertas e tarefas pendentes
    if (body.ownerId !== undefined && Number(body.ownerId) !== c.ownerId) {
        if (!gestor(user)) throw new HttpError(403, "Só o gerente pode passar o cliente para outro vendedor.");
        const novo = await donoValido(body.ownerId, user);
        dados.ownerId = novo;
        const opps = await db.listar("opportunities", { customerId: c.id });
        for (const o of opps.filter(o => C.ABERTAS.includes(o.stage))) await db.alterar("opportunities", o.id, { ownerId: novo });
        await db.alterarVarios("tasks", { customerId: c.id, doneAt: null }, { ownerId: novo });
        const vendedores = await vendedoresMapa();
        await registrar(c.id, user.id, "NOTA", `Atendimento passado de ${vendedores.get(c.ownerId)?.name || "ninguém"} para ${vendedores.get(novo)?.name}.`);
    }
    return db.alterar("customers", c.id, dados);
}

async function excluirCliente(id, user) {
    const c = await clienteAcessivel(id, user);
    await db.excluir("customers", c.id);
    await repo.audit(user.id, "clientes", c.id, "EXCLUIR", { name: c.name, phone: c.phone }, null);
}

// Negociações
async function novaOportunidade(customerId, body = {}, user) {
    const c = await clienteAcessivel(customerId, user);
    const modelSlug = await slugValido(body.modelSlug);
    const ownerId = c.ownerId || user.id;
    const opp = await db.criar("opportunities", { customerId: c.id, ownerId, modelSlug, stage: "NOVO", value: valor(body.value) });
    await registrar(c.id, user.id, "ETAPA", `Nova negociação${modelSlug ? `: ${nomeModelo(await modelosMapa(), modelSlug)}` : ""}.`);
    return opp;
}

async function alterarOportunidade(id, body = {}, user) {
    const o = await oportunidadeAcessivel(id, user);
    const dados = {};
    const modelos = await modelosMapa();
    if (body.modelSlug !== undefined) dados.modelSlug = await slugValido(body.modelSlug);
    if (body.value !== undefined) dados.value = valor(body.value);

    if (body.stage !== undefined && body.stage !== o.stage) {
        const etapa = umDe(C.ETAPAS, body.stage, "Etapa");
        dados.stage = etapa;
        dados.stageAt = new Date().toISOString();
        if (etapa === "PERDIDO") {
            dados.lostReason = umDe(C.MOTIVOS_PERDA, body.lostReason, "Motivo da perda");
            dados.lostTo = texto(body.lostTo, 80);
            dados.lostNote = texto(body.lostNote, 300);
            dados.closedAt = dados.stageAt;
        } else if (etapa === "GANHO") {
            dados.closedAt = dados.stageAt;
            dados.lostReason = dados.lostTo = dados.lostNote = null;
        } else {
            dados.closedAt = dados.lostReason = dados.lostTo = dados.lostNote = null; // reaberta
        }
        let txt = `Etapa: ${C.rotulo(C.ETAPAS, o.stage)} → ${C.rotulo(C.ETAPAS, etapa)}`;
        if (etapa === "PERDIDO") txt += ` · ${C.rotulo(C.MOTIVOS_PERDA, dados.lostReason)}${dados.lostTo ? ` (${dados.lostTo})` : ""}${dados.lostNote ? `: ${dados.lostNote}` : ""}`;
        if (etapa === "GANHO") txt += ` · ${nomeModelo(modelos, dados.modelSlug ?? o.modelSlug) || "venda"}${(dados.value ?? o.value) ? ` por ${brl(dados.value ?? o.value)}` : ""}`;
        await registrar(o.customerId, user.id, "ETAPA", txt);

        // Perdida: os lembretes pendentes dessa negociação deixam de valer
        if (etapa === "PERDIDO") await db.alterarVarios("tasks", { opportunityId: o.id, doneAt: null }, { doneAt: new Date().toISOString() });
    }
    return db.alterar("opportunities", o.id, dados);
}

const brl = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

async function excluirOportunidade(id, user) {
    const o = await oportunidadeAcessivel(id, user);
    const todas = await db.listar("opportunities", { customerId: o.customerId });
    if (todas.length <= 1) throw new HttpError(400, "O cliente precisa ter ao menos uma negociação. Para remover tudo, exclua o cliente.");
    await db.excluir("opportunities", o.id);
    await registrar(o.customerId, user.id, "NOTA", "Negociação removida.");
}

// Linha do tempo
async function novoEvento(customerId, body = {}, user) {
    const c = await clienteAcessivel(customerId, user);
    const kind = ["MENSAGEM", "VISITA"].includes(body.kind) ? body.kind : "NOTA";
    const text = texto(body.text, 500) || (kind === "VISITA" ? "Chegou na loja." : null);
    if (!text) throw new HttpError(400, "Escreva a anotação.");
    const ev = await registrar(c.id, user.id, kind, text);
    // Chegou na loja (ficha de chegada): a visita marcada para hoje fica feita e o cliente novo passa para "Em contato"
    if (kind === "VISITA") {
        const fimDoDia = Date.now() + DIA;
        const visitas = (await db.listar("tasks", { customerId: c.id, doneAt: null }))
            .filter(t => t.kind === "VISITA" && new Date(t.dueAt).getTime() <= fimDoDia);
        for (const t of visitas) await db.alterar("tasks", t.id, { doneAt: new Date().toISOString() });
        const opp = principal(await db.listar("opportunities", { customerId: c.id }));
        if (opp?.stage === "NOVO") await avancar(opp.id, "CONTATO", user.id, "visitou a loja");
    }
    // Mandou mensagem para um cliente novo: a negociação passa para "Em contato"
    if (kind === "MENSAGEM") {
        const opp = principal(await db.listar("opportunities", { customerId: c.id }));
        if (opp?.stage === "NOVO") await avancar(opp.id, "CONTATO", user.id);
    }
    return ev;
}

// Perfil de uso ("Qual combina?"): guarda as respostas e o carro indicado na ficha do cliente.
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
    const salvo = await db.alterar("customers", c.id, { usageProfile: perfil });
    await registrar(c.id, user.id, "PERFIL", `Perfil de uso: ${rec.summary}. Indicado: ${escolhida.name} (${perfil.typeLabel}).`);

    // Negociação aberta ainda sem modelo de interesse: fica com o modelo indicado
    const opp = principal(await db.listar("opportunities", { customerId: c.id }));
    if (opp && C.ABERTAS.includes(opp.stage) && !opp.modelSlug && (await modelosMapa()).get(escolhida.slug)?.own) {
        await db.alterar("opportunities", opp.id, { modelSlug: escolhida.slug });
    }
    return salvo;
}

// Tarefas
async function criarTarefa(body = {}, user) {
    const c = await clienteAcessivel(body.customerId, user);
    const kind = umDe(C.TIPOS_TAREFA, body.kind || "LIGAR", "Tipo de tarefa");
    const opps = await db.listar("opportunities", { customerId: c.id });
    let opportunityId = body.opportunityId ? Number(body.opportunityId) : principal(opps)?.id || null;
    if (opportunityId && !opps.some(o => o.id === opportunityId)) throw new HttpError(400, "Negociação inválida para este cliente.");
    const padrao = { LIGAR: "Ligar para o cliente", WHATSAPP: "Mandar mensagem", TEST_DRIVE: "Test drive", VISITA: "Visita na loja", OUTRO: "Retorno" }[kind];

    const tarefa = await db.criar("tasks", {
        customerId: c.id, opportunityId, ownerId: c.ownerId || user.id, kind,
        title: texto(body.title, 120) || padrao, dueAt: dataHora(body.dueAt, "Data do lembrete"), notes: texto(body.notes, 500)
    });
    await registrar(c.id, user.id, "TAREFA", `Agendado: ${tarefa.title} em ${dataBR(tarefa.dueAt)}.`);
    if (kind === "TEST_DRIVE") await avancar(opportunityId, "TEST_DRIVE", user.id, "test drive agendado");
    return tarefa;
}

// Data e hora no fuso de Brasília para a linha do tempo
const dataBR = iso => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

async function tarefaAcessivel(id, user) {
    const t = await db.buscar("tasks", Number(id));
    if (!t || (!gestor(user) && t.ownerId !== user.id)) throw new HttpError(404, "Tarefa não encontrada.");
    return t;
}

async function alterarTarefa(id, body = {}, user) {
    const t = await tarefaAcessivel(id, user);
    const dados = {};
    if (body.title !== undefined) dados.title = texto(body.title, 120) || t.title;
    if (body.notes !== undefined) dados.notes = texto(body.notes, 500);
    if (body.dueAt !== undefined) dados.dueAt = dataHora(body.dueAt, "Data do lembrete");
    if (body.kind !== undefined) dados.kind = umDe(C.TIPOS_TAREFA, body.kind, "Tipo de tarefa");

    if (body.done === true && !t.doneAt) {
        dados.doneAt = new Date().toISOString();
        await registrar(t.customerId, user.id, "TAREFA", `Feito: ${t.title}${body.result ? ` · ${texto(body.result, 300)}` : ""}`);
        // Primeira ligação/mensagem feita: "Novo" vira "Em contato"
        if (["LIGAR", "WHATSAPP", "VISITA"].includes(t.kind)) await avancar(t.opportunityId, "CONTATO", user.id);
    } else if (body.done === false && t.doneAt) {
        dados.doneAt = null;
    } else if (dados.dueAt && dados.dueAt !== t.dueAt) {
        await registrar(t.customerId, user.id, "TAREFA", `Reagendado: ${t.title} para ${dataBR(dados.dueAt)}.`);
    }
    return db.alterar("tasks", t.id, dados);
}

async function excluirTarefa(id, user) {
    const t = await tarefaAcessivel(id, user);
    await db.excluir("tasks", t.id);
}

// Agenda ("Hoje")
// As tarefas vêm com data/hora; a tela agrupa em atrasadas, hoje e próximos dias
// no fuso do aparelho do vendedor.
async function agenda(user, { owner } = {}) {
    const dono = gestor(user) && (owner === undefined || owner === "") ? user.id : filtroDono(user, owner);
    const [tarefas, clientes, opps, propostas, vendedores, modelos] = await Promise.all([
        db.listar("tasks", { doneAt: null }), db.listar("customers"), db.listar("opportunities"), db.listar("proposals"),
        vendedoresMapa(), modelosMapa()
    ]);
    const cli = new Map(clientes.map(c => [c.id, c]));
    const oppMap = new Map(opps.map(o => [o.id, o]));
    const agora = Date.now();
    const ate = agora + 30 * DIA;
    const resumoCliente = id => { const c = cli.get(id); return c ? { id: c.id, name: c.name, phone: c.phone } : null; };
    const modeloDe = oid => nomeModelo(modelos, oppMap.get(oid)?.modelSlug);

    const pendentes = tarefas.filter(doDono(dono)).filter(t => new Date(t.dueAt).getTime() <= ate)
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .map(t => ({ ...t, customer: resumoCliente(t.customerId), modelName: modeloDe(t.opportunityId), ownerName: vendedores.get(t.ownerId)?.name || null }));

    const ativas = propostas.filter(doDono(dono)).filter(p => ["ENVIADA", "INTERESSE"].includes(p.status) && new Date(p.validUntil).getTime() > agora);
    const prop = p => ({
        id: p.id, number: p.number, vehicle: p.vehicle, price: p.price, status: p.status, validUntil: p.validUntil,
        viewCount: p.viewCount, lastViewAt: p.lastViewAt, url: `/simulacao.html?c=${p.code}`,
        customer: resumoCliente(p.customerId) || { id: null, name: p.clientName, phone: p.clientPhone }
    });

    // Negociação aberta sem nenhum lembrete pendente e parada há 2 dias ou mais
    const comTarefa = new Set(tarefas.map(t => t.opportunityId).filter(Boolean));
    const clienteComTarefa = new Set(tarefas.filter(t => !t.opportunityId).map(t => t.customerId));
    const paradas = opps.filter(doDono(dono))
        .filter(o => C.ABERTAS.includes(o.stage) && !comTarefa.has(o.id) && !clienteComTarefa.has(o.customerId))
        .filter(o => agora - new Date(o.stageAt).getTime() >= 2 * DIA)
        .sort((a, b) => a.stageAt.localeCompare(b.stageAt))
        .slice(0, 30)
        .map(o => ({ id: o.id, stage: o.stage, stageAt: o.stageAt, modelName: nomeModelo(modelos, o.modelSlug), customer: resumoCliente(o.customerId), daysInStage: Math.floor((agora - new Date(o.stageAt).getTime()) / DIA) }));

    return {
        tarefas: pendentes,
        interesse: ativas.filter(p => p.status === "INTERESSE").map(prop),
        abertasRecentes: ativas.filter(p => p.status === "ENVIADA" && p.lastViewAt && agora - new Date(p.lastViewAt).getTime() <= 3 * DIA)
            .sort((a, b) => b.lastViewAt.localeCompare(a.lastViewAt)).map(prop),
        vencendo: ativas.filter(p => new Date(p.validUntil).getTime() - agora <= 2 * DIA).sort((a, b) => a.validUntil.localeCompare(b.validUntil)).map(prop),
        paradas
    };
}

module.exports = {
    gestor, telefone, registrar, avancar, principal, filtroDono, modelosMapa, vendedoresMapa, nomeModelo,
    meta, funil, criarCliente, detalhe, editarCliente, excluirCliente,
    novaOportunidade, alterarOportunidade, excluirOportunidade, novoEvento, salvarPerfil,
    criarTarefa, alterarTarefa, excluirTarefa, agenda
};
