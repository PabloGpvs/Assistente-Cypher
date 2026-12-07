// "Qual carro combina com o cliente?": quatro perguntas sobre a rotina (km por dia, onde carrega,
// estrada e espaço) viram a motorização indicada e a versão do catálogo que melhor atende.
//
// Regra, em resumo:
// - carrega em casa e quase não viaja: 100% elétrico (menor custo por km);
// - carrega em casa e viaja toda semana ou roda muito: Ultra-Híbrido (REEV) ou plug-in;
// - só carregador público: Ultra-Híbrido ou híbrido (não depende de eletroposto);
// - sem onde carregar: híbrido ou Ultra-Híbrido; o 100% elétrico fica de fora.
// Dentro da motorização: família grande vai para o maior porta-malas; quem viaja de elétrico, para a
// maior autonomia; o resto, para a versão mais em conta.
// A loja só tem algumas motorizações (a Leapmotor não tem híbrido comum): vale a primeira da lista
// que a loja vende. A melhor opção da outra loja do grupo aparece como indicação.

const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { versionPowertrain } = require("../vehicles/vehicle.service");
const fotos = require("../photos/photos.service");
const { lojaAtual, dadosDaLoja } = require("../shared/lojas");

const PERGUNTAS = [
    {
        id: "km", titulo: "Quantos km roda por dia?", opcoes: [
            { id: "ate50", rotulo: "Até 50 km" },
            { id: "50a150", rotulo: "De 50 a 150 km" },
            { id: "mais150", rotulo: "Mais de 150 km" }
        ]
    },
    {
        id: "carga", titulo: "Onde vai carregar?", opcoes: [
            { id: "casa", rotulo: "Garagem com tomada" },
            { id: "publico", rotulo: "Só em carregador público" },
            { id: "nenhum", rotulo: "Não tem onde carregar" }
        ]
    },
    {
        id: "estrada", titulo: "Pega estrada?", opcoes: [
            { id: "raro", rotulo: "Quase nunca" },
            { id: "mes", rotulo: "Algumas vezes por mês" },
            { id: "semana", rotulo: "Toda semana" }
        ]
    },
    {
        id: "espaco", titulo: "Família e bagagem", opcoes: [
            { id: "normal", rotulo: "Até 4 pessoas, pouca bagagem" },
            { id: "grande", rotulo: "Família grande ou muita bagagem" }
        ]
    }
];

const TIPOS = { BEV: "100% elétrico", REEV: "Ultra-Híbrido (REEV)", PHEV: "Híbrido plug-in", HEV: "Híbrido" };

// Valida e devolve as respostas ({ km, carga, estrada, espaco })
function lerRespostas(body = {}) {
    const r = {};
    for (const p of PERGUNTAS) {
        const v = body[p.id];
        if (!p.opcoes.some(o => o.id === v)) throw new HttpError(400, `Responda: ${p.titulo}`);
        r[p.id] = v;
    }
    return r;
}

const rotuloResposta = (pergunta, valor) => PERGUNTAS.find(p => p.id === pergunta)?.opcoes.find(o => o.id === valor)?.rotulo || valor;

// Resumo das respostas numa linha (vai para a ficha e para a linha do tempo do cliente)
function resumo(r) {
    return PERGUNTAS.map(p => rotuloResposta(p.id, r[p.id])).join(" · ");
}

// Motorizações em ordem de preferência para a rotina
function ordemDosTipos(r) {
    const viajaMuito = r.estrada === "semana" || r.km === "mais150";
    if (r.carga === "casa") return viajaMuito ? ["REEV", "PHEV", "BEV", "HEV"] : ["BEV", "REEV", "PHEV", "HEV"];
    if (r.carga === "publico") {
        const quaseNaoRoda = r.km === "ate50" && r.estrada === "raro";
        return quaseNaoRoda ? ["REEV", "HEV", "BEV", "PHEV"] : ["REEV", "HEV", "PHEV", "BEV"];
    }
    return ["HEV", "REEV", "PHEV"]; // sem onde carregar: elétrico puro não serve
}

