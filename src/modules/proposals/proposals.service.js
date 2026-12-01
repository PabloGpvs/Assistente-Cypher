// Propostas para o cliente.
// A proposta não fica no banco: os dados vão dentro de um link assinado
// (JWT com segredo próprio). Ninguém consegue alterar valores no link sem
// invalidar a assinatura, e ele expira junto com a validade da proposta.

const jwt = require("jsonwebtoken");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { JWT_SECRET } = require("../auth/auth.service");
const { versionFull, modelSummary } = require("../vehicles/vehicle.service");
const { compare } = require("../comparator/comparator.service");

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
    if (!resumo.brand?.own) throw new HttpError(400, "A proposta é só para veículos da nossa marca.");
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
        observacao: texto(body?.note, 300) || null,
        vendedor: { nome: usuario.name, email: usuario.email, telefone: soDigitos(body?.sellerPhone) || null }
    };

    const token = jwt.sign(dados, SEGREDO, { audience: AUDIENCIA, expiresIn: `${dias}d` });
    return { token, url: `/proposta.html?t=${token}`, proposta: dados };
}

function abrir(token) {
    try {
        const { iat, exp, aud, ...dados } = jwt.verify(String(token || ""), SEGREDO, { audience: AUDIENCIA });
        return dados;
    } catch (erro) {
        if (erro.name === "TokenExpiredError") throw new HttpError(410, "Esta proposta expirou. Peça uma nova ao vendedor.");
        throw new HttpError(404, "Proposta não encontrada ou link incompleto.");
    }
}

module.exports = { criar, abrir, parcela };
