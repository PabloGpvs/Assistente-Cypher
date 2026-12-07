// Condições especiais de venda por público: PCD, táxi e aplicativo, empresa (CNPJ) ou outra.
// Todo mundo da loja consulta; gerente, diretor e ADMIN cadastram e editam (vai para o histórico).
// A condição aponta para o modelo (slug) e, se quiser, para uma versão (nome no catálogo): assim o
// preço de tabela e o desconto aparecem ao lado do preço especial, e "Usar na simulação" abre a
// calculadora com a versão certa.

const db = require("../../database/crm-repository");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");

const PUBLICOS = [
    { id: "PCD", rotulo: "PCD", descricao: "Pessoa com deficiência" },
    { id: "TAXI_APP", rotulo: "Táxi e aplicativo", descricao: "Taxistas e motoristas de aplicativo" },
    { id: "EMPRESA", rotulo: "Empresa (CNPJ)", descricao: "Compra por empresa ou frotista" },
    { id: "OUTRO", rotulo: "Outra condição", descricao: "Campanhas e públicos específicos" }
];
const ordemPublico = id => Math.max(PUBLICOS.findIndex(p => p.id === id), 0);

const gestor = user => ["ADMIN", "DIRETOR", "GERENTE"].includes(user?.role);

const texto = (v, max) => {
    const t = String(v ?? "").trim().slice(0, max);
    return t || null;
};

// Versões vendidas pela loja da requisição, para ligar a condição ao catálogo
async function versoesDaLoja() {
    const cat = await repo.catalog();
    const marcas = new Map(cat.brands.map(b => [b.id, b]));
    const modelos = cat.models.filter(m => marcas.get(m.brandId)?.own && m.soldInBrazil !== false);
    return modelos.map(m => ({
        slug: m.slug,
        marca: marcas.get(m.brandId).name,
        nome: `${marcas.get(m.brandId).name} ${m.name}`,
        versoes: cat.versions.filter(v => v.modelId === m.id)
            .map(v => ({ id: v.id, name: v.name, price: v.price ?? null, priceStatus: v.priceStatus }))
    }));
}

async function dados(body = {}, parcial = false) {
    const out = {};
    const tem = campo => body[campo] !== undefined;

    if (!parcial || tem("audience")) {
        if (!PUBLICOS.some(p => p.id === body.audience)) throw new HttpError(400, "Escolha o público da condição.");
        out.audience = body.audience;
    }
    if (!parcial || tem("title")) out.title = texto(body.title, 80);
    if (out.audience === "OUTRO" && !out.title) throw new HttpError(400, "Dê um nome para a condição (ex.: Produtor rural).");

    if (!parcial || tem("modelSlug") || tem("versionName")) {
        const slug = texto(body.modelSlug, 80);
        const nomeVersao = texto(body.versionName, 80);
        if (!slug) throw new HttpError(400, "Escolha o modelo da condição.");
        const modelo = (await versoesDaLoja()).find(m => m.slug === slug);
        if (!modelo) throw new HttpError(400, "Modelo não encontrado entre os vendidos pela loja.");
        if (nomeVersao && !modelo.versoes.some(v => v.name === nomeVersao)) throw new HttpError(400, "Versão não encontrada nesse modelo.");
        out.modelSlug = slug;
        out.versionName = nomeVersao;
    }
    if (!parcial || tem("price")) {
        if (body.price === "" || body.price == null) out.price = null;
        else {
            // número, ou texto no formato brasileiro (161.390 ou 161.390,50)
            const n = typeof body.price === "number" ? body.price : Number(String(body.price).replace(/[R$\s.]/g, "").replace(",", "."));
            if (!Number.isFinite(n) || n <= 0 || n > 50000000) throw new HttpError(400, "Preço especial inválido.");
            out.price = n;
        }
    }
    for (const [campo, max] of [["financing", 200], ["eligibility", 600], ["documents", 600], ["notes", 600], ["source", 400]]) {
        if (!parcial || tem(campo)) out[campo] = texto(body[campo], max);
    }
    if (!parcial || tem("validUntil")) {
        if (!body.validUntil) out.validUntil = null;
        else {
            const d = new Date(body.validUntil);
            if (Number.isNaN(d.getTime())) throw new HttpError(400, "Data de validade inválida.");
            out.validUntil = d.toISOString();
        }
    }
    if (!parcial || tem("confirmed")) out.confirmed = body.confirmed === true || body.confirmed === "true";
    return out;
}

// Condição com o veículo resolvido no catálogo atual
function montar(c, modelos) {
    const modelo = modelos.find(m => m.slug === c.modelSlug);
    const versao = modelo && c.versionName ? modelo.versoes.find(v => v.name === c.versionName) : null;
    // Sem versão escolhida: a mais barata do modelo serve de referência
    const referencia = versao || (modelo?.versoes.filter(v => v.price != null).sort((a, b) => a.price - b.price)[0]) || null;
    const tabela = referencia?.price ?? null;
    return {
        ...c,
        vehicle: modelo ? (versao ? `${modelo.marca} ${versao.name}` : modelo.nome) : c.modelSlug,
        versionId: referencia?.id ?? null,
        listPrice: tabela,
        discount: tabela != null && c.price != null && tabela > c.price ? tabela - c.price : null,
        expired: Boolean(c.validUntil && new Date(c.validUntil).getTime() < Date.now()),
        missing: Boolean(c.modelSlug && (!modelo || (c.versionName && !versao))) // saiu do catálogo
    };
}

async function listar(user) {
    const [lista, modelos] = await Promise.all([db.listar("conditions"), versoesDaLoja()]);
    const condicoes = lista.map(c => montar(c, modelos))
        .sort((a, b) => ordemPublico(a.audience) - ordemPublico(b.audience) || (a.price ?? 9e9) - (b.price ?? 9e9));
    return { publicos: PUBLICOS, condicoes, modelos, gestor: gestor(user) };
}

async function buscar(id) {
    const c = await db.buscar("conditions", Number(id));
    if (!c) throw new HttpError(404, "Condição não encontrada.");
    return c;
}

const SEM_VALOR = "Informe o preço especial ou a condição de financiamento.";

async function criar(body, user) {
    const novo = await dados(body);
    if (novo.price == null && !novo.financing) throw new HttpError(400, SEM_VALOR);
    const c = await db.criar("conditions", novo);
    await repo.audit(user.id, "condicoes", c.id, "CRIAR", null, c);
    return montar(c, await versoesDaLoja());
}

async function alterar(id, body, user) {
    const antes = await buscar(id);
    const novo = await dados({ ...body, audience: body.audience ?? antes.audience, title: body.title !== undefined ? body.title : antes.title }, true);
    const final = { ...antes, ...novo };
    if (final.price == null && !final.financing) throw new HttpError(400, SEM_VALOR);
    const c = await db.alterar("conditions", antes.id, novo);
    await repo.audit(user.id, "condicoes", c.id, "ALTERAR", antes, c);
    return montar(c, await versoesDaLoja());
}

async function excluir(id, user) {
    const antes = await buscar(id);
    await db.excluir("conditions", antes.id);
    await repo.audit(user.id, "condicoes", antes.id, "EXCLUIR", antes, null);
}

module.exports = { PUBLICOS, listar, criar, alterar, excluir };
