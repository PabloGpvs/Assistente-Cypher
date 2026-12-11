// Propostas para o cliente.
// A proposta não fica no banco: os dados vão dentro de um link assinado
// (JWT com segredo próprio). Ninguém consegue alterar valores no link sem
// invalidar a assinatura, e ele expira junto com a validade da proposta.

const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { JWT_SECRET } = require("../auth/auth.service");
const { versionFull, modelSummary } = require("../vehicles/vehicle.service");
const { compare } = require("../comparator/comparator.service");
const db = require("../../database/crm-repository");
const crm = require("../crm/crm.service");
const CustoUso = require("../shared/custo-uso");
const { lojaAtual, dadosDaLoja, PADRAO } = require("../shared/lojas");

// Segredo separado do login: um token de login não vale como proposta e vice-versa
const SEGREDO = `${JWT_SECRET}:proposta`;
const AUDIENCIA = "proposta-cypher";

const texto = (v, max) => String(v ?? "").trim().slice(0, max);
const soDigitos = (v, max = 15) => String(v ?? "").replace(/\D/g, "").slice(0, max);
const numero = v => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

// Tabela Price: parcela = PV * i / (1 - (1+i)^-n)
function parcela(valor, taxaMes, meses) {
    const i = taxaMes / 100;
    return i === 0 ? valor / meses : valor * i / (1 - Math.pow(1 + i, -meses));
}

function calcularFinanciamento(preco, f) {
    if (!f) return null;
    const usado = Math.max(numero(f.usado) || 0, 0);
    const entrada = Math.max(numero(f.entrada) || 0, 0);
    const taxa = numero(f.taxa);
    const prazo = Math.round(numero(f.prazo) || 0);
    if (taxa == null || taxa < 0 || taxa > 10) throw new HttpError(400, "Taxa de juros inválida (de 0 a 10% ao mês).");
    if (prazo < 1 || prazo > 120) throw new HttpError(400, "Prazo inválido (de 1 a 120 meses).");
    const financiado = Math.max(preco - usado - entrada, 0);
    const p = parcela(financiado, taxa, prazo);
    return {
        usado, entrada, taxa, prazo,
        financiado: Math.round(financiado),
        parcela: Math.round(p * 100) / 100,
        totalParcelas: Math.round(p * prazo)
    };
}

function destaques(versao) {
    const v = k => versao.specs.find(s => s.key === k);
    const lista = [
        [v("autonomia_inmetro") || v("autonomia_wltp"), v("autonomia_inmetro") ? "de autonomia elétrica (Inmetro)" : "de autonomia elétrica (WLTP)"],
        [v("autonomia_total_wltp") || v("autonomia_total_nedc"), "de autonomia total com o gerador"],
        [v("potencia_cv"), "de potência"],
        [v("bateria_kwh"), "de bateria"],
        [v("porta_malas_l"), "de porta-malas"]
    ];
    return lista.filter(([s]) => s).slice(0, 4).map(([s, rotulo]) => ({ valor: s.value, unidade: s.unit || "", rotulo }));
}

// Temas de cada loja (os mesmos do site e do Copiloto). A simulação guarda o tema de quem gerou.
const VISUAIS = { leapmotor: ["carbono", "escuro", "claro", "limao", "bronze"], "omoda-jaecoo": ["grafite", "prata", "vermelho", "azul", "menta"] };
const visualValido = (loja, v) => (VISUAIS[loja] || []).includes(v) ? v : null;

