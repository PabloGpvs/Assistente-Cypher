// Perguntas automáticas do tema "Produto", geradas da ficha técnica do catálogo.
// Como saem dos dados do sistema, se atualizam sozinhas quando preço ou ficha mudam.
//
// Só entram as versões da nossa marca vendidas no Brasil e dados com status OFICIAL
// (preço e ficha). Os ids são estáveis (mesma pergunta = mesmo id) para o painel do gerente
// conseguir contar os erros de cada uma; as alternativas erradas mudam a cada sorteio.

const crypto = require("crypto");
const repo = require("../../database/repository");

const fmt = (n, casas = 0) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const brl = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const embaralhar = lista => {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
};

// Três valores errados plausíveis: outras versões primeiro, depois variações de ±15% a ±35%
function distratores(certo, outros, { passo = 1, minimo = 0, formatar }) {
    const arred = v => Math.max(minimo, Math.round(v / passo) * passo);
    const candidatos = [
        ...embaralhar(outros.filter(v => v != null && Math.abs(v - certo) / certo >= 0.08)),
        ...embaralhar([0.75, 0.85, 1.15, 1.25, 1.35, 0.65]).map(f => arred(certo * f))
    ];
    const vistos = new Set([formatar(certo)]);
    const saida = [];
    for (const v of candidatos) {
        const t = formatar(v);
        if (!vistos.has(t) && v > 0) { vistos.add(t); saida.push(t); }
        if (saida.length === 3) break;
    }
    return saida;
}

