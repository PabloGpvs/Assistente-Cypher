// Tipos de pergunta comuns de cliente que a ficha sozinha não resolvia bem (banco de perguntas de dez/2026):
// - argumento da base só quando é do mesmo assunto da pergunta (antes "pode lavar?" puxava argumento de autonomia);
// - diferença entre as versões do mesmo carro ("qual a diferença do C10 elétrico pro ultra híbrido?");
// - Ultra-Híbrido: "precisa de tomada?" e "e se a bateria acabar?";
// - cor específica: "tem o C10 verde?", "tem B10 roxo?".
// Vale para o vendedor (Assistente) e para o cliente (Copiloto). Só usa o que está cadastrado: nada de chute.

const { versionFull } = require("../vehicles/vehicle.service");
const knowledge = require("../knowledge/knowledge.service");

const norm = t => knowledge.normalize(t);
const util = () => require("./respostas-automaticas")._util; // depois de carregado (evita dependência circular)
const sortear = lista => lista[Math.floor(Math.random() * lista.length)];
const raiz = w => w.replace(/(oes|aes|es|s)$/, "");

// ---------- Argumento do mesmo assunto ----------

const VAZIAS = new Set(("a o os as um uma uns umas de do da dos das em no na nos nas ao aos e ou que qual quais quanto quantos quanta " +
    "pra para por pelo pela com sem se meu minha seu sua voce vc eu ele ela isso esse essa este esta ja vai vou ser tem ter tenho " +
    "pode posso consigo precisa preciso muito mais menos como quando onde porque nao sim sobre eh e la aqui ai entao ne mesmo bem " +
    "carro carros veiculo eletrico eletricos eletrica hibrido hibridos ultra versao modelo leapmotor omoda jaecoo loja voces fazer faz " +
    "dar cliente acha diz disse falou pergunta quer saber todo toda dia vez").split(" "));
function palavras(texto) {
    return new Set(norm(texto).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !VAZIAS.has(w) && !/^[a-z]?\d+$/.test(w)).map(raiz));
}
// Quanto do assunto da pergunta aparece no título e nas palavras-chave do argumento
function relevancia(pergunta, resultado) {
    const daPergunta = palavras(pergunta);
    const titulo = String(resultado.title || "");
    const chaves = (String(resultado.text || "").match(/Palavras-chave: ([^.]*)\./) || [])[1] || "";
    const doArgumento = palavras(`${titulo} ${chaves}`);
    const comuns = [...daPergunta].filter(w => doArgumento.has(w)).length;
    return { comuns, proporcao: daPergunta.size ? comuns / daPergunta.size : 0 };
}
// Só os argumentos que falam do assunto perguntado, do mais para o menos parecido.
// Com o catálogo: se a busca não trouxe nenhum do assunto (palavras como "carro elétrico" puxam outros para cima),
// procura em todos os argumentos da loja pelo título e pelas palavras-chave.
function argumentosRelevantes(pergunta, resultados, cat) {
    const filtrar = lista => lista.filter(r => String(r.id).startsWith("arg-"))
        .map(r => ({ r, ...relevancia(pergunta, r) }))
        .filter(x => x.comuns >= 2 || (x.comuns >= 1 && x.proporcao >= 0.5))
        .sort((a, b) => b.comuns - a.comuns || b.proporcao - a.proporcao || b.r.score - a.r.score)
        .map(x => x.r);
    const achados = filtrar(resultados);
    if (achados.length || !cat) return achados;
    const TIPO = { OBJECAO: "Objeção", FAQ: "Pergunta frequente", DIFERENCIAL: "Diferencial", ARGUMENTO: "Argumento" };
    return filtrar((cat.arguments || []).map(a => ({
        id: `arg-${a.id}`, title: a.title, kind: TIPO[a.type] || "Argumento", status: a.status, score: 10,
        text: `${a.title}. ${a.body} Palavras-chave: ${(a.tags || []).join(", ")}.`
    })));
}

// ---------- Versões do mesmo carro ----------

