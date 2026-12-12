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
    const titulo = `**${m.name} ${na} x ${m.name} ${nb}**`;
    const conceito = bev && reev ? `\n\n**Na prática:** o ${nomeCurto(m, bev)} roda só com a energia da bateria e é recarregado na tomada ou no eletroposto. O ${nomeCurto(m, reev)} também é sempre movido pelo motor elétrico, mas tem um motor a gasolina que só gera energia: na cidade roda no elétrico e na estrada não depende de eletroposto.` : "";
    return { vendedor: `${titulo}\n${linhas.join("\n")}${conceito}`, cliente, versoes: par };
}

// ---------- Ultra-Híbrido (REEV): tomada e bateria ----------

const SEM_TOMADA = /precisa (de )?(tomada|carregar|recarregar|ligar na tomada|wallbox|carregador)|(so|apenas|somente) (no posto|com gasolina|abastecendo|na gasolina)|sem (tomada|carregar|recarregar|wallbox)|nao (tenho|tem|vou ter) (onde (carregar|recarregar)|tomada|garagem|wallbox)|(obrigatorio|obrigado a) (carregar|ligar na tomada)/;
const BATERIA_ACABA = /(bateria|carga)\b.{0,25}\b(acabar|acaba|zerar|zera|terminar|termina|descarregar|descarrega|ficar vazia|esgotar)|acab(ar|ou) a (bateria|carga)|sem bateria|bateria (vazia|descarregada)/;
function perguntaReev(q) {
    if (SEM_TOMADA.test(q)) return "tomada";
    // "Preciso esperar a bateria acabar pra carregar?" é outra pergunta (vale para qualquer elétrico)
    if (BATERIA_ACABA.test(q) && !/esperar|antes de (carregar|recarregar)|(pra|para) (carregar|recarregar)/.test(q)) return "acaba";
    return null;
}

function respostaReev(cat, modelos, q, citarSpec) {
    const tipo = perguntaReev(q);
    if (!tipo) return null;
    const { valorDe } = util();
    const comReev = modelos.map(m => ({ m, vs: versoesDoModelo(cat, m) })).filter(x => x.vs.some(v => v.powertrain === "REEV"));
    if (!comReev.length) return null;
    // Perguntou do Elétrico (sem citar o híbrido): não é pergunta do Ultra-Híbrido
    if (/\beletrico\b/.test(q) && !/hibrido|reev|gerador|gasolina/.test(q)) return null;
    const { m, vs } = comReev[0];
    const reev = vs.find(v => v.powertrain === "REEV");
    const bev = vs.find(v => v.powertrain === "BEV");
    const spec = k => reev.specs.find(s => s.key === k);
    const aut = spec("autonomia_inmetro") || spec("autonomia_wltp");
    const total = spec("autonomia_total_wltp") || spec("autonomia_total");
    const motor = spec("motor_combustao");
    const refs = [...new Set([aut, total, motor].filter(Boolean).map(s => citarSpec(reev, s)))].join("");
    const nomeR = `${m.name} ${nomeCurto(m, reev)}`;
    const so = aut ? valorDe(aut) : null, tot = total ? valorDe(total) : null;
    const citouHibrido = /hibrido|reev|gerador/.test(q);
    const doEletrico = bev && !citouHibrido ? ` O ${m.name} ${nomeCurto(m, bev)}, esse sim, é recarregado só na tomada ou no eletroposto.` : "";
    let vendedor, cliente;
    if (tipo === "tomada") {
        vendedor = `**Não precisa de tomada.** No ${nomeR} o motor a gasolina só gera energia, então dá para rodar só abastecendo no posto. Carregando na tomada, o cliente ${so ? `anda ${so} só no elétrico` : "roda mais no elétrico"} e gasta bem menos.${tot ? ` No total, com o gerador, chega a ${tot}.` : ""}${doEletrico} ${refs}`.trim();
        cliente = `${sortear(["Não precisa!", "Precisa não!"])} No ${nomeCurto(m, reev)} o motor a gasolina gera a energia, então dá pra rodar só abastecendo no posto. Se carregar na tomada, você ${so ? `anda ${so} só no elétrico` : "roda mais no elétrico"} e economiza ainda mais.`;
        if (doEletrico) cliente += ` Já o ${nomeCurto(m, bev)} é 100% elétrico, esse carrega na tomada.`;
    } else {
        vendedor = `**Continua andando normalmente.** No ${nomeR}, quando a bateria baixa, o motor a gasolina liga e gera energia para o motor elétrico, que é quem move as rodas.${tot ? ` Por isso ele chega a ${tot} no total.` : ""} Basta abastecer.${doEletrico ? ` No ${m.name} ${nomeCurto(m, bev)} (100% elétrico) não tem gerador: aí é recarregar na tomada ou no eletroposto.` : ""} ${refs}`.trim();
        cliente = `Ele continua andando normal! Quando a bateria baixa, o motor a gasolina liga e gera energia pro motor elétrico.${tot ? ` Por isso o ${nomeCurto(m, reev)} chega a ${tot} no total.` : ""} É só abastecer.`;
    }
    return { vendedor, cliente, versoes: [reev] };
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

function respostaCor(cat, m, q, citarSpec) {
    const cor = corPedida(q);
    if (!cor || !/\btem\b|existe|vem|tem na|disponivel|\?/.test(q)) return null;
    const vs = versoesDoModelo(cat, m).filter(v => v.specs.some(s => s.key === "cores"));
    if (!vs.length) return null;
    const achadas = vs.map(v => {
        const s = v.specs.find(x => x.key === "cores");
        const nomes = String(s.value).replace(/\([^)]*\)/g, "").split(/,|\be\b|:/).map(t => t.trim()).filter(Boolean);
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
            cliente: `Tem sim! O ${m.name} vem ${nomes.length > 1 ? "nas cores" : "no"} ${nomes.join(" e ")}${todas ? "" : `, na versão ${com.map(x => nomeCurto(m, x.v)).join(" e ")}`}.`,
            aviso: null
        };
    }
    const lista = [...new Set(achadas.flatMap(x => String(x.s.value).replace(/\([^)]*\)/g, "").split(/,|\be\b/).map(t => t.trim()).filter(Boolean)))];
    const refs = achadas.map(x => citarSpec(x.v, x.s)).join("");
    return {
        vendedor: `**Não aparece na ficha:** o ${m.name} não tem ${corNome} entre as cores cadastradas. As cores são: ${lista.join(", ")}. ${refs}`.trim(),
        cliente: `Na cor ${corNome} o ${m.name} não vem, mas tem ${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}.`,
        aviso: "Confira na loja se não chegou cor nova antes de dizer que não tem."
    };
}

module.exports = { argumentosRelevantes, relevancia, diferencaVersoes, versoesComparadas, respostaReev, perguntaReev, respostaCor, corPedida };