async function gerar() {
    const cat = await repo.catalog();
    const marcas = new Map(cat.brands.map(b => [b.id, b]));
    const modelos = new Map(cat.models.map(m => [m.id, m]));
    const fontes = new Map(cat.sources.map(s => [s.id, s]));
    const specsDe = id => cat.specs.filter(s => s.versionId === id);

    const versoes = cat.versions.map(v => {
        const m = modelos.get(v.modelId);
        const b = m && marcas.get(m.brandId);
        const specs = specsDe(v.id);
        const ok = k => specs.find(s => s.key === k && s.status === "OFICIAL" && typeof s.numeric === "number");
        // "Leapmotor C10 Elétrico", "BYD Song Pro GS Flex": a versão já começa com o nome do modelo
        const primeira = t => String(t || "").split(" ")[0].toLowerCase();
        const nome = `${b?.name || ""} ${primeira(v.name) === primeira(m?.name) ? v.name : `${m?.name || ""} ${v.name}`}`.trim();
        return { v, m, b, specs, ok, nome };
    }).filter(x => x.m && x.b);

    const nossas = versoes.filter(x => x.b.own && x.m.soldInBrazil !== false);
    const fonteDe = spec => (spec?.sourceId && fontes.get(spec.sourceId)?.name) || "ficha do sistema";
    const perguntas = [];
    const add = (id, texto, certa, erradas, explicacao) => {
        if (erradas.length >= 1) perguntas.push({ id: `produto:${id}`, tema: "produto", texto, certa, erradas, explicacao });
    };

    // Valor da ficha de cada versão (autonomia, bateria, recarga rápida, autonomia total)
    const CAMPOS = [
        { chave: "autonomia_inmetro", texto: n => `Qual a autonomia elétrica (Inmetro) do ${n}?`, un: "km", passo: 5 },
        { chave: "bateria_kwh", texto: n => `Qual o tamanho da bateria do ${n}?`, un: "kWh", passo: 0.1, casas: 1 },
        { chave: "recarga_dc_kw", texto: n => `Qual a potência máxima de recarga rápida (DC) do ${n}?`, un: "kW", passo: 1 },
        { chave: "autonomia_total_wltp", texto: n => `Qual a autonomia total do ${n}, somando bateria e gerador (WLTP)?`, un: "km", passo: 10 },
        { chave: "potencia_cv", texto: n => `Qual a potência do ${n}?`, un: "cv", passo: 1 },
        { chave: "consumo_cidade_kml", texto: n => `Quanto o ${n} faz na cidade com gasolina (Inmetro)?`, un: "km/l", passo: 0.4, casas: 1 },
        { chave: "porta_malas_l", texto: n => `Qual o volume do porta-malas do ${n}?`, un: "litros", passo: 5 }
    ];
    for (const x of nossas) {
        for (const c of CAMPOS) {
            const s = x.ok(c.chave);
            if (!s) continue;
            const formatar = v => `${fmt(v, c.casas || 0)} ${c.un}`;
            add(`${c.chave}:${x.m.slug}:${x.v.name}`, c.texto(x.nome), formatar(s.numeric),
                distratores(s.numeric, versoes.filter(o => o !== x).map(o => o.ok(c.chave)?.numeric), { passo: c.passo, formatar }),
                `O ${x.nome} tem ${formatar(s.numeric)}.${c.chave === "autonomia_inmetro" ? " Lembre o cliente que a autonomia real varia com velocidade, ar-condicionado e relevo." : ""} Fonte: ${fonteDe(s)}.`);
        }
        // Preço de tabela (só confirmado)
        if (x.v.price && x.v.priceStatus === "OFICIAL") {
            add(`preco:${x.m.slug}:${x.v.name}`, `Qual o preço de tabela do ${x.nome}?`, brl(x.v.price),
                distratores(Number(x.v.price), nossas.filter(o => o !== x).map(o => Number(o.v.price) || null), { passo: 1000, formatar: v => brl(Math.round(v / 1000) * 1000 - 10) }),
                `Preço de tabela confirmado: ${brl(x.v.price)}. Confira campanhas do mês na tela Mercado antes de passar ao cliente.`);
        }
    }

    // Comparações com os concorrentes cadastrados (quem tem mais?)
    const COMPARAR = [
        { chave: "bateria_kwh", texto: (a, b) => `Quem tem a bateria maior: ${a} ou ${b}?`, un: "kWh", casas: 1 },
        { chave: "autonomia_inmetro", texto: (a, b) => `Quem tem mais autonomia elétrica (Inmetro): ${a} ou ${b}?`, un: "km" },
        { chave: "recarga_dc_kw", texto: (a, b) => `Quem aceita recarga rápida (DC) mais potente: ${a} ou ${b}?`, un: "kW" }
    ];
    for (const par of cat.competitors || []) {
        const rival = versoes.find(x => x.m.id === par.competitorId && !x.b.own);
        if (!rival) continue;
        // Compara com a versão do mesmo tipo: com motor a combustão (Ultra-Híbrido x plug-in) ou só elétrico
        const temMotor = x => Boolean(x.specs.find(s => s.key === "motor_combustao"));
        const doModelo = nossas.filter(x => x.m.id === par.modelId);
        const nossa = doModelo.find(x => temMotor(x) === temMotor(rival)) || doModelo[0];
        if (!nossa) continue;
        for (const c of COMPARAR) {
            const a = nossa.ok(c.chave), b = rival.ok(c.chave);
            if (!a || !b || a.numeric === b.numeric) continue;
            const maior = a.numeric > b.numeric ? nossa : rival;
            const menor = maior === nossa ? rival : nossa;
            const valor = o => `${fmt(o.ok(c.chave).numeric, c.casas || 0)} ${c.un}`;
            add(`cmp:${c.chave}:${nossa.m.slug}:${rival.m.slug}`, c.texto(nossa.nome, rival.nome), maior.nome, [menor.nome],
                `${maior.nome}: ${valor(maior)} contra ${valor(menor)} do ${menor.nome}. ${maior === nossa ? "Ponto forte para usar na comparação." : "Aqui o concorrente ganha: destaque outros pontos (veja o Comparador)."}`);
        }
    }

    // Garantia (uma pergunta por marca da linha)
    const comGarantia = nossas.find(x => x.ok("garantia_anos"));
    if (comGarantia) {
        const anos = comGarantia.ok("garantia_anos").numeric;
        add(`garantia:${comGarantia.b.name}`, `Qual a garantia do veículo na linha ${comGarantia.b.name}?`, `${anos} anos`,
            [3, 5, 8, 10, 4].filter(n => n !== anos).slice(0, 3).map(n => `${n} anos`),
            `A linha ${comGarantia.b.name} tem ${anos} anos de garantia do veículo. A bateria tem garantia própria: veja a ficha. Fonte: ${fonteDe(comGarantia.ok("garantia_anos"))}.`);
    }

    // Ultra-Híbrido: para que serve o motor a combustão
    const uh = nossas.find(x => /só gera energia/i.test(x.specs.find(s => s.key === "motor_combustao")?.value || ""));
    if (uh) {
        add(`gerador:${uh.m.slug}`, `No ${uh.nome}, o que faz o motor a combustão?`, "Só gera energia para a bateria: quem move as rodas é o motor elétrico",
            ["Move as rodas junto com o motor elétrico, como um híbrido plug-in", "Só funciona quando a bateria está totalmente vazia, sem possibilidade de recarga", "Serve apenas para o ar-condicionado"],
            "No Ultra-Híbrido (extensor de autonomia), o motor a combustão funciona como gerador: as rodas são sempre movidas pelo motor elétrico. Por isso a direção é sempre de carro elétrico.");
    }

    // Híbrido pleno: precisa de tomada?
    const pleno = nossas.find(x => /n[aã]o carrega na tomada/i.test(x.specs.find(s => s.key === "motor_combustao")?.value || ""));
    if (pleno) {
        add(`pleno:${pleno.m.slug}`, `O ${pleno.nome} precisa ser carregado na tomada?`, "Não: a bateria se recarrega sozinha, com o motor e nas frenagens",
            ["Sim, todo dia, senão não anda", "Só em carregador rápido de eletroposto", "Sim, uma vez por semana para manter a garantia"],
            "Híbrido pleno (como o SHS-H) não tem tomada: a bateria pequena se recarrega com o motor a combustão e com a energia das frenagens. O cliente abastece como num carro comum.");
    }

    return perguntas;
}

module.exports = { gerar };