// Como o cliente chama o carro: "Jaecoo 5", "Omoda E5" (nome curto ou de número leva a marca), "B10", "C10"
function nomeModelo(cat, m) {
    const marca = cat.brands.find(b => b.id === m.brandId)?.name || "";
    const primeira = m.name.split(" ")[0];
    return /^\d/.test(primeira) || primeira.length <= 2 ? `${marca} ${primeira}`.trim() : m.name;
}
const versoesDoModelo = (cat, m) => cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v));
const nomeCurto = (m, v) => (v.name.startsWith(m.name) ? v.name.slice(m.name.length).trim() || v.name : v.name);
const PEDE_DIFERENCA = /diferenc|compar|\bx\b|\bvs\b|versus|\bou\b|qual (e )?(o )?melhor|vale mais|qual (eu )?(pego|escolho|compro)|muda (o que|de um pro outro)/;

// "C10 elétrico ou ultra híbrido?": as duas versões citadas (ou as duas que o carro tem, se pediu a diferença das versões)
function versoesComparadas(cat, m, q) {
    const vs = versoesDoModelo(cat, m);
    if (vs.length < 2 || !PEDE_DIFERENCA.test(q)) return null;
    const pontos = vs.map(v => {
        const nome = norm(nomeCurto(m, v)).split(/[^a-z0-9]+/).filter(w => w.length >= 3);
        const posicoes = nome.map(w => q.search(new RegExp(`\\b${w}`))).filter(n => n >= 0);
        if (v.powertrain === "BEV" && !nome.includes("eletrico")) posicoes.push(q.search(/\beletrico\b|\bbev\b|100%|so na bateria/));
        if (v.powertrain === "REEV" && !nome.includes("hibrido")) posicoes.push(q.search(/hibrido|reev|gerador/));
        const achou = posicoes.filter(n => n >= 0);
        return { v, p: achou.length, pos: achou.length ? Math.min(...achou) : Infinity };
    });
    // Na ordem em que a pessoa citou ("elétrico ou ultra híbrido" -> Elétrico primeiro)
    const citadas = pontos.filter(x => x.p > 0).sort((a, b) => a.pos - b.pos).map(x => x.v);
    if (citadas.length >= 2) return citadas.slice(0, 2);
    if (vs.length === 2 && /vers(ao|oes)|diferenc/.test(q)) return vs;
    return null;
}

const COMPARAR = [
    { k: "autonomia_inmetro", nome: "Só no elétrico (Inmetro)" }, { k: "autonomia_wltp", nome: "Autonomia elétrica (WLTP)" },
    { k: "autonomia_total_wltp", nome: "Autonomia total (WLTP)" }, { k: "consumo_cidade_kml", nome: "Consumo na cidade" },
    { k: "bateria_kwh", nome: "Bateria" }, { k: "potencia_cv", nome: "Potência" }, { k: "zero_100", nome: "0 a 100 km/h" },
    { k: "porta_malas_l", nome: "Porta-malas" }, { k: "dc_30_80_min", nome: "Recarga rápida (30% a 80%)" },
    { k: "recarga_ac_kw", nome: "Recarga em casa (AC)" }, { k: "motor_combustao", nome: "Motor a combustão" }
];

