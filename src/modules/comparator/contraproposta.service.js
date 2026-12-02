// Contraproposta: quando o carro do concorrente bate de frente com o nosso.
// Compara as duas versões cara a cara e, para cada item em que o concorrente
// ganha, sugere o que responder. Também faz a conta do preço (com a oferta que
// o cliente recebeu e o desconto que o vendedor pode dar) e monta um roteiro.
// Tudo por regras, sem IA paga, usando só os dados cadastrados.

const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { versionFull } = require("../vehicles/vehicle.service");
const { compare } = require("./comparator.service");

const num = (n, casas = 1) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const reais = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const numero = v => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const PARCELAS = 60;

function spec(versao, chave) {
    return versao.specs.find(s => s.key === chave) || null;
}
const valorSpec = s => (s ? (typeof s.numeric === "number" ? `${num(s.numeric)}${s.unit ? " " + s.unit : ""}` : s.value) : null);
const formatar = (cel, unidade) => (typeof cel.numeric === "number" ? `${num(cel.numeric)}${unidade ? " " + unidade : ""}` : cel.value);

// Itens da ficha que viram um assunto só na conversa
const TEMAS = {
    desempenho: { rotulo: "Desempenho", chaves: ["potencia_cv", "torque_nm", "zero_100", "vel_max"] },
    espaco: { rotulo: "Espaço", chaves: ["porta_malas_l", "entre_eixos_mm", "comprimento_mm"] },
    recarga: { rotulo: "Recarga", chaves: ["recarga_dc_kw", "dc_30_80_min", "recarga_ac_kw"] },
    autonomia_total: { rotulo: "Autonomia total", chaves: ["autonomia_total", "autonomia_total_wltp", "autonomia_total_nedc"] },
    autonomia: { rotulo: "Bateria e autonomia", chaves: ["bateria_kwh", "autonomia_inmetro", "autonomia_wltp"] }
};
const temaDe = chave => Object.keys(TEMAS).find(t => TEMAS[t].chaves.includes(chave)) || chave;

