// Entender melhor a pergunta, sem IA: o cliente escreve como fala no WhatsApp.
// - abreviações: "qto", "qnto", "qnts", "vlr", "vc", "tbm", "p/"...
// - nome do carro escrito separado ou com hífen: "b 10", "c-10", "leap motor"
// - erros de digitação no nome da marca/carro e nas palavras que mais importam:
//   "jaeco", "omda", "altonomia", "garatia", "bateira" (1 letra trocada, faltando, sobrando ou invertida)
// Devolve o texto em minúsculas, sem acento, já corrigido.

const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const ABREVIACOES = [
    [/\bq(?:u?a?n?t|nt|t)o\b/g, "quanto"],
    [/\bq(?:u?a?n?t|nt|t)a\b/g, "quanta"],
    [/\b(?:qnts|qnt[oa]s|qts|qtos|qtas)\b/g, "quantos"],
    [/\bvlr\b|\bvalr\b/g, "valor"],
    [/\bvcs?\b/g, "voce"],
    [/\btbm?\b/g, "tambem"],
    [/\bpq\b/g, "porque"],
    [/\bq\b/g, "que"],
    [/\bmto\b|\bmt\b/g, "muito"],
    [/\bp\/\s*/g, "pra "],
    [/\bc\/\s*/g, "com "],
    [/\bs\/\s*/g, "sem "],
    [/\bkms\b/g, "km"],
    [/\bcavalo\b/g, "cavalos"],
    [/\bporta[\s-]?mala(s)?\b/g, "porta-malas"],
    [/\b0\s*(?:a|-|ate)\s*100\b/g, "0 a 100"]
];

// Palavras longas que importam: com 7+ letras, uma letra errada quase nunca vira outra palavra
const PALAVRAS = ["autonomia", "potencia", "garantia", "consumo", "bateria", "financiamento", "financia", "parcelas", "recarga",
    "carregar", "eletrico", "eletrica", "hibrido", "hibrida", "seguranca", "multimidia", "velocidade", "aceleracao",
    "comprimento", "espacoso", "automatico", "cavalos", "economico", "economia", "panoramico", "wallbox"];
// Palavras comuns que NÃO devem virar nome de carro ("moda" -> "omoda")
const NAO_CORRIGIR = new Set(["moda", "onda", "sono", "some", "toda", "nada", "naval", "paris", "plug", "vale", "valer", "carga", "conta", "porta", "tanto", "quanto", "pelo", "mais"]);

// Distância de edição com troca de duas letras vizinhas contando como 1 ("bateira" -> "bateria")
function distancia(a, b, limite) {
    if (Math.abs(a.length - b.length) > limite) return limite + 1;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const custo = a[i - 1] === b[j - 1] ? 0 : 1;
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + custo);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
    }
    return d[a.length][b.length];
}

const vocabularioPorCatalogo = new WeakMap();
function vocabulario(cat) {
    if (vocabularioPorCatalogo.has(cat)) return vocabularioPorCatalogo.get(cat);
    const nomes = new Set();
    const juntar = [];
    for (const b of cat.brands) {
        const n = norm(b.name).replace(/[^a-z0-9 ]/g, " ").trim();
        n.split(/\s+/).filter(w => /^[a-z]{4,}$/.test(w)).forEach(w => nomes.add(w));
        if (n === "leapmotor") juntar.push([/\bleap[\s-]+motor\b/g, "leapmotor"]);
    }
    for (const m of cat.models) {
        const palavras = norm(m.name).replace(/[^a-z0-9 -]/g, " ").split(/\s+/);
        palavras.filter(w => /^[a-z]{4,}$/.test(w)).forEach(w => nomes.add(w));
        // "b10", "c10", "e5", "ex5", "t03", "h6": aceita "b 10", "c-10", "ex 5"
        for (const w of palavras) {
            const p = w.match(/^([a-z]{1,3})(\d{1,3})$/);
            if (p) juntar.push([new RegExp(`\\b${p[1]}[\\s-]+${p[2]}\\b`, "g"), w]);
        }
    }
    const v = { nomes: [...nomes], juntar };
    vocabularioPorCatalogo.set(cat, v);
    return v;
}

function corrigirPalavra(w, nomes) {
    if (w.length < 4 || NAO_CORRIGIR.has(w) || /\d/.test(w)) return w;
    if (nomes.includes(w) || PALAVRAS.includes(w)) return w;
    // nome de marca/carro: 1 erro (a partir de 4 letras)
    for (const n of nomes) if (distancia(w, n, 1) <= 1) return n;
    // palavra importante: 1 erro com 6+ letras, 2 erros com 9+ letras
    if (w.length >= 6) {
        for (const p of PALAVRAS) {
            const lim = p.length >= 9 && w.length >= 9 ? 2 : 1;
            if (distancia(w, p, lim) <= lim) return p;
        }
    }
    return w;
}

function entender(cat, texto) {
    let t = ` ${norm(texto)} `;
    for (const [re, por] of ABREVIACOES) t = t.replace(re, por);
    // Nome de marca grudado no número: "jaecoo7" -> "jaecoo 7", "omoda5" -> "omoda 5", "jaeco7" -> "jaeco 7" (corrigido abaixo)
    t = t.replace(/\b([a-z]{4,})(\d{1,3})\b/g, "$1 $2");
    const { nomes, juntar } = vocabulario(cat);
    for (const [re, por] of juntar) t = t.replace(re, por);
    t = t.replace(/[a-z]+/g, w => corrigirPalavra(w, nomes));
    for (const [re, por] of juntar) t = t.replace(re, por);
    return t.replace(/\s+/g, " ").trim();
}

module.exports = { entender, distancia };