function diferencaVersoes(cat, m, q, citarSpec) {
    const par = versoesComparadas(cat, m, q);
    if (!par) return null;
    const { reais, valorDe } = util();
    const [a, b] = par;
    const na = nomeCurto(m, a), nb = nomeCurto(m, b);
    const spec = (v, k) => v.specs.find(s => s.key === k);
    const linhas = [];
    if (a.price != null && b.price != null && a.price !== b.price) linhas.push(`• Preço: ${reais(a.price)} x ${reais(b.price)}`);
    for (const { k, nome } of COMPARAR) {
        const sa = spec(a, k), sb = spec(b, k);
        if (!sa && !sb) continue;
        const va = sa ? valorDe(sa) : "não tem", vb = sb ? valorDe(sb) : "não tem";
        if (String(va) === String(vb)) continue;
        const refs = [...new Set([sa && citarSpec(a, sa), sb && citarSpec(b, sb)].filter(Boolean))].join("");
        linhas.push(`• ${nome}: ${va} x ${vb} ${refs}`.trim());
    }
    // Outros itens da ficha que mudam de uma versão para a outra (versões do mesmo tipo: Comfort x Prestige)
    if (a.powertrain === b.powertrain) {
        for (const sa of a.specs) {
            if (linhas.length >= 10 || COMPARAR.some(c => c.k === sa.key)) continue;
            const sb = spec(b, sa.key);
            if (sb && String(valorDe(sa)) !== String(valorDe(sb))) linhas.push(`• ${sa.label}: ${valorDe(sa)} x ${valorDe(sb)} ${citarSpec(a, sa)}${citarSpec(b, sb)}`.trim());
        }
    }
    if (!linhas.length) return null;

    // Frase para o cliente
    const bev = [a, b].find(v => v.powertrain === "BEV"), reev = [a, b].find(v => v.powertrain === "REEV");
    const num = s => (s ? valorDe(s) : null);
    let cliente;
    if (bev && reev) {
        const autBev = num(spec(bev, "autonomia_inmetro") || spec(bev, "autonomia_wltp"));
        const autReev = num(spec(reev, "autonomia_inmetro") || spec(reev, "autonomia_wltp"));
        const total = num(spec(reev, "autonomia_total_wltp") || spec(reev, "autonomia_total"));
        cliente = `A diferença é como ele anda: o ${nomeCurto(m, bev)} é 100% na bateria${autBev ? ` e roda ${autBev} por carga` : ""}. `
            + `O ${nomeCurto(m, reev)} tem um motor a gasolina que só gera energia: ${autReev ? `anda ${autReev} só no elétrico` : "anda no elétrico"}${total ? ` e chega a ${total} no total` : ""}, sem depender de tomada.`;
        if (bev.price != null && reev.price != null) cliente += ` O ${nomeCurto(m, bev)} sai por ${reais(bev.price)} e o ${nomeCurto(m, reev)} por ${reais(reev.price)}.`;
    } else {
        const difs = linhas.slice(0, 3).map(l => l.replace(/^• /, "").replace(/\s*\[\d+\]/g, "").replace(/^([^:]+): (.+) x (.+)$/, (_, n, x, y) => `${n.toLowerCase()} (${x} no ${na}, ${y} no ${nb})`));
        cliente = `Entre o ${na} e o ${nb}, o que muda é: ${difs.join("; ")}.`;
    }
    const titulo = `**${nomeModelo(cat, m)} ${na} x ${nomeModelo(cat, m)} ${nb}**`;
    const conceito = bev && reev ? `\n\n**Na prática:** o ${nomeCurto(m, bev)} roda só com a energia da bateria e é recarregado na tomada ou no eletroposto. O ${nomeCurto(m, reev)} também é sempre movido pelo motor elétrico, mas tem um motor a gasolina que só gera energia: na cidade roda no elétrico e na estrada não depende de eletroposto.` : "";
    return { vendedor: `${titulo}\n${linhas.join("\n")}${conceito}`, cliente, versoes: par };
}

// ---------- Tomada e bateria, conforme a motorização ----------
// "Precisa de tomada?" e "e se a bateria acabar?": a resposta sai do tipo de cada versão
// (Ultra-Híbrido/REEV, plug-in/PHEV, híbrido pleno/HEV, elétrico/BEV), com os números da ficha.

const SEM_TOMADA = /precisa (de )?(tomada|carregar|recarregar|ligar na tomada|wallbox|carregador)|(so|apenas|somente) (no posto|com gasolina|abastecendo|na gasolina)|sem (tomada|carregar|recarregar|wallbox)|nao (tenho|tem|vou ter) (onde (carregar|recarregar)|tomada|garagem|wallbox)|(obrigatorio|obrigado a) (carregar|ligar na tomada)|(carrega|liga) na tomada\?|tem (que|de) carregar/;
const BATERIA_ACABA = /(bateria|carga)\b.{0,25}\b(acabar|acaba|zerar|zera|terminar|termina|descarregar|descarrega|ficar vazia|esgotar)|acab(ar|ou) a (bateria|carga)|sem bateria|bateria (vazia|descarregada)/;
function perguntaReev(q) {
    if (SEM_TOMADA.test(q)) return "tomada";
    // "Preciso esperar a bateria acabar pra carregar?" é outra pergunta (vale para qualquer elétrico)
    if (BATERIA_ACABA.test(q) && !/esperar|antes de (carregar|recarregar)|(pra|para) (carregar|recarregar)/.test(q)) return "acaba";
    return null;
}