// "Recarga rápida (DC)" -> "recarga rápida (DC)"; siglas no começo ficam como estão
const minusculo = t => (/^[A-Z0-9]{2,}\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

// Diferença grande: o concorrente é pelo menos 30% melhor em algum item do tema
function diferencaGrande(linhas) {
    return linhas.some(l => {
        if (typeof l.numNosso !== "number" || typeof l.numRival !== "number" || !l.numNosso || !l.numRival) return false;
        return l.melhor === "menor" ? l.numNosso / l.numRival >= 1.3 : l.numRival / l.numNosso >= 1.3;
    });
}

// O que responder num assunto em que o concorrente ganha
function responder(tema, linhas, ctx) {
    const { nosso, rival, nomeNosso, nomeRival, precoMenor } = ctx;
    const reev = nosso.powertrain === "REEV";
    const totalNosso = spec(nosso, "autonomia_total_wltp") || spec(nosso, "autonomia_total_nedc");
    const eletrica = spec(nosso, "autonomia_inmetro") || spec(nosso, "autonomia_wltp");
    const dcNosso = spec(nosso, "recarga_dc_kw");
    const dcRival = spec(rival, "recarga_dc_kw");
    const pagaMenos = precoMenor ? ` E o cliente paga ${reais(precoMenor)} a menos no ${nomeNosso}.` : "";

    // Perdeu só no tamanho da bateria (a autonomia empata ou ganha)
    if (tema === "autonomia" && linhas.every(l => l.chave === "bateria_kwh")) tema = "bateria_kwh";

    switch (tema) {
        case "autonomia":
            if (reev && totalNosso) return `Pergunte quantos km o cliente roda por dia: se couber nos ${valorSpec(eletrica)} elétricos, ele anda sempre no elétrico do mesmo jeito. Na estrada, o gerador leva o ${nomeNosso} a até ${valorSpec(totalNosso)} no total, sem depender de eletroposto.`;
            if (dcNosso && dcRival && dcNosso.numeric > dcRival.numeric) return `A diferença se resolve na parada: o ${nomeNosso} aceita recarga rápida de até ${valorSpec(dcNosso)}, contra ${valorSpec(dcRival)} do ${nomeRival}. Pergunte a rodagem diária do cliente para mostrar que os ${valorSpec(eletrica)} atendem.`;
            return `Pergunte a rodagem diária do cliente: se ela couber nos ${valorSpec(eletrica)} do ${nomeNosso}, a diferença não muda o dia a dia dele.${pagaMenos}`;
        case "autonomia_total":
            return reev
                ? `Os dois rodam longe com o motor a gasolina, mas no ${nomeNosso} quem move as rodas é sempre o motor elétrico: o silêncio e a resposta de elétrico continuam na estrada.${totalNosso ? ` E ${valorSpec(totalNosso)} no total já cobrem viagens longas.` : ""}`
                : `Para viagens longas, mostre os eletropostos na rota do cliente e o tempo de recarga.`;
        case "desempenho":
            if (diferencaGrande(linhas)) return `Aqui a vantagem é do ${nomeRival}. Pergunte se o cliente precisa desse desempenho no dia a dia e quanto quer pagar por ele.${pagaMenos}`;
            return `A diferença é pequena e o motor elétrico entrega torque desde a saída nos dois, então a resposta no trânsito é imediata. Em vez de discutir número de ficha, ofereça um test-drive.`;
        case "bateria_kwh": {
            const garantia = spec(nosso, "garantia_bateria");
            return `Bateria maior não quer dizer mais autonomia: o que conta é quantos km o carro faz (Inmetro) e o consumo.${garantia ? ` Garantia do ${nomeNosso}: ${garantia.value}.` : ""}`;
        }
        case "consumo_kwh_100":
            return `A diferença de consumo é pequena na conta de luz do mês; use a Calculadora com a tarifa do cliente para mostrar o valor real.`;
        case "recarga":
            return reev
                ? `Recarga rápida faz diferença só na estrada, e no ${nomeNosso} a viagem não depende dela: o gerador garante a autonomia. No dia a dia, o cliente carrega em casa.`
                : `Recarga rápida é usada mais na estrada; no dia a dia o cliente carrega em casa, durante a noite.`;
        case "espaco":
            return `Espaço se mostra ao vivo: leve o cliente para abrir o porta-malas e sentar no banco de trás do ${nomeNosso}.`;
        case "tela_central_pol":
            return `Tamanho de tela pesa menos que a experiência de uso: faça o cliente mexer na central multimídia do ${nomeNosso}.`;
        case "airbags":
            return `Mostre o pacote de segurança completo do ${nomeNosso}${spec(nosso, "adas") ? ` (${spec(nosso, "adas").value})` : ""}, não só a contagem de airbags.`;
        case "garantia_anos":
            return `Confira com a gerência as condições de garantia e revisão que podem entrar na simulação.`;
        default:
            return `Reforce o pacote completo do ${nomeNosso} e convide para um test-drive.${pagaMenos}`;
    }
}

async function montar({ ownVersionId, rivalVersionId, rivalPrice, discount } = {}) {
    const idNosso = Number(ownVersionId);
    const idRival = Number(rivalVersionId);
    if (!idNosso || !idRival) throw new HttpError(400, "Escolha a versão da nossa marca e a do concorrente.");

    const cat = await repo.catalog();
    const c = await compare([idNosso, idRival]);
    const [colNosso, colRival] = c.columns;
    if (!colNosso.own) throw new HttpError(400, "A primeira versão precisa ser da nossa marca.");
    if (colRival.own) throw new HttpError(400, "Escolha um concorrente de outra marca.");
    const modeloNosso = cat.models.find(m => m.slug === colNosso.slug);
    if (modeloNosso?.soldInBrazil === false) throw new HttpError(400, `O ${modeloNosso.name} não é vendido no Brasil: ele fica no sistema só como referência.`);

    const nosso = versionFull(cat, cat.versions.find(v => v.id === idNosso));
    const rival = versionFull(cat, cat.versions.find(v => v.id === idRival));
    const nomeNosso = colNosso.versionName;
    const nomeRival = colRival.versionName;

    const ganhos = [];
    const linhasPerdidas = [];
    for (const linha of c.groups.flatMap(g => g.rows)) {
        const [x, y] = linha.cells;
        if (!x || !y || linha.key === "reais_por_km") continue;
        const item = {
            chave: linha.key, rotulo: linha.label, melhor: linha.better,
            nosso: formatar(x, linha.unit), rival: formatar(y, linha.unit), numNosso: x.numeric, numRival: y.numeric,
            fontes: [{ veiculo: `${colNosso.brand} ${nomeNosso}`, fonte: x.source, status: x.status }, { veiculo: `${colRival.brand} ${nomeRival}`, fonte: y.source, status: y.status }]
        };
        if (x.best) ganhos.push(item);
        else if (y.best) linhasPerdidas.push(item);
    }

    // Preço: oferta que o cliente recebeu (ou tabela) contra o nosso com desconto
    const tabelaNosso = colNosso.price == null ? null : Number(colNosso.price);
    const tabelaRival = colRival.price == null ? null : Number(colRival.price);
    const desconto = Math.max(numero(discount) || 0, 0);
    if (tabelaNosso != null && desconto >= tabelaNosso) throw new HttpError(400, "O desconto não pode ser maior que o preço do veículo.");
    const ofertaRival = numero(rivalPrice) ?? tabelaRival;
    if (ofertaRival != null && ofertaRival <= 0) throw new HttpError(400, "Preço do concorrente inválido.");
    let preco = null;
    if (tabelaNosso != null && ofertaRival != null) {
        const nossoFinal = tabelaNosso - desconto;
        const diferenca = nossoFinal - ofertaRival;
        const kmNosso = spec(nosso, "autonomia_inmetro")?.numeric ?? spec(nosso, "autonomia_wltp")?.numeric;
        const kmRival = spec(rival, "autonomia_inmetro")?.numeric ?? spec(rival, "autonomia_wltp")?.numeric;
        preco = {
            tabelaNosso, desconto, nossoFinal, tabelaRival, ofertaRival,
            ofertaInformada: numero(rivalPrice) != null,
            diferenca,
            percentual: Math.round((diferenca / ofertaRival) * 1000) / 10,
            porMes: diferenca > 0 ? Math.round(diferenca / PARCELAS) : 0,
            parcelas: PARCELAS,
            descontoParaEmpatar: diferenca > 0 ? diferenca : 0,
            // R$ por km só faz sentido entre dois elétricos puros
            reaisPorKm: kmNosso && kmRival && nosso.powertrain === "BEV" && rival.powertrain === "BEV" ? { nosso: Math.round(nossoFinal / kmNosso), rival: Math.round(ofertaRival / kmRival) } : null
        };
    }

    // Pontos em que o concorrente ganha, agrupados por assunto, cada um com a resposta
    const ctx = { nosso, rival, nomeNosso, nomeRival, precoMenor: preco && preco.diferenca < 0 ? -preco.diferenca : 0 };
    const porTema = new Map();
    for (const l of linhasPerdidas) {
        const t = temaDe(l.chave);
        if (!porTema.has(t)) porTema.set(t, []);
        porTema.get(t).push(l);
    }
    const perdas = [...porTema].map(([tema, linhas]) => ({
        tema,
        rotulo: linhas.length > 1 ? TEMAS[tema]?.rotulo || linhas[0].rotulo : linhas[0].rotulo,
        linhas: linhas.map(({ rotulo, nosso, rival, fontes }) => ({ rotulo, nosso, rival, fontes })),
        resposta: responder(tema, linhas, ctx)
    }));
    const limpar = ({ numNosso, numRival, melhor, ...resto }) => resto;

    const conceito = nosso.powertrain === "REEV" && ["PHEV", "HEV"].includes(rival.powertrain)
        ? `No ${nomeNosso} quem move as rodas é sempre o motor elétrico; o motor a gasolina só gera energia. No ${nomeRival}, o motor a combustão também move as rodas. Na prática, o ${nomeNosso} dirige sempre como um elétrico.`
        : null;

    // Roteiro curto para o vendedor
    const roteiro = [];
    if (perdas.length) roteiro.push(`Reconheça sem rodeio: "O ${nomeRival} é um bom carro e ganha em ${perdas.slice(0, 2).map(p => minusculo(p.rotulo)).join(" e em ")}." Admitir o ponto dá credibilidade para o resto.`);
    if (ganhos.length) roteiro.push(`Leve a conversa para onde o ${nomeNosso} sai na frente: ${ganhos.slice(0, 3).map(g => `${minusculo(g.rotulo)} (${g.nosso} contra ${g.rival})`).join(", ")}.`);
    if (conceito) roteiro.push(`Explique a diferença de conceito: ${conceito.charAt(0).toLowerCase() + conceito.slice(1)}`);
    if (preco) {
        if (preco.diferenca > 0) {
            roteiro.push(`Trate o preço em parcela: a diferença de ${reais(preco.diferenca)} dá cerca de ${reais(preco.porMes)} por mês em ${PARCELAS} parcelas (sem contar juros).`);
            if (preco.reaisPorKm && preco.reaisPorKm.nosso < preco.reaisPorKm.rival) roteiro.push(`Mesmo mais caro, o ${nomeNosso} sai por ${reais(preco.reaisPorKm.nosso)} por km de autonomia, contra ${reais(preco.reaisPorKm.rival)} do ${nomeRival}.`);
        }
        else if (preco.diferenca < 0) roteiro.push(`Abra pelo preço: o ${nomeNosso} sai ${reais(-preco.diferenca)} mais barato${preco.ofertaInformada ? " que a oferta que o cliente recebeu" : ""}.`);
        else roteiro.push("Com o preço empatado, a decisão vai para o produto: foque nas vantagens acima.");
    }
    roteiro.push(`Feche com um test-drive e a simulação por escrito, com validade curta.`);

    return {
        nosso: { versionId: idNosso, nome: `${colNosso.brand} ${nomeNosso}`, versao: nomeNosso, slug: colNosso.slug, motor: nosso.powertrain, preco: tabelaNosso, precoStatus: colNosso.priceStatus },
        rival: { versionId: idRival, nome: `${colRival.brand} ${nomeRival}`, versao: nomeRival, slug: colRival.slug, motor: rival.powertrain, preco: tabelaRival, precoStatus: colRival.priceStatus },
        placar: { nosso: ganhos.length, rival: perdas.length },
        perdas, ganhos: ganhos.map(limpar), preco, conceito, roteiro,
        aviso: "Gerado a partir da base cadastrada. Confira itens estimados e as condições comerciais com a gerência antes de prometer ao cliente."
    };
}

module.exports = { montar };
