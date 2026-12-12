// Busca dentro da ficha cadastrada, sem IA paga. Usada pelo Assistente e pelo Copiloto.
// - "Tem X?": procura o item em qualquer texto da ficha (itens de série, ADAS, conectividade, bancos...)
// - Perguntas sobre a loja toda: "qual tem mais autonomia?", "qual o mais barato?", "qual tem banco ventilado?"
// - Autonomia de dois carros lado a lado: só no elétrico e no total, separados
// Recebe a pergunta já passada pelo entender() (minúscula, sem acento, abreviações corrigidas).

const knowledge = require("../knowledge/knowledge.service");
const { versionFull } = require("../vehicles/vehicle.service");

const norm = t => knowledge.normalize(t);
const num = (n, casas = 1) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const reais = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
// Minúscula no começo, menos em sigla ("ADAS") e nome próprio ("Android Auto", "Apple CarPlay", "Sony")
const PROPRIOS = /^(Android|Apple|Google|Sony|Bose|Harman|Yamaha|Infinity|Leap|Alexa|Wi-?Fi|Bluetooth)\b/;
const minusculaInicial = t => t && !/^[A-ZÀ-Ý]{2}/.test(t) && !PROPRIOS.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
const lista = itens => (itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}` : itens[0] || "");

// ---------- Palavras ----------

const VAZIAS = new Set(("o a os as um uma uns umas de do da dos das no na nos nas em pra para por com sem ele ela eles elas esse essa esses essas "
    + "isso este esta aquele carro carros modelo modelos versao versoes ai la sim nao tambem ja mesmo algum alguma alguns voces voce loja "
    + "e ou que se ate ainda hoje agora tipo vem tem possui opcao opcoes suv suvs").split(" "));
const raiz = w => w.replace(/ois$/, "ol").replace(/(oes|aes|es|s)$/, "");
// Palavras longas pelas 6 primeiras letras: "ventilado" = "ventilação", "elétrico" = "elétrica", "câmeras" = "câmera"
const radical = w => (/^\d+$/.test(w) ? w : w.length >= 6 ? w.slice(0, 6) : raiz(w));
const palavras = t => norm(t).split(/[^a-z0-9]+/).filter(Boolean);

// Como o cliente chama o item -> como ele costuma estar escrito na ficha
const SINONIMOS = [
    { re: /\b(apple )?car ?play\b/, alt: ["carplay"] },
    { re: /\bandroid auto\b/, alt: ["android auto"] },
    { re: /porta malas (eletric|motoriz|automatic)\w*|tampa (traseira )?(eletric|motoriz)\w*|abertura eletrica (do )?porta malas/, alt: ["tampa traseira motorizada", "tampa traseira eletrica", "porta malas eletrico", "porta malas motorizado"] },
    { re: /carregador (de celular |do celular )?(por |de )?(inducao|sem fio|wireless)|carregamento (por inducao|sem fio)|\binducao\b/, alt: ["inducao", "carregador sem fio", "carregamento sem fio"] },
    { re: /camera (de )?360|visao (de )?360|360 graus/, alt: ["360", "540"] }, // câmera 540° inclui a visão 360°
    { re: /camera de re|camera traseira/, alt: ["camera de re", "camera traseira", "360"] },
    { re: /piloto automatico|controle de cruzeiro|\bacc\b/, alt: ["piloto automatico", "controle de cruzeiro"] },
    { re: /partida sem chave|chave presencial|keyless|entrada sem chave/, alt: ["chave presencial", "partida sem chave", "keyless", "entrada sem chave"] },
    { re: /chave (digital|no celular|pelo celular)/, alt: ["chave digital"] },
    { re: /head ?up|\bhud\b/, alt: ["head up", "hud"] },
    { re: /\bv2l\b|tomada (no carro|externa)|alimentar aparelhos/, alt: ["v2l"] },
    { re: /frenagem (automatica|autonoma)|\baeb\b/, alt: ["frenagem automatica", "frenagem autonoma"] },
    { re: /\bbancos? (ventilad|refrigerad)\w*/, alt: ["banco ventilacao", "bancos ventilados"] },
    { re: /\bbancos? (aquecid|com aquecimento)\w*/, alt: ["banco aquecimento"] }
];

// ---------- "Tem X?" ----------

// Assuntos que já têm resposta própria: o "tem X?" não se mete
const NAO_E_ITEM = /^(mais|menos|maior|menor|melhor|quant|qual|quais|que)\b|garantia|desconto|estoque|entrega|test ?drive|preco|valor|financ|parcela|\bcor(es)?\b|versao|versoes|autonomia|bateria de|lugares|consumo|seguro\b/;

// O que vem depois de "tem", "vem com", "possui"... sem o nome do carro e as palavras vazias
function termoTem(q, ignorar = [], { simNao = false } = {}) {
    const m = ` ${q} `.match(/\s(?:tem|possui|vem com|ja vem com|conta com|e equipado com|traz)\s+(.+)$/);
    if (!m) return null;
    // Sobre um carro, só a pergunta de sim ou não ("o C10 tem X?"); "quantos lugares tem o C10?" é outra conversa
    if (simNao && /\b(quant\w*|qual|quais|que|como|onde)\b/.test(` ${q} `.slice(0, m.index + 1))) return null;
    const bruto = m[1].replace(/[?!.]/g, " ").trim();
    if (NAO_E_ITEM.test(bruto)) return null;
    // Tira o nome do carro e da versão só onde aparecem inteiros ("c10 eletrico"), para não perder o "elétrico" de "porta-malas elétrico"
    let texto = ` ${palavras(bruto).join(" ")} `;
    for (const nome of [...new Set(ignorar.map(n => palavras(n).join(" ")).filter(Boolean))].sort((a, b) => b.length - a.length)) {
        texto = texto.split(` ${nome} `).join(" ");
    }
    const resto = texto.trim().split(/\s+/).filter(w => w && !VAZIAS.has(w) && (w.length >= 2 || /\d/.test(w)));
    if (!resto.length) return null;
    return resto.join(" ");
}

// Formas de procurar o termo na ficha (o termo mesmo ou o jeito que a ficha costuma escrever)
function alternativas(termo) {
    const sin = SINONIMOS.find(s => s.re.test(termo));
    const alts = sin ? [termo, ...sin.alt] : [termo];
    return alts.map(a => palavras(a).filter(w => !VAZIAS.has(w)).map(radical)).filter(a => a.length);
}

const limparTrecho = t => minusculaInicial(String(t).trim().replace(/^(e|com)\s+/i, "").replace(/\.$/, ""));

// O termo aparece no texto? (para não mandar ao cliente uma resposta que não fala do item)
function termoPresente(texto, termo) {
    const tem = new Set(palavras(texto).map(radical));
    return alternativas(termo).some(alt => alt.some(w => tem.has(w)));
}
// "bancos: aquecimento e ventilação" (vendedor)
const itemTexto = a => `${minusculaInicial(a.rotulo)}: ${a.trecho}`;
// "O C10 vem com carregador por indução" / "No Omoda 7, bancos: dianteiros com ajuste elétrico e ventilação" (cliente)
const itemFrase = (nome, a) => (a.direto ? `O ${nome} vem com ${a.trecho}` : `No ${nome}, ${a.rotulo.toLowerCase()}: ${a.trecho}`);
// Entre os trechos achados, o mais curto que diz o item sozinho
const melhorAchado = achados => [...achados].sort((x, y) => (y.direto - x.direto) || x.trecho.length - y.trecho.length)[0];

// Divide o texto da ficha em pedaços, sem cortar dentro de parênteses
// ("Pacote (piloto, frenagem e faixa) e câmera 540°" não vira "faixa) e câmera 540°")
function pedacos(valor, separador) {
    const saida = [];
    let atual = "", nivel = 0;
    for (let i = 0; i < valor.length; i++) {
        const ch = valor[i];
        if (ch === "(") nivel++;
        else if (ch === ")") nivel = Math.max(0, nivel - 1);
        if (nivel === 0) {
            const m = valor.slice(i).match(separador);
            if (m && m.index === 0) { saida.push(atual); atual = ""; i += m[0].length - 1; continue; }
        }
        atual += ch;
    }
    saida.push(atual);
    return saida.map(t => t.trim()).filter(Boolean);
}

// Procura o termo nas versões: devolve, por versão, o trecho da ficha que tem o item (ou null)
function procurarItem(versoes, termo) {
    const alts = alternativas(termo);
    if (!alts.length) return versoes.map(v => ({ v, achado: null }));
    return versoes.map(v => {
        let comRotulo = null;
        for (const s of v.specs || []) {
            const valor = String(s.value ?? "");
            if (!/[a-zà-ú]/i.test(valor)) continue; // só textos (números têm resposta própria)
            const rotulo = String(s.label || "").replace(/\s*\([^)]*\)/g, "");
            const doRotulo = new Set(palavras(rotulo).map(radical));
            for (const pedaco of pedacos(valor, /^(;|,(?!\d)|\.\s+(?=[A-ZÀ-Ý]))/)) {
                const doPedaco = new Set(palavras(pedaco).map(radical));
                if (!doPedaco.size) continue;
                for (const alt of alts) {
                    // direto: o pedaço sozinho já diz o item ("carregador por indução de 50 W");
                    // em "pacote (…) e câmera 540°", fica só a parte do item ("câmera 540°")
                    if (alt.every(w => doPedaco.has(w))) {
                        // (só em trecho longo ou com parênteses: "Android Auto e Apple CarPlay sem fio" fica inteiro)
                        const longo = pedaco.length > 60 || /\(/.test(pedaco);
                        const parte = !longo ? pedaco : pedacos(pedaco, /^\s+e\s+/).filter(t => { const d = new Set(palavras(t).map(radical)); return alt.every(w => d.has(w)); })
                            .sort((a, b) => a.length - b.length)[0] || pedaco;
                        return { v, achado: { spec: s, trecho: limparTrecho(parte), rotulo, direto: true } };
                    }
                    // com o nome do campo: "Bancos" + "aquecimento e ventilação" = banco ventilado
                    if (!comRotulo && alt.every(w => doPedaco.has(w) || doRotulo.has(w)) && alt.some(w => doPedaco.has(w))) {
                        comRotulo = { spec: s, trecho: limparTrecho(pedaco), rotulo, direto: false };
                    }
                }
            }
        }
        return { v, achado: comRotulo };
    });
}

// ---------- Nomes ----------

const marcaDe = (cat, m) => cat.brands.find(b => b.id === m.brandId)?.name || "";
const nomeCompleto = (cat, m) => `${marcaDe(cat, m)} ${m.name}`.trim();
// Como o cliente chama: "C10", "Jaecoo 7", "Omoda 5", "Song Plus"
function apelido(cat, m) {
    const marca = marcaDe(cat, m);
    const p = m.name.split(" ");
    if (/^\d/.test(p[0]) || p[0].length <= 2) return `${marca} ${p[0]}`.trim();
    return p.slice(0, 2).filter(x => !/^(dm-i|awd|hev|phev|hybrid|shs.*)$/i.test(x)).join(" ") || p[0];
}
// "C10 Ultra-Híbrido" -> "Ultra-Híbrido"; "7 SHS Luxury" -> "SHS Luxury"
const versaoCurta = (m, v) => (v.name.startsWith(m.name) ? (v.name.slice(m.name.length).trim() || v.name) : v.name);
const nomeVersao = (cat, m, v) => `${marcaDe(cat, m)} ${v.name}`.trim();

// ---------- Números ----------

const spec = (v, k) => (v.specs || []).find(s => s.key === k) || null;
const temNumero = s => s && typeof s.numeric === "number";
function fmt(s) {
    if (!temNumero(s)) return String(s?.value ?? "");
    if (s.unit === "mm") return `${num(s.numeric / 1000, 2)} m`;
    if (s.unit === "pol") return `${num(s.numeric)} polegadas`;
    if (s.unit === "L") return `${num(s.numeric, 0)} litros`;
    return `${num(s.numeric)}${s.unit ? " " + s.unit : ""}`;
}

// Autonomia de uma versão: só no elétrico e no total (com o motor a combustão), com a medição de cada uma
function autonomiaDaVersao(v) {
    const pegar = opcoes => {
        for (const [k, medida] of opcoes) { const s = spec(v, k); if (temNumero(s)) return { km: s.numeric, medida, spec: s }; }
        return null;
    };
    const el = pegar([["autonomia_inmetro", "Inmetro"], ["autonomia_wltp", "WLTP"]]);
    const tot = pegar([["autonomia_total_wltp", "WLTP"], ["autonomia_total_nedc", "NEDC"], ["autonomia_total", null]]);
    const cidade = spec(v, "consumo_cidade_kml");
    return { v, tipo: v.powertrain, el, tot, cidade: temNumero(cidade) ? cidade : null };
}
// Total de quem anda mais longe: no híbrido, com o motor a combustão; no 100% elétrico, a própria bateria
const totalDe = a => a.tot || (a.tipo === "BEV" ? a.el : null);
const maior = (itens, f) => itens.filter(f).reduce((best, x) => (!best || f(x).km > f(best).km ? x : best), null);
const medidaTexto = m => (m === "Inmetro" ? "Inmetro" : m === "WLTP" ? "WLTP, medição europeia" : m === "NEDC" ? "NEDC, medição chinesa" : "a ficha não diz a medição");

// ---------- Autonomia de dois carros ----------

function compararAutonomia(cat, a, versoesA, b, versoesB) {
    const lado = (m, versoes) => ({ m, nome: nomeCompleto(cat, m), curto: apelido(cat, m), itens: versoes.map(autonomiaDaVersao) });
    const A = lado(a, versoesA), B = lado(b, versoesB);
    const melhor = (X, f) => maior(X.itens, f);
    const disputa = f => {
        const ma = melhor(A, f), mb = melhor(B, f);
        if (!ma || !mb) return { a: ma, b: mb, vence: null };
        const ka = f(ma).km, kb = f(mb).km;
        return { a: ma, b: mb, vence: ka > kb ? "a" : kb > ka ? "b" : "empate" };
    };
    const el = disputa(x => x.el);
    const tot = disputa(totalDe);
    const temHibrido = [...A.itens, ...B.itens].some(x => x.tot);
    return { A, B, el, tot, temHibrido };
}

// Versões com o mesmo valor ficam juntas: "338 km no Elétrico e 111 km no Ultra-Híbrido" ou "79 km nas 3 versões"
function valoresPorVersao(lado, f) {
    const grupos = [];
    for (const x of lado.itens) {
        const s = f(x);
        if (!s) continue;
        let g = grupos.find(y => y.km === s.km && y.medida === s.medida);
        if (!g) grupos.push(g = { km: s.km, medida: s.medida, versoes: [], itens: [] });
        g.versoes.push(versaoCurta(lado.m, x.v));
        g.itens.push({ x, s });
    }
    return grupos.sort((p, q) => q.km - p.km);
}
function textoGrupos(grupos, total, comVersao = true) {
    if (!grupos.length) return "";
    if (grupos.length === 1 || !comVersao) return `${total ? "até " : ""}${num(grupos[0].km, 0)} km`;
    return lista(grupos.map(g => `${total ? "até " : ""}${num(g.km, 0)} km ${g.versoes.length > 1 ? "nas versões" : "no"} ${lista(g.versoes)}`));
}

// Para o vendedor (Assistente), com as fontes [1], [2]
function autonomiaVendedor(cat, c, citar) {
    const { A, B, el, tot } = c;
    const ref = (lado, itens) => [...new Set(itens.map(({ x, s }) => citar({ titulo: nomeVersao(cat, lado.m, x.v), fonte: s.source, status: s.status, updatedAt: s.updatedAt, texto: `${s.label}: ${fmt(s)}` })))].join("");
    const resumo = [];
    const quem = v => (v === "a" ? A.curto : B.curto);
    if (el.vence === "empate") resumo.push("só no elétrico, os dois empatam");
    else if (el.vence) resumo.push(`só no elétrico, o ${quem(el.vence)} roda mais`);
    else if (el.a || el.b) resumo.push(`só o ${el.a ? A.curto : B.curto} roda no modo elétrico`);
    if (c.temHibrido && tot.vence === "empate") resumo.push("no total, empatam");
    else if (c.temHibrido && tot.vence) resumo.push(`no total, com o motor a gasolina, o ${quem(tot.vence)} vai mais longe`);

    let texto = `**Autonomia: ${A.nome} x ${B.nome}**`;
    if (resumo.length) texto += `\n\n**Resposta:** ${resumo.join("; ")}.`;

    const linhasEl = [A, B].map(lado => {
        const g = valoresPorVersao(lado, x => x.el);
        if (!g.length) {
            const cid = lado.itens.find(x => x.cidade)?.cidade;
            return `• ${lado.nome}: híbrido sem tomada, não roda só no elétrico${cid ? `; faz ${fmt(cid)} na cidade` : ""}`;
        }
        const med = [...new Set(g.map(x => x.medida))];
        return `• ${lado.nome}: ${textoGrupos(g, false)} (${med.map(medidaTexto).join(" / ")}) ${ref(lado, g.flatMap(x => x.itens))}`;
    });
    texto += `\n\n**Só no elétrico**\n${linhasEl.join("\n")}`;

    if (c.temHibrido) {
        const medidas = new Set();
        const linhasTot = [A, B].map(lado => {
            const g = valoresPorVersao(lado, x => x.tot);
            if (!g.length) {
                const soEletrico = lado.itens.every(x => x.tipo === "BEV");
                const melhorEl = maior(lado.itens, x => x.el);
                return soEletrico && melhorEl ? `• ${lado.nome}: ${num(melhorEl.el.km, 0)} km, é 100% elétrico (não tem motor a gasolina)` : null;
            }
            g.forEach(x => medidas.add(x.medida));
            return `• ${lado.nome}: ${textoGrupos(g, true)} (${[...new Set(g.map(x => x.medida))].map(medidaTexto).join(" / ")}) ${ref(lado, g.flatMap(x => x.itens))}`;
        }).filter(Boolean);
        texto += `\n\n**No total, com o motor a gasolina**\n${linhasTot.join("\n")}`;
        if (medidas.size > 1) texto += "\n\nAtenção: os totais vêm de medições diferentes. Use como referência, não como disputa exata de quilômetros.";
    }
    return texto;
}

// Para o cliente (Copiloto): uma resposta direta
function autonomiaCliente(cat, c) {
    const { A, B, el, tot } = c;
    const partes = [];
    const lados = { a: A, b: B };
    const contra = o => (o === "a" ? "b" : "a");
    const gA = valoresPorVersao(A, x => x.el), gB = valoresPorVersao(B, x => x.el);
    if (el.vence === "empate") partes.push(`Só no elétrico, os dois empatam: ${num(el.a.el.km, 0)} km.`);
    else if (el.vence) {
        const W = lados[el.vence], L = lados[contra(el.vence)];
        const gW = el.vence === "a" ? gA : gB, gL = el.vence === "a" ? gB : gA;
        partes.push(`Só no elétrico, o ${W.curto} roda mais: ${textoGrupos(gW, false)}, contra ${textoGrupos(gL, false)} do ${L.curto}.`);
    } else if (el.a || el.b) {
        const W = el.a ? A : B;
        partes.push(`O ${W.curto} roda ${num((el.a || el.b).el.km, 0)} km só no elétrico; o ${(el.a ? B : A).curto} é híbrido sem tomada.`);
    }
    if (c.temHibrido && tot.vence && tot.vence !== "empate") {
        const W = lados[tot.vence], L = lados[contra(tot.vence)];
        const xw = tot[tot.vence], xl = tot[contra(tot.vence)];
        const versaoL = L.itens.length > 1 ? ` ${versaoCurta(L.m, xl.v)}` : "";
        const versaoW = W.itens.length > 1 && W.itens.some(x => x !== xw && totalDe(x)) ? ` ${versaoCurta(W.m, xw.v)}` : "";
        const lHibrido = Boolean(xl.tot);
        partes.push(lHibrido
            ? `No total, com o motor a gasolina, o ${W.curto}${versaoW} vai mais longe: até ${num(totalDe(xw).km, 0)} km, contra ${num(totalDe(xl).km, 0)} km do ${L.curto}${versaoL}.`
            : `Contando com o motor a gasolina, o ${W.curto}${versaoW} chega a ${num(totalDe(xw).km, 0)} km no total.`);
    } else if (c.temHibrido && tot.vence === "empate") partes.push(`No total, os dois chegam a ${num(totalDe(tot.a).km, 0)} km.`);
    if (!partes.length) return null;
    const medidas = new Set([...A.itens, ...B.itens].map(x => x.tot?.medida).filter(x => x !== undefined));
    return { texto: partes.join(" "), aviso: medidas.size > 1 ? "Os totais de autonomia vêm de medições diferentes: use como referência." : null };
}

// ---------- Loja toda ----------

// O que a pergunta quer ranquear
const RANKINGS = [
    { tipo: "autonomia", termos: /autonomia|alcance|roda mais|anda mais|vai mais longe|mais km/ },
    { tipo: "preco", ordem: "asc", termos: /mais barat|menor preco|mais em conta|mais acessivel|preco mais baixo|mais economico no preco|de entrada/ },
    { tipo: "preco", ordem: "desc", termos: /mais car[oa]\b|topo de linha|mais top|preco mais alto/ },
    { chave: "potencia_cv", titulo: "Mais potentes", ordem: "desc", termos: /mais potente|mais forte|mais cavalos|mais potencia|maior potencia/, rotulo: "mais potente", frase: s => `${fmt(s).replace(" cv", "")} cv de potência` },
    { chave: "torque_nm", titulo: "Mais torque", ordem: "desc", termos: /mais torque|maior torque/, rotulo: "com mais torque", frase: s => `${fmt(s)} de torque` },
    { chave: "dc_30_80_min", titulo: "Recarga rápida mais curta", ordem: "asc", termos: /(re)?carreg\w* mais rapid|recarga mais rapida|carreg\w* em menos tempo/, rotulo: "que carrega mais rápido", frase: s => `de 30% a 80% em ${num(s.numeric, 0)} minutos` },
    { chave: "zero_100", titulo: "Mais rápidos (0 a 100 km/h)", ordem: "asc", termos: /^(?!.*carreg)(?=.*(mais rapido|acelera mais|mais veloz|melhor (aceleracao|arrancada)|mais arranque))/, rotulo: "mais rápido", frase: s => `faz de 0 a 100 em ${num(s.numeric)} segundos` },
    { chave: "porta_malas_l", titulo: "Maiores porta-malas", ordem: "desc", termos: /maior porta-malas|porta-malas maior|mais porta-malas|cabe mais (mala|bagagem)/, rotulo: "com o maior porta-malas", frase: s => `porta-malas de ${fmt(s)}` },
    { chave: "entre_eixos_mm", titulo: "Mais espaçosos (entre-eixos)", ordem: "desc", termos: /mais espacoso|mais espaco|maior (carro|suv|modelo)|mais grande|mais amplo/, rotulo: "mais espaçoso", frase: s => `${fmt(s)} de entre-eixos` },
    { chave: "bateria_kwh", titulo: "Maiores baterias", ordem: "desc", termos: /maior bateria|bateria maior|mais bateria/, rotulo: "com a maior bateria", frase: s => `bateria de ${fmt(s)}` },
    { chave: "airbags", titulo: "Mais airbags", ordem: "desc", termos: /mais airbags|mais seguro/, rotulo: "com mais airbags", frase: s => `${num(s.numeric, 0)} airbags` },
    { chave: "tela_central_pol", titulo: "Maiores telas", ordem: "desc", termos: /maior tela|tela maior/, rotulo: "com a maior tela", frase: s => `central de ${fmt(s)}` },
    { chave: "altura_solo_mm", titulo: "Mais altos do chão", ordem: "desc", termos: /mais alto do chao|maior altura do solo|mais vao livre/, rotulo: "mais alto do chão", frase: s => `${num(s.numeric / 10, 0)} cm de altura do solo` }
];
const PERGUNTA_LOJA = /\b(carro|carros|modelo|modelos|suv|suvs|loja|voces|de todos|catalogo|opcao|opcoes|algum|alguma)\b/;
const PERGUNTA_QUAL = /\b(qual|quais|que carro|que modelo|algum|alguma|tem carro|tem modelo|voces tem)\b/;

const modelosDaLoja = cat => cat.models.filter(m => cat.brands.find(b => b.id === m.brandId)?.own && m.soldInBrazil !== false);
const versoesDoModelo = (cat, m) => cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v));

// É pergunta sobre a loja toda? Só quando a pergunta não cita carro.
// citaLoja: falou "carro", "modelo", "loja"... (sem isso, só vale se a conversa também não tiver carro)
function ehPerguntaLoja(q, { semCarroNaConversa = true } = {}) {
    if (!PERGUNTA_QUAL.test(q) && !/\b(tem|possui)\b/.test(q)) return false;
    if (!PERGUNTA_LOJA.test(q) && !semCarroNaConversa) return false;
    return Boolean(RANKINGS.find(r => r.termos.test(q)) || /(\d+) lugares|mais lugares|7 lugares/.test(q) || termoTem(q));
}

function perguntaLoja(cat, q) {
    const modelos = modelosDaLoja(cat);
    if (!modelos.length) return null;
    const porModelo = modelos.map(m => ({ m, versoes: versoesDoModelo(cat, m) }));

    // Quantos lugares
    const lug = q.match(/(\d+) lugares/);
    if (lug || /mais lugares/.test(q)) {
        const minimo = lug ? Number(lug[1]) : 0;
        const itens = porModelo.map(({ m, versoes }) => {
            const melhores = versoes.map(v => ({ v, s: spec(v, "lugares") })).filter(x => temNumero(x.s)).sort((a, b) => b.s.numeric - a.s.numeric);
            return melhores[0] ? { m, ...melhores[0] } : null;
        }).filter(Boolean);
        const pedidos = minimo ? itens.filter(x => x.s.numeric >= minimo) : itens.filter(x => x.s.numeric === Math.max(...itens.map(y => y.s.numeric)));
        return { tipo: "lugares", minimo, itens: pedidos.sort((a, b) => b.s.numeric - a.s.numeric) };
    }

    const r = RANKINGS.find(x => x.termos.test(q));
    if (r?.tipo === "autonomia") {
        const melhorDe = f => porModelo.map(({ m, versoes }) => {
            const x = maior(versoes.map(autonomiaDaVersao), f);
            return x ? { m, v: x.v, a: f(x) } : null;
        }).filter(Boolean).sort((p, q2) => q2.a.km - p.a.km).slice(0, 3);
        const totais = porModelo.map(({ m, versoes }) => {
            const x = maior(versoes.map(autonomiaDaVersao), y => y.tot);
            return x ? { m, v: x.v, a: x.tot } : null;
        }).filter(Boolean).sort((p, q2) => q2.a.km - p.a.km).slice(0, 3);
        return { tipo: "autonomia", eletrico: melhorDe(x => x.el), total: totais };
    }
    if (r?.tipo === "preco") {
        const itens = porModelo.map(({ m, versoes }) => {
            const vs = versoes.filter(v => v.price != null).sort((a, b) => (r.ordem === "asc" ? a.price - b.price : b.price - a.price));
            return vs[0] ? { m, v: vs[0] } : null;
        }).filter(Boolean).sort((a, b) => (r.ordem === "asc" ? a.v.price - b.v.price : b.v.price - a.v.price)).slice(0, 3);
        return itens.length ? { tipo: "preco", ordem: r.ordem, itens } : null;
    }
    if (r?.chave) {
        const melhor = (p, q2) => (r.ordem === "asc" ? p.s.numeric - q2.s.numeric : q2.s.numeric - p.s.numeric);
        const itens = porModelo.map(({ m, versoes }) => {
            const vs = versoes.map(v => ({ v, s: spec(v, r.chave) })).filter(x => temNumero(x.s)).sort(melhor);
            return vs[0] ? { m, ...vs[0] } : null;
        }).filter(Boolean).sort(melhor).slice(0, 3);
        return itens.length ? { tipo: "ranking", r, itens } : null;
    }

    // "Qual tem banco ventilado?", "algum tem carregador por indução?"
    const termo = termoTem(q);
    if (!termo) return null;
    const achados = [], semItem = [];
    for (const { m, versoes } of porModelo) {
        const res = procurarItem(versoes, termo);
        const com = res.filter(x => x.achado);
        if (com.length) achados.push({ m, com, todas: com.length === versoes.length, total: versoes.length });
        else semItem.push(m);
    }
    return { tipo: "item", termo, achados, semItem };
}

// Para o vendedor (Assistente)
function lojaVendedor(cat, r, citar) {
    const cita = (m, v, s, texto) => citar({ titulo: nomeVersao(cat, m, v), fonte: s?.source || v.source, status: s?.status || v.priceStatus, updatedAt: s?.updatedAt || v.updatedAt, texto, tipo: s ? "Ficha técnica" : "Preço" });
    const rodape = "\n\nConta só os modelos da loja, pela ficha cadastrada.";
    if (r.tipo === "autonomia") {
        if (!r.eletrico.length && !r.total.length) return null;
        let t = "**Mais autonomia na loja**";
        if (r.eletrico.length) t += `\n\n**Só no elétrico**\n${r.eletrico.map((x, i) => `${i + 1}. **${nomeVersao(cat, x.m, x.v)}**: ${num(x.a.km, 0)} km (${medidaTexto(x.a.medida)}) ${cita(x.m, x.v, x.a.spec, `${x.a.spec.label}: ${fmt(x.a.spec)}`)}`).join("\n")}`;
        if (r.total.length) t += `\n\n**No total, com o motor a gasolina**\n${r.total.map((x, i) => `${i + 1}. **${nomeVersao(cat, x.m, x.v)}**: até ${num(x.a.km, 0)} km (${medidaTexto(x.a.medida)}) ${cita(x.m, x.v, x.a.spec, `${x.a.spec.label}: ${fmt(x.a.spec)}`)}`).join("\n")}`;
        if (new Set(r.total.map(x => x.a.medida)).size > 1) t += "\n\nAtenção: os totais vêm de medições diferentes. Use como referência.";
        return t + rodape;
    }
    if (r.tipo === "preco") {
        const titulo = r.ordem === "asc" ? "Mais em conta na loja" : "Preço mais alto na loja";
        return `**${titulo}**\n${r.itens.map((x, i) => `${i + 1}. **${nomeVersao(cat, x.m, x.v)}**: ${reais(x.v.price)} ${cita(x.m, x.v, null, `Preço: ${reais(x.v.price)}`)}`).join("\n")}` + rodape;
    }
    if (r.tipo === "ranking") {
        const titulo = `${r.r.titulo} da loja`;
        return `**${titulo}**\n${r.itens.map((x, i) => `${i + 1}. **${nomeVersao(cat, x.m, x.v)}**: ${r.r.frase(x.s)} ${cita(x.m, x.v, x.s, `${x.s.label}: ${fmt(x.s)}`)}`).join("\n")}` + rodape;
    }
    if (r.tipo === "lugares") {
        if (!r.itens.length) return `Nenhum modelo da loja tem ${r.minimo} lugares na ficha cadastrada.`;
        return `**${r.minimo ? `Com ${r.minimo} lugares ou mais` : "Com mais lugares"} na loja**\n${r.itens.map(x => `• **${nomeVersao(cat, x.m, x.v)}**: ${num(x.s.numeric, 0)} lugares ${cita(x.m, x.v, x.s, `Lugares: ${x.s.numeric}`)}`).join("\n")}` + rodape;
    }
    if (r.tipo === "item") {
        if (!r.achados.length) return `Não achei isso na ficha de nenhum modelo da loja. Antes de responder ao cliente, confirme com a fábrica ou cadastre o item no painel.`;
        const linhas = r.achados.map(({ m, com, todas, total }) => {
            const quem = todas ? `**${nomeCompleto(cat, m)}**${total > 1 ? ` (${total === 2 ? "as duas" : `as ${total}`} versões)` : ""}` : `**${com.map(x => nomeVersao(cat, m, x.v)).join(" e ")}**`;
            const x = com.find(y => y.achado === melhorAchado(com.map(z => z.achado)));
            return `• ${quem}: ${itemTexto(x.achado)} ${cita(m, x.v, x.achado.spec, `${x.achado.spec.label}: ${x.achado.spec.value}`)}`;
        });
        let t = `**Na ficha da loja, têm isso:**\n${linhas.join("\n")}`;
        if (r.semItem.length) t += `\n\nNão aparece na ficha: ${lista(r.semItem.map(m => nomeCompleto(cat, m)))}.`;
        return t;
    }
    return null;
}

// Para o cliente (Copiloto)
function lojaCliente(cat, r) {
    if (r.tipo === "autonomia") {
        const partes = [];
        const e = r.eletrico[0], t = r.total[0];
        if (e) partes.push(`Só no elétrico, quem roda mais é o ${apelido(cat, e.m)}${versoesDoModelo(cat, e.m).length > 1 ? ` ${versaoCurta(e.m, e.v)}` : ""}: ${num(e.a.km, 0)} km com uma carga${e.a.medida === "Inmetro" ? " pelo Inmetro" : ""}.`);
        if (t && (!e || t.a.km > e.a.km)) partes.push(`Contando com o motor a gasolina, o ${apelido(cat, t.m)}${versoesDoModelo(cat, t.m).length > 1 ? ` ${versaoCurta(t.m, t.v)}` : ""} vai mais longe: até ${num(t.a.km, 0)} km no total.`);
        return partes.length ? partes.join(" ") : null;
    }
    const nomeV = x => `${apelido(cat, x.m)}${versoesDoModelo(cat, x.m).length > 1 ? ` ${versaoCurta(x.m, x.v)}` : ""}`;
    if (r.tipo === "preco") {
        const x = r.itens[0];
        return r.ordem === "asc" ? `O mais em conta é o ${nomeV(x)}, por ${reais(x.v.price)}.` : `O topo de linha é o ${nomeV(x)}, por ${reais(x.v.price)}.`;
    }
    if (r.tipo === "ranking") {
        const x = r.itens[0];
        // Igual em todas as versões do modelo: não precisa dizer a versão
        const iguais = versoesDoModelo(cat, x.m).every(v => spec(v, r.r.chave)?.numeric === x.s.numeric);
        const nome = iguais ? apelido(cat, x.m) : nomeV(x);
        const quem = r.r.rotulo.startsWith("com ") ? `Quem tem ${r.r.rotulo.slice(4)} é o ${nome}` : `O ${r.r.rotulo} é o ${nome}`;
        return `${quem}: ${r.r.frase(x.s)}.`;
    }
    if (r.tipo === "lugares") {
        if (!r.itens.length) return null;
        const nomes = [...new Set(r.itens.map(x => apelido(cat, x.m)))];
        return `Temos sim: ${lista(nomes.map(n => `o ${n}`))} ${nomes.length > 1 ? "têm" : "tem"} ${num(r.itens[0].s.numeric, 0)} lugares.`;
    }
    if (r.tipo === "item") {
        if (!r.achados.length) return null;
        const nomes = r.achados.map(({ m, com, todas }) => (todas ? apelido(cat, m) : `${apelido(cat, m)} ${lista(com.map(x => versaoCurta(m, x.v)))}`));
        if (nomes.length === 1) return `Tem sim! ${itemFrase(nomes[0], melhorAchado(r.achados[0].com.map(x => x.achado)))}.`;
        return `Tem ${lista(nomes.map(n => `no ${n}`))}.`;
    }
    return null;
}

// ---------- "Tem X?" de um carro ----------

function itemDoModelo(cat, m, versoes, termo) {
    const res = procurarItem(versoes, termo);
    const com = res.filter(x => x.achado), sem = res.filter(x => !x.achado);
    return { m, com, sem, todas: !sem.length };
}

function itemVendedor(cat, itens, citar) {
    const achou = itens.filter(i => i.com.length);
    if (!achou.length) return null;
    const linhas = [];
    for (const i of itens) {
        // Mesmo trecho em todas as versões: uma linha só
        const trechos = [...new Set(i.com.map(x => itemTexto(x.achado)))];
        if (i.todas && trechos.length === 1) {
            const refs = i.com.map(x => citar({ titulo: nomeVersao(cat, i.m, x.v), fonte: x.achado.spec.source, status: x.achado.spec.status, updatedAt: x.achado.spec.updatedAt, texto: `${x.achado.spec.label}: ${x.achado.spec.value}` }));
            linhas.push(`• **${nomeCompleto(cat, i.m)}**${i.com.length > 1 ? ` (${i.com.length === 2 ? "as duas" : `as ${i.com.length}`} versões)` : ""}: ${trechos[0]} ${[...new Set(refs)].join("")}`);
        } else {
            for (const x of i.com) linhas.push(`• **${nomeVersao(cat, i.m, x.v)}**: ${itemTexto(x.achado)} ${citar({ titulo: nomeVersao(cat, i.m, x.v), fonte: x.achado.spec.source, status: x.achado.spec.status, updatedAt: x.achado.spec.updatedAt, texto: `${x.achado.spec.label}: ${x.achado.spec.value}` })}`);
        }
        for (const x of i.sem) linhas.push(`• **${nomeVersao(cat, i.m, x.v)}**: não aparece na ficha cadastrada`);
    }
    const todas = itens.every(i => i.todas);
    const cabeca = todas ? "**Sim, está na ficha.**" : "**Está na ficha de parte das versões:**";
    const status = achou.flatMap(i => i.com).find(x => x.achado.spec.status && x.achado.spec.status !== "OFICIAL");
    return `${cabeca}\n${linhas.join("\n")}${status ? `\n\nAtenção: ${status.achado.spec.label} está marcado como não confirmado. Confira antes de passar ao cliente.` : ""}`;
}

function itemCliente(cat, i) {
    if (!i.com.length) return null;
    const nome = apelido(cat, i.m);
    const a = melhorAchado(i.com.map(x => x.achado));
    if (i.todas) return { texto: `Tem sim! ${itemFrase(nome, a)}.`, aviso: null };
    const versoes = lista(i.com.map(x => versaoCurta(i.m, x.v)));
    return {
        texto: `Tem ${i.com.length > 1 ? "nas versões" : "na versão"} ${versoes} do ${nome}: ${a.direto ? `vem com ${a.trecho}` : `${a.rotulo.toLowerCase()}: ${a.trecho}`}.`,
        aviso: `Na ficha do ${lista(i.sem.map(x => x.v.name))} isso não aparece. Confira antes de dizer que não tem.`
    };
}

module.exports = {
    termoTem, termoPresente, procurarItem, itemDoModelo, itemVendedor, itemCliente,
    compararAutonomia, autonomiaVendedor, autonomiaCliente,
    ehPerguntaLoja, perguntaLoja, lojaVendedor, lojaCliente,
    _util: { radical, alternativas, palavras }
};