// A versão de que a pergunta fala: a citada; senão a mais eletrificada que ainda tem motor a combustão
const PRIORIDADE = { REEV: 4, PHEV: 3, HEV: 2, MHEV: 1, BEV: 0, ICE: -1 };
function versaoDaPergunta(m, vs, q) {
    const citada = vs.filter(v => norm(nomeCurto(m, v)).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !/^(shs|dm)$/.test(w)).some(w => new RegExp(`\\b${w}`).test(q)));
    if (citada.length === 1) return citada[0];
    if (/\beletrico\b/.test(q) && !/hibrido|reev|gerador|gasolina|plug/.test(q)) return vs.find(v => v.powertrain === "BEV") || null;
    if (/hibrido|reev|gerador|plug/.test(q)) return [...vs].sort((a, b) => (PRIORIDADE[b.powertrain] ?? -2) - (PRIORIDADE[a.powertrain] ?? -2))[0];
    return [...vs].sort((a, b) => (PRIORIDADE[b.powertrain] ?? -2) - (PRIORIDADE[a.powertrain] ?? -2))[0];
}

function respostaReev(cat, modelos, q, citarSpec) {
    const tipo = perguntaReev(q);
    if (!tipo || !modelos.length) return null;
    const { valorDe } = util();
    // Sem carro citado (modelos = a linha da loja): o primeiro que tem motor a combustão
    const candidatos = modelos.map(m => ({ m, vs: versoesDoModelo(cat, m) }));
    const alvo = modelos.length === 1 ? candidatos[0] : (candidatos.find(x => x.vs.some(v => v.powertrain === "REEV")) || candidatos.find(x => x.vs.some(v => ["PHEV", "HEV"].includes(v.powertrain))));
    if (!alvo) return null;
    const { m, vs } = alvo;
    const v = versaoDaPergunta(m, vs, q);
    if (!v) return null;
    const bev = vs.find(x => x.powertrain === "BEV" && x !== v);
    const spec = k => v.specs.find(s => s.key === k);
    const aut = spec("autonomia_inmetro") || spec("autonomia_wltp");
    const total = spec("autonomia_total_wltp") || spec("autonomia_total") || spec("autonomia_total_nedc");
    const refs = [...new Set([aut, total, spec("motor_combustao")].filter(Boolean).map(s => citarSpec(v, s)))].join("");
    // Todas as versões do mesmo tipo: fala do carro, não de uma versão ("o Jaecoo 7 é híbrido plug-in")
    const mesmoTipo = vs.every(x => x.powertrain === v.powertrain);
    const nome = mesmoTipo ? nomeModelo(cat, m) : `${nomeModelo(cat, m)} ${nomeCurto(m, v)}`;
    const curto = mesmoTipo ? nomeModelo(cat, m) : nomeCurto(m, v);
    const so = aut ? valorDe(aut) : null, tot = total ? valorDe(total) : null;
    const citouVersao = /hibrido|reev|gerador|plug|eletrico/.test(q);
    const doEletrico = bev && !citouVersao ? { v: ` O ${nomeModelo(cat, m)} ${nomeCurto(m, bev)}, esse sim, é recarregado só na tomada ou no eletroposto.`, c: ` Já o ${nomeCurto(m, bev)} é 100% elétrico, esse carrega na tomada.` } : { v: "", c: "" };
    let vendedor, cliente;
    const pt = v.powertrain;
    if (tipo === "tomada") {
        if (pt === "BEV") {
            vendedor = `**Precisa, sim:** o ${nome} é 100% elétrico. A recarga é em casa (tomada ou wallbox) ou no eletroposto.${so ? ` Com a bateria cheia ele roda ${so}.` : ""} ${refs}`.trim();
            cliente = `Precisa sim, ele é 100% elétrico: você carrega em casa, na tomada ou num wallbox, ou no eletroposto.${so ? ` Com a carga cheia ele roda ${so}.` : ""}`;
        } else if (pt === "REEV") {
            vendedor = `**Não precisa de tomada.** No ${nome} o motor a gasolina só gera energia, então dá para rodar só abastecendo no posto. Carregando na tomada, o cliente ${so ? `anda ${so} só no elétrico` : "roda mais no elétrico"} e gasta bem menos.${tot ? ` No total, com o gerador, chega a ${tot}.` : ""}${doEletrico.v} ${refs}`.trim();
            cliente = `${sortear(["Não precisa!", "Precisa não!"])} No ${curto} o motor a gasolina gera a energia, então dá pra rodar só abastecendo no posto. Se carregar na tomada, você ${so ? `anda ${so} só no elétrico` : "roda mais no elétrico"} e economiza ainda mais.${doEletrico.c}`;
        } else if (pt === "PHEV") {
            vendedor = `**Não precisa de tomada.** O ${nome} é híbrido plug-in: o motor a gasolina também move as rodas, então ele roda normalmente só abastecendo. Carregando na tomada, o cliente ${so ? `anda ${so} só no elétrico` : "roda mais no elétrico"} e gasta menos combustível.${tot ? ` No total chega a ${tot}.` : ""} ${refs}`.trim();
            cliente = `${sortear(["Não precisa!", "Precisa não!"])} O ${nomeModelo(cat, m)} é híbrido plug-in, então roda normal só com gasolina. Se carregar na tomada, você ${so ? `anda ${so} só no elétrico` : "roda mais no elétrico"} e economiza combustível.`;
        } else if (pt === "HEV" || pt === "MHEV") {
            vendedor = `**Não tem tomada.** O ${nome} é híbrido ${pt === "MHEV" ? "leve" : "pleno"}: a bateria se carrega sozinha, com o motor a gasolina e nas frenagens. É só abastecer. ${refs}`.trim();
            cliente = `Não precisa e nem tem onde ligar: o ${nomeModelo(cat, m)} é híbrido ${pt === "MHEV" ? "leve" : "pleno"}, a bateria carrega sozinha com o motor e nas frenagens. É só abastecer.`;
        } else return null;
    } else {
        if (pt === "BEV") {
            vendedor = `**Precisa recarregar:** o ${nome} é 100% elétrico, então a bateria precisa ser recarregada (em casa ou no eletroposto). O painel avisa bem antes e mostra os eletropostos no caminho.${so ? ` A autonomia é de ${so}.` : ""} ${refs}`.trim();
            cliente = `Por ser 100% elétrico, aí precisa recarregar, mas o carro avisa bem antes e mostra os eletropostos no caminho.${so ? ` Com a carga cheia ele roda ${so}.` : ""}`;
        } else if (pt === "REEV") {
            vendedor = `**Continua andando normalmente.** No ${nome}, quando a bateria baixa, o motor a gasolina liga e gera energia para o motor elétrico, que é quem move as rodas.${tot ? ` Por isso ele chega a ${tot} no total.` : ""} Basta abastecer.${bev && !citouVersao ? ` No ${nomeModelo(cat, m)} ${nomeCurto(m, bev)} (100% elétrico) não tem gerador: aí é recarregar na tomada ou no eletroposto.` : ""} ${refs}`.trim();
            cliente = `Ele continua andando normal! Quando a bateria baixa, o motor a gasolina liga e gera energia pro motor elétrico.${tot ? ` Por isso o ${curto} chega a ${tot} no total.` : ""} É só abastecer.`;
        } else if (pt === "PHEV" || pt === "HEV" || pt === "MHEV") {
            vendedor = `**Continua andando normalmente.** O ${nome} é híbrido${pt === "PHEV" ? " plug-in" : ""}: com a bateria baixa, ele passa a usar o motor a gasolina e segue como um híbrido.${tot ? ` No total chega a ${tot}.` : ""} ${refs}`.trim();
            cliente = `Ele continua andando normal! Com a bateria baixa, o motor a gasolina assume e ele segue como híbrido. É só abastecer.`;
        } else return null;
    }
    return { vendedor, cliente, versoes: [v] };
}