async function criar(body, usuario) {
    const versionId = Number(body?.versionId);
    const cliente = texto(body?.clientName, 80);
    if (!cliente) throw new HttpError(400, "Informe o nome do cliente.");
    const dias = Math.round(numero(body?.validityDays) || 7);
    if (dias < 1 || dias > 30) throw new HttpError(400, "Validade de 1 a 30 dias.");

    const cat = await repo.catalog();
    const versao = cat.versions.find(v => v.id === versionId);
    if (!versao) throw new HttpError(404, "Versão não encontrada.");
    const modelo = cat.models.find(m => m.id === versao.modelId);
    const resumo = modelSummary(cat, modelo);
    if (!resumo.brand?.own) throw new HttpError(400, "A simulação é só para veículos da nossa marca.");
    if (!resumo.soldInBrazil) throw new HttpError(400, `O ${resumo.name} não é vendido no Brasil: ele fica no sistema só como referência.`);
    const completa = versionFull(cat, versao);

    const precoTabela = versao.price == null ? null : Number(versao.price);
    const preco = numero(body?.price) ?? precoTabela;
    if (preco == null || preco <= 0) throw new HttpError(400, "Informe o preço do veículo.");

    // Diferenciais contra um concorrente (opcional)
    let comparativo = null;
    const rivalId = Number(body?.competitorVersionId);
    if (rivalId) {
        const c = await compare([versionId, rivalId]);
        const [nosso, rival] = c.columns;
        if (rival.own) throw new HttpError(400, "Escolha um concorrente de outra marca.");
        // Cada vantagem com os números lado a lado: "Bateria: 69,9 kWh contra 60,5 kWh"
        const fmt = (cel, unidade) => {
            const n = typeof cel.numeric === "number" ? cel.numeric.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : cel.value;
            return `${n}${unidade ? " " + unidade : ""}`;
        };
        // Preço: o valor da proposta (com desconto) contra a oferta que o cliente
        // recebeu do concorrente, se informada; senão, contra a tabela dele
        const vantagens = [];
        const precoRival = numero(body?.competitorPrice) ?? (rival.price == null ? null : Number(rival.price));
        const brl = n => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
        if (precoRival != null && preco < precoRival) vantagens.push(`Preço: ${brl(preco)}, ${brl(precoRival - preco)} a menos que o ${rival.versionName}`);
        for (const linha of c.groups.flatMap(g => g.rows)) {
            const [a, b] = linha.cells;
            if (a?.best && b && linha.key !== "reais_por_km") vantagens.push(`${linha.label}: ${fmt(a, linha.unit)} contra ${fmt(b, linha.unit)}`);
        }
        comparativo = { concorrente: `${rival.brand} ${rival.versionName}`, vantagens: vantagens.slice(0, 6) };
    }

    const agora = new Date();
    const validade = new Date(agora.getTime() + dias * 86400000);
    const dados = {
        n: `${agora.toISOString().slice(2, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        loja: lojaAtual() || PADRAO, // a página do cliente usa o visual da loja
        vis: visualValido(lojaAtual() || PADRAO, body?.visual), // tema de quem gerou (cores da página do cliente)
        criadaEm: agora.toISOString(),
        validaAte: validade.toISOString(),
        cliente: { nome: cliente, telefone: soDigitos(body?.clientPhone) || null },
        veiculo: {
            marca: resumo.brand.name, modelo: resumo.name, versao: versao.name, slug: resumo.slug,
            ano: versao.modelYear || null, motor: completa.powertrain, foto: resumo.photo || null,
            tipo: resumo.bodyType, cor: resumo.color || null, slogan: resumo.tagline || null,
            destaques: destaques(completa)
        },
        preco: { tabela: precoTabela, proposta: preco, status: versao.priceStatus },
        financiamento: body?.financing ? calcularFinanciamento(preco, body.financing) : null,
        comparativo,
        economia: body?.economia ? economiaDaProposta(body.economia, completa) : null,
        observacao: texto(body?.note, 300) || null,
        vendedor: { nome: usuario.name, email: usuario.email, telefone: soDigitos(body?.sellerPhone) || null }
    };

    // Número único (o sufixo é aleatório; em caso raro de repetição, sorteia de novo)
    while (await db.buscarPor("proposals", "number", dados.n)) {
        dados.n = `${dados.n.slice(0, 6)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    }

    // Liga a simulação ao cliente (cria o cliente se ainda não existe)
    const vinculo = await vincularCliente(body, usuario, { nome: cliente, telefone: dados.cliente.telefone });

    const token = jwt.sign(dados, SEGREDO, { audience: AUDIENCIA, expiresIn: `${dias}d` });
    const veiculo = `${resumo.brand.name} ${versao.name.startsWith(resumo.name) ? versao.name : `${resumo.name} ${versao.name}`}`;
    const code = crypto.randomBytes(9).toString("base64url"); // 12 caracteres, impossível de adivinhar
    const registro = await db.criar("proposals", {
        number: dados.n, code, token, customerId: vinculo.customerId, ownerId: usuario.id,
        clientName: cliente, clientPhone: dados.cliente.telefone, versionId: versao.id, modelSlug: resumo.slug,
        vehicle: veiculo, price: preco, listPrice: precoTabela, financed: Boolean(dados.financiamento),
        competitor: comparativo?.concorrente || null, validUntil: dados.validaAte
    });
    return { token, code, url: `/simulacao.html?c=${code}`, proposta: dados, id: registro.id, customerId: vinculo.customerId, novoCliente: vinculo.novo };
}

const brl = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

// Economia estimada contra o carro atual do cliente (vem da aba Custo de uso da calculadora).
// Elétrico ou Ultra-Híbrido é decidido pela ficha da versão, não pelo que a tela mandou.
function economiaDaProposta(e, versao) {
    const ficha = CustoUso.sugestaoDaFicha(versao.specs || [], e.kmMes);
    const r = CustoUso.calcular({
        ...e,
        reev: ficha.reev,
        consumo: e.consumo ?? ficha.consumo,
        kmlGerador: e.kmlGerador ?? ficha.kmlGerador,
        pctEletrico: ficha.reev ? (e.pctEletrico ?? ficha.pctEletrico) : 100
    });
    if (r.entrada.kmMes <= 0) throw new HttpError(400, "Informe a quilometragem por mês para calcular a economia.");
    const i = r.entrada;
    return {
        kmMes: i.kmMes, reev: i.reev, pctEletrico: i.pctEletrico, pctCasa: i.pctCasa,
        combustivel: i.combustivel, kmlAtual: i.kmlAtual,
        precoCombustivel: i.combustivel === "ETANOL" ? i.precoEtanol : i.precoGasolina,
        tarifaCasa: i.tarifaCasa, tarifaRua: i.tarifaRua,
        novoMes: r.novoMes, atualMes: r.atualMes, economiaMes: r.economiaMes, economiaAno: r.economiaAno,
        economia5Anos: r.economia5Anos, kmNovo: r.kmNovo, kmAtual: r.kmAtual, reducaoPct: r.reducaoPct
    };
}

// Cliente da simulação: o informado (customerId), o que já tem este telefone, ou um novo.
async function vincularCliente(body, usuario, { nome, telefone }) {
    const gestor = crm.gestor(usuario);
    if (body?.customerId) {
        const cliente = await db.buscar("customers", Number(body.customerId));
        if (!cliente || (!gestor && cliente.ownerId !== usuario.id)) throw new HttpError(404, "Cliente não encontrado.");
        return { customerId: cliente.id, novo: false };
    }
    let fone = null;
    try { fone = crm.telefone(telefone); } catch { /* telefone fora do padrão: guarda sem telefone */ }
    const achado = fone && (await db.listar("customers", { phone: fone }))[0];
    if (achado) {
        // Telefone de cliente de outro vendedor: a simulação sai, mas sem mexer no cliente dele
        if (!gestor && achado.ownerId !== usuario.id) return { customerId: null, novo: false };
        return { customerId: achado.id, novo: false };
    }
    const cliente = await db.criar("customers", { name: nome, phone: fone, origin: "LOJA", ownerId: usuario.id });
    return { customerId: cliente.id, novo: true };
}

// O link aceita o código curto (?c=) ou o token completo (?t=, links antigos)
async function resolver(chave) {
    const t = String(chave || "");
    if (/^[A-Za-z0-9_-]{8,20}$/.test(t)) {
        const registro = await db.buscarPor("proposals", "code", t);
        if (!registro) throw new HttpError(404, "Simulação não encontrada ou link incompleto.");
        return registro.token;
    }
    return t;
}

function verificar(token) {
    try {
        const { iat, exp, aud, ...dados } = jwt.verify(String(token || ""), SEGREDO, { audience: AUDIENCIA });
        return dados;
    } catch (erro) {
        if (erro.name === "TokenExpiredError") throw new HttpError(410, "Esta simulação expirou. Peça uma nova ao vendedor.");
        throw new HttpError(404, "Simulação não encontrada ou link incompleto.");
    }
}

// Cliente abre o link. equipe = true quando quem abre está logado no sistema
// (o vendedor conferindo): não conta como visualização do cliente.
async function abrir(chave, { equipe = false } = {}) {
    const dados = verificar(await resolver(chave));
    const registro = await db.buscarPor("proposals", "number", dados.n);
    if (registro?.status === "CANCELADA") throw new HttpError(410, "Esta simulação foi cancelada. Fale com o vendedor para receber uma nova.");

    if (registro && !equipe) {
        const agora = new Date();
        await db.alterar("proposals", registro.id, {
            viewCount: registro.viewCount + 1, lastViewAt: agora.toISOString(), firstViewAt: registro.firstViewAt || agora.toISOString()
        });
    }
    const loja = dadosDaLoja(dados.loja || registro?.store) || dadosDaLoja(PADRAO);
    return { ...dados, loja: loja.id, lojaNome: loja.marcas, tema: loja.tema, situacao: registro?.status || null };
}

// Botão "Tenho interesse" da proposta (cliente, sem login)
async function interesse(chave) {
    const dados = verificar(await resolver(chave));
    const registro = await db.buscarPor("proposals", "number", dados.n);
    if (!registro) throw new HttpError(400, "Para fechar esta simulação, fale direto com o vendedor.");
    if (registro.status === "CANCELADA") throw new HttpError(410, "Esta simulação foi cancelada.");
    if (registro.status !== "ENVIADA") return { ok: true, situacao: registro.status };

    await db.alterar("proposals", registro.id, { status: "INTERESSE" });
    return { ok: true, situacao: "INTERESSE" };
}

// Vendedor marca o resultado: ACEITA, RECUSADA, CANCELADA (o link para de abrir) ou ENVIADA de novo
async function alterarStatus(id, body = {}, usuario) {
    const registro = await db.buscar("proposals", Number(id));
    if (!registro || (!crm.gestor(usuario) && registro.ownerId !== usuario.id)) throw new HttpError(404, "Simulação não encontrada.");
    const status = String(body.status || "");
    if (!["ENVIADA", "ACEITA", "RECUSADA", "CANCELADA"].includes(status)) throw new HttpError(400, "Situação inválida.");
    if (status === registro.status) return registro;

    return db.alterar("proposals", registro.id, { status });
}

module.exports = { criar, abrir, interesse, alterarStatus, parcela };