function motivo(tipo, r) {
    const viajaMuito = r.estrada === "semana" || r.km === "mais150";
    if (tipo === "BEV") {
        if (r.carga === "casa") {
            return r.estrada === "mes"
                ? "Carrega em casa e viaja só de vez em quando: o 100% elétrico tem o menor custo por km, e nas viagens basta uma parada de recarga rápida."
                : "Carrega em casa e quase não pega estrada: o 100% elétrico tem o menor custo por km e quase nunca precisa de eletroposto.";
        }
        return "Roda pouco e quase não viaja: dá para viver de carregador público, com uma recarga rápida a cada uma ou duas semanas.";
    }
    if (tipo === "REEV") {
        if (r.carga === "casa") {
            return viajaMuito
                ? "Carrega em casa no dia a dia e roda muito: o Ultra-Híbrido anda no elétrico e, na estrada, o motor a combustão gera energia, sem depender de eletroposto."
                : "Carrega em casa e anda no elétrico no dia a dia; nas viagens, o motor a combustão gera energia e o cliente não depende de eletroposto.";
        }
        if (r.carga === "publico") return "Sem tomada em casa, depender só de carregador público cansa. O Ultra-Híbrido usa a bateria quando dá para carregar e abastece no posto quando precisa.";
        return "Sem onde carregar, o 100% elétrico não serve. O Ultra-Híbrido roda abastecendo no posto: o motor a combustão gera a energia e quem move as rodas é o motor elétrico.";
    }
    if (tipo === "PHEV") {
        return r.carga === "casa"
            ? "Carrega em casa para rodar no elétrico no dia a dia e tem o motor a combustão para as viagens."
            : "Híbrido plug-in: funciona sem tomada, mas rende mais quando dá para carregar.";
    }
    return "Não depende de tomada: o híbrido recarrega a bateria sozinho, rodando e freando, e gasta menos combustível que um carro só a combustão.";
}

// Pontos de atenção para o vendedor tratar na conversa
function avisos(tipo, r, item) {
    const lista = [];
    const aut = item.numeros.autonomiaEletrica;
    if (tipo === "BEV" && r.estrada !== "raro") {
        lista.push(`Viagens: com ${aut ? `${aut} km de autonomia (${item.numeros.ciclo})` : "a autonomia do carro"}, trechos longos pedem uma parada de recarga rápida. Mostre os eletropostos da rota que ele faz.`);
    }
    if (tipo === "BEV" && r.carga === "casa") lista.push("Ofereça a instalação do carregador de parede (wallbox) na garagem dele.");
    if (tipo === "BEV" && r.km === "mais150") lista.push("Roda muito por dia: confira se a autonomia cobre a rotina dele com folga, inclusive no ar-condicionado.");
    if (["REEV", "PHEV"].includes(tipo) && r.carga !== "casa") lista.push("Sem carregar na tomada, o consumo é o do motor a combustão: mostre o consumo real na calculadora (aba Custo de uso).");
    return lista;
}

function numeroDaFicha(cat, versionId, ...chaves) {
    for (const k of chaves) {
        const s = cat.specs.find(x => x.versionId === versionId && x.key === k);
        if (s) return s.numeric ?? (Number(s.value) || null);
    }
    return null;
}

// Uma versão do catálogo no formato da tela
function item(cat, v) {
    const m = cat.models.find(x => x.id === v.modelId);
    const b = cat.brands.find(x => x.id === m.brandId);
    const inmetro = numeroDaFicha(cat, v.id, "autonomia_inmetro");
    return {
        versionId: v.id, slug: m.slug, model: m.name, version: v.name, brand: b.name, store: b.store || null,
        name: `${b.name} ${v.name}`, powertrain: versionPowertrain(cat, m, v), price: v.price ?? null, priceStatus: v.priceStatus,
        photo: fotos.capas()[m.slug] || null, bodyType: m.bodyType, color: m.color,
        numeros: {
            autonomiaEletrica: inmetro ?? numeroDaFicha(cat, v.id, "autonomia_wltp"),
            ciclo: inmetro != null ? "Inmetro" : "WLTP",
            autonomiaTotal: numeroDaFicha(cat, v.id, "autonomia_total", "autonomia_total_wltp", "autonomia_total_nedc"),
            portaMalas: numeroDaFicha(cat, v.id, "porta_malas_l"),
            consumoCidade: numeroDaFicha(cat, v.id, "consumo_cidade_kml")
        }
    };
}