// ---------- Cor específica ----------

const CORES = { verde: "verde", roxo: "roxo", roxa: "roxo", preto: "preto", preta: "preto", branco: "branco", branca: "branco", cinza: "cinza",
    azul: "azul", prata: "prata", vermelho: "vermelho", vermelha: "vermelho", amarelo: "amarelo", amarela: "amarelo", dourado: "dourado",
    bege: "bege", marrom: "marrom", laranja: "laranja", grafite: "grafite", bicolor: "bicolor" };
function corPedida(q) {
    if (/intern|de dentro|interior|bancos?|acabamento/.test(q)) return null;
    for (const w of q.split(/[^a-z]+/)) if (CORES[w]) return { palavra: w, raiz: CORES[w] };
    return null;
}

// "Branco Arctic, Preto Andromeda e Azul Gaia (todas metálicas). O Branco vem com teto preto" -> os nomes das cores
function nomesDeCores(valor) {
    const primeira = String(valor).replace(/\([^)]*\)/g, "").split(/\.\s/)[0].replace(/^\d+ opç(ões|oes) de cor:?\s*/i, "");
    return [...new Set(primeira.split(/,|\se\s|:/).map(t => t.replace(/^mais\s+/i, "").trim()).filter(t => t && /^[A-ZÀ-Ý]/.test(t) && t.split(/\s+/).length <= 3))];
}

function respostaCor(cat, m, q, citarSpec) {
    const cor = corPedida(q);
    if (!cor || !/\btem\b|existe|vem|tem na|disponivel|\?/.test(q)) return null;
    const vs = versoesDoModelo(cat, m).filter(v => v.specs.some(s => s.key === "cores"));
    if (!vs.length) return null;
    const achadas = vs.map(v => {
        const s = v.specs.find(x => x.key === "cores");
        const nomes = nomesDeCores(s.value);
        const bate = nomes.filter(n => norm(n).split(/\s+/).some(w => CORES[w] === cor.raiz || w === cor.raiz) || (cor.raiz === "bicolor" && /bicolor|teto preto/i.test(String(s.value))));
        return { v, s, bate };
    });
    const com = achadas.filter(x => x.bate.length);
    const sem = achadas.filter(x => !x.bate.length);
    const corNome = cor.raiz === "bicolor" ? "bicolor" : cor.raiz;
    if (com.length) {
        const nomes = [...new Set(com.flatMap(x => x.bate))];
        const todas = !sem.length;
        const onde = todas ? (vs.length > 1 ? " (nas versões " + vs.map(v => nomeCurto(m, v)).join(" e ") + ")" : "") : ` (só na versão ${com.map(x => nomeCurto(m, x.v)).join(" e ")})`;
        const refs = com.map(x => citarSpec(x.v, x.s)).join("");
        return {
            vendedor: `**Tem sim:** ${nomes.join(" e ")}${onde}. ${refs}`.trim(),
            cliente: `Tem sim! O ${nomeModelo(cat, m)} vem ${nomes.length > 1 ? "nas cores" : "no"} ${nomes.join(" e ")}${todas ? "" : `, na versão ${com.map(x => nomeCurto(m, x.v)).join(" e ")}`}.`,
            aviso: null
        };
    }
    const lista = [...new Set(achadas.flatMap(x => nomesDeCores(x.s.value)))];
    const refs = achadas.map(x => citarSpec(x.v, x.s)).join("");
    return {
        vendedor: `**Não aparece na ficha:** o ${nomeModelo(cat, m)} não tem ${corNome} entre as cores cadastradas. As cores são: ${lista.join(", ")}. ${refs}`.trim(),
        cliente: `Em ${corNome} o ${nomeModelo(cat, m)} não vem, mas tem ${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}.`,
        aviso: "Confira na loja se não chegou cor nova antes de dizer que não tem."
    };
}

module.exports = { argumentosRelevantes, relevancia, diferencaVersoes, versoesComparadas, respostaReev, perguntaReev, respostaCor, corPedida };