// Ordena as versões de uma motorização conforme a rotina
function melhores(lista, tipo, r) {
    const preco = x => x.price ?? 9e9;
    return [...lista].sort((a, b) => {
        if (r.espaco === "grande") {
            const d = (b.numeros.portaMalas ?? 0) - (a.numeros.portaMalas ?? 0);
            if (d) return d;
        }
        if (tipo === "BEV" && r.estrada !== "raro") {
            const d = (b.numeros.autonomiaEletrica ?? 0) - (a.numeros.autonomiaEletrica ?? 0);
            if (d) return d;
        }
        return preco(a) - preco(b);
    });
}

// Versões à venda de uma loja (marcas com Brand.store igual à loja)
function versoesDa(cat, loja) {
    const marcas = new Set(cat.brands.filter(b => b.store === loja).map(b => b.id));
    const modelos = new Set(cat.models.filter(m => marcas.has(m.brandId) && m.soldInBrazil !== false).map(m => m.id));
    return cat.versions.filter(v => modelos.has(v.modelId)).map(v => item(cat, v));
}

// Escolhe para uma loja: a primeira motorização da ordem que ela vende e a melhor versão dela
function escolher(versoes, r) {
    for (const tipo of ordemDosTipos(r)) {
        const lista = melhores(versoes.filter(v => v.powertrain === tipo), tipo, r);
        if (lista.length) return { tipo, lista };
    }
    return null;
}

async function recomendar(body, loja = lojaAtual()) {
    const r = lerRespostas(body);
    const cat = await repo.catalogoBase();
    const lojaId = loja || cat.brands.find(b => b.store)?.store;
    const nossas = versoesDa(cat, lojaId);
    const escolha = escolher(nossas, r);
    if (!escolha) throw new HttpError(404, "A loja ainda não tem versões com preço no catálogo para indicar.");

    const principal = escolha.lista[0];
    // Alternativas: outro modelo da mesma motorização e a melhor da próxima motorização da lista
    const alternativas = [];
    const outroModelo = escolha.lista.find(v => v.slug !== principal.slug);
    if (outroModelo) alternativas.push(outroModelo);
    const ordem = ordemDosTipos(r);
    for (const tipo of ordem.slice(ordem.indexOf(escolha.tipo) + 1)) {
        const lista = melhores(nossas.filter(v => v.powertrain === tipo), tipo, r);
        if (lista.length) { alternativas.push(lista[0]); break; }
    }

    // Indicação na outra loja do grupo
    const outras = [...new Set(cat.brands.map(b => b.store).filter(s => s && s !== lojaId))];
    const outraLoja = outras.map(id => {
        const e = escolher(versoesDa(cat, id), r);
        return e && { store: id, storeName: dadosDaLoja(id)?.nome || id, type: e.tipo, typeLabel: TIPOS[e.tipo], item: e.lista[0] };
    }).find(Boolean) || null;

    return {
        answers: r,
        summary: resumo(r),
        type: escolha.tipo,
        typeLabel: TIPOS[escolha.tipo],
        reason: motivo(escolha.tipo, r),
        warnings: avisos(escolha.tipo, r, principal),
        main: principal,
        alternatives: alternativas.map(a => ({ ...a, typeLabel: TIPOS[a.powertrain] })),
        otherStore: outraLoja
    };
}

module.exports = { PERGUNTAS, TIPOS, lerRespostas, resumo, recomendar };
