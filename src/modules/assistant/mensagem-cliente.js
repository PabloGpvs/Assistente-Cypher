// Mensagem pronta para o CLIENTE no WhatsApp (Copiloto), sem IA paga.
// Tom informal e próximo, como um vendedor escreveria:
// - responde só o que foi perguntado (autonomia fala de autonomia, preço fala de preço);
// - chama pelo primeiro nome e só cumprimenta se o vendedor ainda não falou na conversa;
// - sem marcadores, sem nome técnico de versão quando ele não importa;
// - termina com uma pergunta que puxa a venda (rotina, simulação, test drive);
// - varia as frases para não sair sempre igual.
// Os números vêm da ficha cadastrada (as fontes voltam em "sources", como no Assistente).
// Quando não sabe montar, devolve null e o Copiloto mostra a resposta normal do Assistente.

const repo = require("../../database/repository");
const { versionFull } = require("../vehicles/vehicle.service");
const { compare } = require("../comparator/comparator.service");
const { modelosCitados, _util } = require("./respostas-automaticas");
const knowledge = require("../knowledge/knowledge.service");
const busca = require("./busca-ficha");
const cortesia = require("./cortesia");
const extras = require("./respostas-extras");
const { semCoresInternas, pedePrecoPorCor, temPrecoDeCor, qualificador, confereMotor, filtrarVersoes, escolherVersao, citacoes, nomeVersao, num, reais, norm, entender, chavesPorNome, chavesPeloNomeExato } = _util;

const sortear = lista => lista[Math.floor(Math.random() * lista.length)];
const maiuscula = t => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const minuscula = t => (t && !/^[A-ZÀ-Ý]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
// Igual, mas mantém nome próprio no começo (marca do som, nome de cor de pintura)
const minusculaComum = t => (/^(Sony|Branco|Preto|Prata|Cinza|Azul|Verde|Roxo|Light|Starry|Glacier|Android|Apple|Leap)\b/.test(t || "") ? t : minuscula(t));
const centavos = n => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const escapar = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Nome do contato -> primeiro nome ("Let", "Maria"); telefone ou nada -> sem nome
function primeiroNome(nome) {
    const p = String(nome || "").trim().split(/\s+/)[0] || "";
    if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{1,}$/.test(p)) return "";
    return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

const vendedorJaFalou = history => history.some(m => m?.role === "assistant" && String(m.content || "").trim());

function cumprimento(nome, history, formal = false) {
    // O vendedor já falou nessa conversa: vai direto ao ponto
    if (vendedorJaFalou(history)) return "";
    if (formal) return nome ? sortear([`Olá, ${nome}! `, `Olá, ${nome}, tudo bem? `]) : sortear(["Olá! ", "Olá, tudo bem? "]);
    return nome
        ? sortear([`Opa, ${nome}! `, `Fala, ${nome}! `, `E aí, ${nome}, tudo certo? `, `Oi, ${nome}! Tudo bem? `])
        : sortear(["Opa! ", "Fala! ", "E aí, tudo certo? ", "Oi! Tudo bem? "]);
}

// Como o cliente chama o carro: "B10", "Omoda 7", "Jaecoo 5", "Song Plus"
function apelido(cat, m) {
    const marca = cat.brands.find(b => b.id === m.brandId)?.name || "";
    const palavras = m.name.split(" ");
    if (/^\d/.test(palavras[0]) || palavras[0].length <= 2) return `${marca} ${palavras[0]}`.trim();
    return palavras.slice(0, 2).filter(p => !/^(dm-i|awd|hev|phev|hybrid|shs.*)$/i.test(p)).join(" ") || palavras[0];
}
// "7 SHS-P Luxury" -> "Luxury"; "B10 Elétrico" -> "Elétrico"
const versaoCurta = (m, v) => v.name.startsWith(m.name) ? (v.name.slice(m.name.length).trim() || v.name) : v.name;

const valorNum = s => (typeof s?.numeric === "number" ? s.numeric : null);
const spec = (v, k) => v.specs.find(s => s.key === k) || null;
const metros = mm => num(mm / 1000, 2).replace(/,?0+$/, "");

// Versões do modelo, respeitando "elétrico", "híbrido", "plug-in" na pergunta
function versoesDe(cat, m, q) {
    return filtrarVersoes(cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v)), q);
}

// "60 km" ou "de 288 a 330 km" quando muda entre as versões
function faixa(valores, unidade, casas = 1) {
    const ns = [...new Set(valores.filter(x => x != null))].sort((a, b) => a - b);
    if (!ns.length) return null;
    const u = unidade ? ` ${unidade}` : "";
    return ns.length === 1 ? `${num(ns[0], casas)}${u}` : `de ${num(ns[0], casas)} a ${num(ns[ns.length - 1], casas)}${u}`;
}

// Monta a resposta registrando as fontes e o que não está confirmado (o aviso vai só para o vendedor)
function contexto(cat) {
    const { lista, citar } = citacoes();
    const naoConfirmados = new Set();
    function usar(v, s) {
        if (!s) return s;
        citar({ titulo: nomeVersao(cat, v), fonte: s.source, status: s.status, updatedAt: s.updatedAt, texto: `${s.label}: ${s.value}` });
        if (s.status && s.status !== "OFICIAL") naoConfirmados.add(`${s.label || s.key} do ${nomeVersao(cat, v)}`);
        return s;
    }
    return { lista, usar, citar, naoConfirmados };
}

// ---------- Assuntos ----------

function autonomia(cat, m, q, ctx) {
    const nome = apelido(cat, m);
    const vs = versoesDe(cat, m, q);
    const grupos = { BEV: [], REEV: [], PHEV: [], HEV: [] };
    vs.forEach(v => (grupos[v.powertrain] || (grupos[v.powertrain] = [])).push(v));
    const frases = [];
    const varias = Object.values(grupos).filter(g => g.length).length > 1;

    if (grupos.BEV.length) {
        const ins = grupos.BEV.map(v => ctx.usar(v, spec(v, "autonomia_inmetro"))).filter(Boolean);
        const wltp = grupos.BEV.map(v => ctx.usar(v, spec(v, "autonomia_wltp"))).filter(Boolean);
        const base = ins.length ? ins : wltp;
        const km = faixa(base.map(valorNum), "km", 0);
        if (km) {
            const quem = varias ? `Na versão elétrica, o ${nome}` : `O ${nome}`;
            const medida = ins.length ? " pelo Inmetro" : " na medição europeia";
            let f = `${quem} roda ${km} com uma carga${medida}.`;
            frases.push(f);
        }
    }
    if (grupos.REEV.length) {
        const elet = faixa(grupos.REEV.map(v => valorNum(ctx.usar(v, spec(v, "autonomia_inmetro") || spec(v, "autonomia_wltp")))), "km", 0);
        const total = faixa(grupos.REEV.map(v => valorNum(ctx.usar(v, spec(v, "autonomia_total_wltp") || spec(v, "autonomia_total") || spec(v, "autonomia_total_nedc")))), "km", 0);
        const quem = varias ? "Já no Ultra-Híbrido você" : `No ${nome} você`;
        if (elet && total) frases.push(`${quem} anda ${elet} só no elétrico e, com o motor a gasolina gerando energia, chega a ${total} no total.`);
        else if (elet || total) frases.push(`${quem} ${elet ? `anda ${elet} só no elétrico` : `chega a ${total} no total`}.`);
    }
    if (grupos.PHEV.length) {
        const elet = faixa(grupos.PHEV.map(v => valorNum(ctx.usar(v, spec(v, "autonomia_inmetro") || spec(v, "autonomia_wltp")))), "km", 0);
        const total = faixa(grupos.PHEV.map(v => valorNum(ctx.usar(v, spec(v, "autonomia_total") || spec(v, "autonomia_total_wltp") || spec(v, "autonomia_total_nedc")))), "km", 0);
        const quem = varias ? "Na versão plug-in, ele" : `O ${nome} é híbrido plug-in e`;
        if (elet) frases.push(`${quem} roda ${elet} só na bateria${total ? `. Com o motor a combustão, chega a ${total} no total, segundo a marca` : ""}.`);
        else if (total) frases.push(`${quem} chega a ${total} no total, segundo a marca.`);
    }
    if (grupos.HEV.length) {
        const cid = faixa(grupos.HEV.map(v => valorNum(ctx.usar(v, spec(v, "consumo_cidade_kml")))), "km/l");
        const est = faixa(grupos.HEV.map(v => valorNum(ctx.usar(v, spec(v, "consumo_estrada_kml")))), "km/l");
        if (cid) frases.push(`O ${nome} é híbrido, não precisa carregar na tomada: faz ${cid} na cidade${est ? ` e ${est} na estrada` : ""}, pelo Inmetro.`);
    }
    if (!frases.length) return null;
    return {
        texto: frases.join(" "),
        fecho: sortear(["Você roda mais na cidade ou pega bastante estrada?", "Quantos km você costuma rodar por dia, mais ou menos?", "Me conta: seu uso é mais cidade ou estrada?"])
    };
}

function preco(cat, m, q, ctx) {
    const nome = apelido(cat, m);
    const vs = versoesDe(cat, m, q).filter(v => v.price != null).sort((a, b) => a.price - b.price);
    if (!vs.length) return null;
    vs.forEach(v => {
        ctx.citar({ titulo: nomeVersao(cat, v), fonte: v.source, status: v.priceStatus, updatedAt: v.updatedAt, texto: `Preço: ${reais(v.price)}`, tipo: "Preço" });
        if (v.priceStatus && v.priceStatus !== "OFICIAL") ctx.naoConfirmados.add(`preço do ${nomeVersao(cat, v)}`);
    });
    let texto;
    if (vs.length === 1) texto = `O ${nome} sai por ${reais(vs[0].price)}.`;
    else {
        const [a, ...resto] = vs;
        const outras = resto.slice(0, 3).map(v => `a ${versaoCurta(m, v)} por ${reais(v.price)}`);
        const lista = outras.length > 1 ? `${outras.slice(0, -1).join(", ")} e ${outras.at(-1)}` : outras[0];
        texto = `O ${nome} começa em ${reais(a.price)} na versão ${versaoCurta(m, a)}${outras.length === 1 ? `, e ${lista.replace(" por ", " sai por ")}` : `. Tem também ${lista}`}.`;
    }
    // Campanha da marca que cita esse carro
    const marcaPropria = cat.brands.find(b => b.id === m.brandId)?.own;
    const primeiro = norm(m.name.split(" ")[0]);
    const campanha = marcaPropria && cat.market
        .filter(e => e.kind === "CAMPANHA" && e.brandId === m.brandId && norm(`${e.title} ${e.detail || ""}`).includes(primeiro))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    if (campanha) {
        const [nomeCampanha, oferta] = String(campanha.title).split(/:\s*/);
        texto += oferta ? ` E tá rolando a ${nomeCampanha}, com ${oferta}.` : ` E tá rolando a ${nomeCampanha}.`;
    }
    return {
        texto,
        fecho: sortear(["Quer que eu monte uma simulação com entrada e parcelas pra você?", "Posso te mandar uma simulação com as parcelas?", "Quer que eu simule o financiamento pra você ver como fica?"])
    };
}

const TARIFA_MEDIA = 0.95; // a mesma estimativa do Assistente
function custoRecarga(cat, m, q, ctx) {
    const nome = apelido(cat, m);
    const v = versoesDe(cat, m, q).find(x => spec(x, "bateria_kwh"));
    if (!v) return null;
    const bat = ctx.usar(v, spec(v, "bateria_kwh"));
    const auto = ctx.usar(v, spec(v, "autonomia_inmetro") || spec(v, "autonomia_wltp"));
    const custo = bat.numeric * TARIFA_MEDIA;
    const porKm = auto?.numeric ? `, uns R$ ${centavos(custo / auto.numeric)} por km` : "";
    return {
        texto: `Carregar o ${nome} em casa sai bem em conta: a carga completa fica em torno de ${reais(custo)}${porKm} (depende da tarifa da conta de luz).`,
        fecho: sortear(["Você tem garagem com tomada em casa?", "Se quiser, faço a conta certinha com a tarifa da sua conta de luz. Me passa o valor do kWh?", "Você teria onde carregar, em casa ou no trabalho?"])
    };
}

// Híbrido pleno (HEV): não tem tomada
function hibridoSemTomada(cat, m, q, ctx) {
    const vs = versoesDe(cat, m, q);
    if (!vs.length || vs.some(v => v.powertrain !== "HEV")) return null;
    const nome = apelido(cat, m);
    const cid = faixa(vs.map(v => valorNum(ctx.usar(v, spec(v, "consumo_cidade_kml")))), "km/l");
    return {
        texto: `Não precisa! O ${nome} é híbrido: a bateria se recarrega sozinha nas frenagens e com o motor. Você só abastece, como num carro comum${cid ? `, e ele faz ${cid} na cidade pelo Inmetro` : ""}.`,
        fecho: sortear(["Você roda mais na cidade ou pega bastante estrada?", "Bora marcar um test drive pra você sentir?", "Quer que eu te mande os valores das versões?"])
    };
}

function tempoRecarga(cat, m, q, ctx) {
    const nome = apelido(cat, m);
    const vs = versoesDe(cat, m, q).filter(v => spec(v, "dc_30_80_min") || spec(v, "recarga_ac_kw"));
    if (!vs.length) return null;
    const dc = faixa(vs.map(v => valorNum(ctx.usar(v, spec(v, "dc_30_80_min")))), "minutos", 0);
    const ac = faixa(vs.map(v => valorNum(ctx.usar(v, spec(v, "recarga_ac_kw")))), "kW");
    const partes = [];
    if (dc) partes.push(`no carregador rápido o ${nome} vai de 30% a 80% em ${dc}`);
    if (ac) partes.push(`em casa, no wallbox, a recarga é de ${ac}`);
    if (!partes.length) return null;
    return {
        texto: `${maiuscula(partes.join("; e "))}.`,
        fecho: sortear(["Você tem onde carregar em casa?", "Hoje você tem garagem com tomada?", "Você carregaria mais em casa ou na rua?"])
    };
}

function garantia(cat, m, q, ctx) {
    const nome = apelido(cat, m);
    const v = versoesDe(cat, m, q).find(x => spec(x, "garantia_anos") || spec(x, "garantia_bateria"));
    if (!v) return null;
    const anos = ctx.usar(v, spec(v, "garantia_anos"));
    const bat = ctx.usar(v, spec(v, "garantia_bateria"));
    const anosBat = String(bat?.value || "").match(/(\d+)\s*anos/)?.[1];
    let texto = anos ? `O ${nome} tem ${num(anos.numeric, 0)} anos de garantia` : `O ${nome} tem garantia de fábrica`;
    if (anosBat) texto += ` e ${anosBat} anos pra bateria e o motor elétrico`;
    texto += ".";
    if (!v.powertrain || v.powertrain === "HEV") texto = texto.replace(", que é o que mais preocupa quem tá indo pro primeiro elétrico", "");
    return { texto, fecho: sortear(["Ficou alguma dúvida sobre a manutenção?", "Quer vir conhecer ele de perto?", "Bora marcar um test drive?"]) };
}

// "É automático?": todos os elétricos e híbridos do catálogo são automáticos
function automatico(cat, m, q, ctx) {
    const vs = versoesDe(cat, m, q);
    if (!vs.length || vs.some(v => !["BEV", "REEV", "PHEV", "HEV"].includes(v.powertrain))) return null;
    const nome = apelido(cat, m);
    const cambio = vs.map(v => spec(v, "cambio")).find(Boolean);
    if (cambio) return { texto: `O ${nome} tem câmbio ${minuscula(String(ctx.usar(vs[0], cambio).value)).replace(/\.$/, "")}.`, fecho: "" };
    return {
        texto: vs.every(v => v.powertrain === "BEV")
            ? `É automático, sim! O ${nome} é 100% elétrico, sem troca de marcha.`
            : `É automático, sim! Todas as versões do ${nome} têm câmbio automático.`,
        fecho: sortear(["Bora marcar um test drive pra você sentir?", "Quer vir dar uma volta nele?"])
    };
}

// Itens da ficha, em linguagem de gente
const ITENS = {
    potencia_cv: (v, n) => `${v} cv de potência`,
    torque_nm: (v, n) => `${v} Nm de torque`,
    zero_100: (v, n) => `faz de 0 a 100 em ${v} segundos`,
    vel_max: (v, n) => `chega a ${v} km/h de máxima`,
    porta_malas_l: (v, n) => `porta-malas de ${v} litros`,
    comprimento_mm: (v, n, s) => `${s.metros} m de comprimento`,
    entre_eixos_mm: (v, n, s) => `${s.metros} m de entre-eixos`,
    tela_central_pol: (v, n) => `central multimídia de ${v} polegadas`,
    airbags: (v, n) => `${v} airbags`,
    bateria_kwh: (v, n) => `bateria de ${v} kWh`,
    recarga_dc_kw: (v, n) => `recarga rápida de até ${v} kW`,
    lugares: (v, n) => `${v} lugares`,
    rodas_pol: (v, n) => `rodas aro ${v}`,
    tanque_l: (v, n) => `tanque de ${v} litros`,
    peso_kg: (v, n) => `${v} kg`,
    largura_mm: (v, n, s) => `${s.metros} m de largura`,
    altura_mm: (v, n, s) => `${s.metros} m de altura`,
    altura_solo_mm: (v, n, s) => `${s.cm} cm de altura do solo`
};
const TEXTO_LIVRE = {
    adas: t => `vem com ${t.replace(/^ADAS nível 2:\s*/i, "assistência de condução: ").replace(/\.$/, "")}`,
    ncap: t => `tem ${t.replace(/\.$/, "")}`,
    teto: t => `tem teto ${t.charAt(0).toLowerCase() + t.slice(1)}`.replace(/teto teto/i, "teto"),
    tracao: t => `tem tração ${t.toLowerCase()}`,
    conectividade: t => `tem ${t.replace(/\.$/, "")}`,
    motor_combustao: t => `tem motor ${t.replace(/\.$/, "")}`,
    cambio: t => `tem câmbio ${minuscula(t).replace(/\.$/, "")}`,
    cores: t => {
        const lista = t.replace(/\s*\([^)]*\)/g, "").split(/\.\s/)[0].split(/,\s*|\s+e\s+/).map(x => x.trim()).filter(x => x && x.split(" ").length <= 3);
        const texto = t.replace(/\.$/, "");
        if (/^\d/.test(texto)) return `tem ${texto}`;
        return lista.length > 1 ? `vem em ${lista.length} cores: ${texto}` : `vem na cor ${texto}`;
    },
    preco_cores: t => `tem diferença de preço na pintura: ${minuscula(t).replace(/\.$/, "")}`,
    cores_internas: t => `vem por dentro em ${minuscula(t).replace(/\.$/, "")}`,
    pneus: t => `tem pneus ${t.replace(/\.$/, "")}`,
    som: t => `tem som ${minusculaComum(t).replace(/\.$/, "")}`,
    bancos: t => `tem bancos ${minuscula(t).replace(/\.$/, "")}`,
    ar_condicionado: t => `tem ar-condicionado ${minuscula(t).replace(/\.$/, "")}`,
    itens_serie: t => `vem de série com ${minuscula(t).replace(/\.$/, "")}`
};
const INTENCOES_FICHA = [
    { chave: "potencia_cv", termos: /potencia|cavalos|\bcv\b|forca\b|forte/ },
    { chave: "torque_nm", termos: /torque|arrancada/ },
    { chave: "zero_100", termos: /0 a 100|zero a cem|acelera/ },
    { chave: "vel_max", termos: /velocidade|maxima/ },
    { chave: "porta_malas_l", termos: /porta.?malas|bagag|mala\b|malas/ },
    { chave: "comprimento_mm", termos: /tamanho|comprimento|dimens|medidas/ },
    { chave: "entre_eixos_mm", termos: /espaco|entre.?eixos|banco de tras|espacoso/ },
    { chave: "tela_central_pol", termos: /tela|multimidia|central/ },
    { chave: "airbags", termos: /airbag|seguranca|seguro\b/ },
    { chave: "ncap", termos: /ncap|estrelas|colisao|seguranca/ },
    { chave: "adas", termos: /adas|piloto automatico|faixa|frenagem|ponto cego|seguranca/ },
    { chave: "teto", termos: /teto/ },
    { chave: "tracao", termos: /tracao|4x4|awd/ },
    { chave: "conectividade", termos: /carplay|android auto|conect|aplicativo|celular/ },
    { chave: "bateria_kwh", termos: /bateria|kwh/ },
    { chave: "motor_combustao", termos: /gasolina|gerador|combustao|tanque|abastec|etanol|alcool|\bflex\b/ },
    { chave: "lugares", termos: /lugar|pessoas|cabe quantos|quantos cabem|familia grande/ },
    { chave: "cambio", termos: /cambio|manual|marcha/ },
    { chave: "cores_internas", termos: /cor(es)? (interna|de dentro|do interior|dos? bancos?|do acabamento)|interior (preto|claro|escuro|bege|caramelo|cinza)|acabamento interno|por dentro (e|vem) (de )?que cor|que cor (e|vem) (o interior|por dentro)/ },
    { chave: "cores", termos: /\bcor(es)?\b(?! (interna|de dentro|do interior|dos? bancos?|do acabamento))|colorid/ },
    { chave: "pneus", termos: /pneu/ },
    { chave: "rodas_pol", termos: /\baro\b|\brodas\b/ },
    { chave: "altura_solo_mm", termos: /altura (do|ao|livre do) (solo|chao)|vao livre|baixo demais|bate embaixo|lombada|valeta|estrada de terra|\bterra\b|off.?road|\blama\b|buraco|chao batido|trilha|fazenda|sitio/ },
    { chave: "tracao", termos: /estrada de terra|off.?road|\blama\b|trilha/ },
    { chave: "largura_mm", termos: /largura|\blargo\b/ },
    { chave: "altura_mm", termos: /\baltura\b(?! (do|ao|livre do) (solo|chao))/ },
    { chave: "peso_kg", termos: /\bpeso\b|quanto pesa|pesado/ },
    { chave: "tanque_l", termos: /tanque|litros de (combustivel|gasolina)/ },
    { chave: "som", termos: /\bsom\b|alto.?falante|caixas? de som|\baudio\b/ },
    { chave: "bancos", termos: /\bbancos?\b(?! de tras)|couro|ventilad|aquecimento do banco|massag/ },
    { chave: "ar_condicionado", termos: /ar.?condicionado|climatiz|\bar quente\b/ },
    { chave: "itens_serie", termos: /itens de serie|de serie|o que vem|vem com o que|equipad|opcionais|acessorios/ }
];
// Itens que têm resposta própria (autonomia, garantia, recarga...): a busca pelo nome não repete
const TRATADAS = ["autonomia_inmetro", "autonomia_wltp", "autonomia_total", "autonomia_total_wltp", "autonomia_total_nedc", "consumo_cidade_kml",
    "consumo_estrada_kml", "consumo_kwh_100", "garantia_anos", "garantia_bateria", "recarga_dc_kw", "recarga_ac_kw", "dc_30_80_min"];

function ficha(cat, m, q, ctx, soNomeExato = false) {
    const nome = apelido(cat, m);
    let chaves = soNomeExato ? [] : INTENCOES_FICHA.filter(i => i.termos.test(q)).map(i => i.chave);
    if (/garantia|so na bateria|so no eletrico|autonomia|dura|carreg|recarga/.test(q) && !/kwh|capacidade|tamanho da bateria/.test(q)) chaves = chaves.filter(k => k !== "bateria_kwh");
    const vs = versoesDe(cat, m, q);
    // Itens sem regra própria (campos novos criados nos Cadastros): acha pelo nome
    chaves = soNomeExato ? chavesPeloNomeExato(vs, q, TRATADAS).slice(0, 4) : semCoresInternas([...chaves, ...chavesPorNome(vs, q, [...chaves, ...TRATADAS])], q).slice(0, 4);
    // "O motor a gasolina move as rodas?" é sobre o motor, não sobre o aro
    if (/move(m)? as rodas|movimenta as rodas|empurra|traciona/.test(q)) chaves = chaves.filter(k => k !== "rodas_pol");
    if (!chaves.length) return null;
    const partes = [];
    for (const k of chaves) {
        const itens = vs.map(v => ({ v, s: spec(v, k) })).filter(x => x.s);
        if (!itens.length) continue;
        itens.forEach(x => ctx.usar(x.v, x.s));
        if (ITENS[k]) {
            const ns = itens.map(x => valorNum(x.s)).filter(n => n != null);
            if (!ns.length) continue;
            const casas = k === "zero_100" || k === "bateria_kwh" || k === "tela_central_pol" ? 1 : 0;
            const valor = faixa(ns, "", casas).trim();
            const mts = [...new Set(ns)].length === 1 ? metros(ns[0]) : `${metros(Math.min(...ns))} a ${metros(Math.max(...ns))}`;
            const cm = faixa(ns.map(n => n / 10), "", 0).trim();
            partes.push(ITENS[k](valor, nome, { metros: mts, cm }));
        } else if (k === "tracao" && /4x4|awd|integral|nas quatro/.test(q) && !/integral|4x4|awd|quatro|dianteira e traseira/i.test(String(itens[0].s.value))) {
            partes.push(`não é 4x4: tem tração ${String(itens[0].s.value).toLowerCase()}`);
        } else if (k === "tracao" && /4x4|awd|integral|nas quatro/.test(q)) {
            // É 4x4: diz o sim antes, sem estragar a sigla ("integral (AWD)")
            partes.push(`é 4x4, sim: tem tração ${minuscula(String(itens[0].s.value))}`);
        } else if (TEXTO_LIVRE[k]) {
            // Muda de uma versão para outra (rodas, cores, som...): diz o de cada uma
            const valores = [...new Set(itens.map(x => String(x.s.value)))];
            if (valores.length > 1 && itens.length <= 3) {
                const versao = v => v.name.replace(m.name, "").trim() || v.name;
                const [p, ...outras] = itens;
                partes.push(`${TEXTO_LIVRE[k](String(p.s.value)).replace(/\.$/, "")} na versão ${versao(p.v)}; ${outras.map(x => `na versão ${versao(x.v)}, ${minusculaComum(String(x.s.value)).replace(/\.$/, "")}`).join("; ")}`);
            } else partes.push(TEXTO_LIVRE[k](String(itens[0].s.value)));
        } else {
            // Qualquer outro item (inclusive campo novo): "tem garantia de pintura: 5 anos"
            const s0 = itens[0].s;
            const valor = typeof s0.numeric === "number" && s0.unit ? `${num(s0.numeric)} ${s0.unit}` : String(s0.value);
            partes.push(`tem ${minuscula(String(s0.label || k).replace(/\s*\([^)]*\)/g, ""))}: ${valor.replace(/\.$/, "")}`);
        }
    }
    if (!partes.length) return null;
    const junta = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}` : partes[0];
    const comeco = /^é 4x4, sim/.test(junta) ? `${maiuscula(junta.replace(/^é 4x4, sim: tem/, "é 4x4, sim! O " + nome + " tem"))}`
        : /^nao e 4x4|^não é 4x4/.test(junta) ? `O ${nome} ${junta}` : /^(faz|chega|tem|vem)\b/.test(junta) ? `O ${nome} ${junta}` : `O ${nome} tem ${junta}`;
    return {
        texto: `${comeco}.`,
        fecho: sortear(["Quer vir sentir ele num test drive?", "Bora marcar um test drive pra você ver de perto?", "Quer que eu te mande mais detalhes de alguma versão?"])
    };
}

// O que a comparação deve olhar, pelo que o cliente perguntou ("qual o mais espaçoso" -> espaço)
const FOCO = [
    { termos: /porta-malas|bagag|malas/, chaves: ["porta_malas_l"] },
    { termos: /espaco|espacoso|maior|tamanho|grande|cabe/, chaves: ["porta_malas_l", "entre_eixos_mm", "comprimento_mm"] },
    { termos: /autonomia|alcance|anda mais|roda mais|km/, chaves: ["autonomia_inmetro", "autonomia_wltp", "autonomia_total_wltp"] },
    { termos: /potencia|cavalos|\bcv\b|forte|rapido|acelera/, chaves: ["potencia_cv", "zero_100"] },
    { termos: /economic|consumo|gasta/, chaves: ["consumo_cidade_kml", "consumo_kwh_100"] },
    { termos: /bateria/, chaves: ["bateria_kwh"] },
    { termos: /seguranca|seguro\b|airbag/, chaves: ["airbags", "ncap"] },
    { termos: /tela|multimidia/, chaves: ["tela_central_pol"] }
];
async function comparacao(cat, a, b, q, ctx) {
    const marcaPropria = m => cat.brands.find(x => x.id === m.brandId)?.own;
    const [nosso, rival] = marcaPropria(a) || !marcaPropria(b) ? [a, b] : [b, a];
    // Autonomia: só no elétrico e no total, separados ("o C10 roda mais no elétrico; no total, o Jaecoo 7 vai mais longe")
    if (/autonomia|alcance|anda mais|roda mais|vai mais longe|quantos km/.test(q)) {
        const c = busca.compararAutonomia(cat, nosso, versoesDe(cat, nosso, q), rival, versoesDe(cat, rival, q));
        const r = busca.autonomiaCliente(cat, c);
        if (r) {
            [...c.A.itens, ...c.B.itens].forEach(x => { ctx.usar(x.v, x.el?.spec); ctx.usar(x.v, x.tot?.spec); });
            return { texto: r.texto, aviso: r.aviso, fecho: "" };
        }
    }
    // Compara maçã com maçã: híbrido com híbrido, elétrico com elétrico
    const va = escolherVersao(cat, nosso, q, rival);
    const vb = escolherVersao(cat, rival, q, nosso);
    if (!va || !vb) return null;
    const c = await compare([va.id, vb.id]);
    const [ca, cb] = c.columns;
    const nNosso = apelido(cat, nosso), nRival = apelido(cat, rival);
    const fmt = (cel, linha) => (typeof cel.numeric !== "number" ? cel.value
        : linha.unit === "mm" ? `${metros(cel.numeric)} m` : `${num(cel.numeric)}${linha.unit ? " " + linha.unit : ""}`);
    const rotulo = linha => minuscula(linha.label.replace(/\s*\(.*?\)/g, ""));
    const linhas = c.groups.flatMap(g => g.rows);

    // Perguntou de algo específico: compara só isso, com os números dos dois (mesmo se o outro ganhar)
    const foco = [...new Set(FOCO.filter(f => f.termos.test(q)).flatMap(f => f.chaves))];
    const pedePreco = /preco|barato|caro|valor|custa/.test(q);
    if (foco.length || pedePreco) {
        const itens = [];
        let nossoGanha = 0, rivalGanha = 0;
        if (pedePreco && ca.price != null && cb.price != null) {
            itens.push(`preço: ${reais(ca.price)} contra ${reais(cb.price)}`);
            if (ca.price < cb.price) nossoGanha++; else if (cb.price < ca.price) rivalGanha++;
        }
        for (const linha of linhas.filter(l => foco.includes(l.key))) {
            const [x, y] = linha.cells;
            if (!x || !y) continue;
            ctx.citar({ titulo: `${ca.brand} ${ca.versionName}`, fonte: x.source, status: x.status, texto: `${linha.label}: ${fmt(x, linha)}` });
            ctx.citar({ titulo: `${cb.brand} ${cb.versionName}`, fonte: y.source, status: y.status, texto: `${linha.label}: ${fmt(y, linha)}` });
            itens.push(`${rotulo(linha)}: ${fmt(x, linha)} contra ${fmt(y, linha)}`);
            if (x.best) nossoGanha++; else if (y.best) rivalGanha++;
            if (itens.length >= 3) break;
        }
        if (itens.length) {
            const lista = itens.length > 1 ? `${itens.slice(0, -1).join("; ")} e ${itens.at(-1)}` : itens[0];
            const veredito = nossoGanha > rivalGanha ? ` Nesse ponto, o ${nNosso} leva a melhor.` : rivalGanha > nossoGanha ? ` Nesse ponto, o ${nRival} leva a melhor.` : "";
            return {
                texto: `Colocando lado a lado, ${nNosso} x ${nRival}: ${lista}.${veredito}`,
                fecho: sortear(["Quer vir ver os dois de perto e tirar a prova num test drive?", "Bora marcar um test drive pra você sentir a diferença?", "O que pesa mais pra você nessa escolha?"])
            };
        }
    }

    // Comparação geral: onde o nosso leva vantagem
    const ganhos = [];
    if (ca.price != null && cb.price != null && ca.price < cb.price) ganhos.push(`preço (${reais(cb.price - ca.price)} a menos)`);
    for (const linha of linhas) {
        const [x, y] = linha.cells;
        if (!x || !y || !x.best || linha.key === "reais_por_km") continue;
        ctx.citar({ titulo: `${ca.brand} ${ca.versionName}`, fonte: x.source, status: x.status, texto: `${linha.label}: ${fmt(x, linha)}` });
        ganhos.push(`${rotulo(linha)} (${fmt(x, linha)} contra ${fmt(y, linha)})`);
        if (ganhos.length >= 3) break;
    }
    if (!ganhos.length) return null;
    const lista = ganhos.length > 1 ? `${ganhos.slice(0, -1).join(", ")} e ${ganhos.at(-1)}` : ganhos[0];
    return {
        texto: `Colocando lado a lado com o ${nRival}, o ${nNosso} leva vantagem em ${lista}.`,
        fecho: sortear(["Mas o melhor é sentir a diferença na prática. Bora marcar um test drive?", "Quer vir dirigir e tirar a prova num test drive?", "Se quiser, te mando a comparação completa. Ou já marca um test drive?"])
    };
}

function resumo(cat, m, q, ctx) {
    const nome = apelido(cat, m);
    const vs = versoesDe(cat, m, q);
    const precos = vs.filter(v => v.price != null).map(v => v.price);
    vs.filter(v => v.price != null).forEach(v => ctx.citar({ titulo: nomeVersao(cat, v), fonte: v.source, status: v.priceStatus, texto: `Preço: ${reais(v.price)}`, tipo: "Preço" }));
    const auto = autonomia(cat, m, q, ctx);
    const desc = String(m.tagline || "").replace(/\.$/, "");
    let texto = desc ? `O ${nome} é um ${minuscula(desc)}.` : `O ${nome} é uma ótima escolha.`;
    if (auto) {
        const f = auto.texto.split(". ")[0].replace(/\.$/, "")
            .replace(new RegExp(`^O ${escapar(nome)} é [^:]+: ele `), "Ele ").replace(new RegExp(`^O ${escapar(nome)} `), "Ele ");
        texto += ` ${f}.`;
    }
    if (precos.length) texto += ` E sai a partir de ${reais(Math.min(...precos))}.`;
    return { texto, fecho: sortear(["Quer que eu te mande a ficha completa ou prefere vir ver ele de perto?", "Bora marcar um test drive pra você conhecer?", "O que mais pesa pra você na escolha do carro?"]) };
}

// Garantia sem carro citado: o que vale para os carros da marca citada (ou da loja toda)
function garantiaDaMarca(cat, q, ctx) {
    const nossas = cat.brands.filter(b => b.own);
    const citadas = nossas.filter(b => new RegExp(`\\b${escapar(norm(b.name))}\\b`).test(q));
    const marcas = citadas.length ? citadas : nossas;
    const vs = cat.models.filter(x => marcas.some(b => b.id === x.brandId) && x.soldInBrazil !== false).flatMap(x => versoesDe(cat, x, q));
    const anos = vs.map(v => ({ v, s: spec(v, "garantia_anos") })).filter(x => x.s);
    if (!anos.length) return null;
    anos.forEach(x => ctx.usar(x.v, x.s));
    const doCarro = faixa(anos.map(x => valorNum(x.s)), "anos", 0);
    const bat = vs.map(v => ({ v, s: spec(v, "garantia_bateria") })).filter(x => x.s);
    bat.forEach(x => ctx.usar(x.v, x.s));
    const daBateria = faixa(bat.map(x => Number((String(x.s.value).match(/(\d+)\s*anos/) || [])[1]) || null), "anos", 0);
    const quem = citadas.length ? `Os carros da ${citadas.map(b => b.name).join(" e da ")} têm` : "Nossos carros têm";
    const sim = /cobre|inclui|vale (pra|para)/.test(q) && /bateria/.test(q) && daBateria ? "Cobre, sim! " : "";
    return `${sim}${quem} ${doCarro} de garantia${daBateria ? `, e a bateria tem ${daBateria}` : ""}.`;
}

// ---------- Entrada ----------

// Abertura da mensagem: retribui a cortesia do cliente ("Bom dia, Let! Tudo ótimo por aqui!", "Imagina!")
// ou, sem cortesia, o cumprimento de sempre (só quando o vendedor ainda não falou)
function abertura(cort, nome, history) {
    if (cort.tem) {
        const pecas = cortesia.pecasCliente(cort, { nome, vendedorFalou: vendedorJaFalou(history) });
        if (pecas) return `${pecas} `;
        return "";
    }
    return cumprimento(nome, history, cort.formal);
}

// Cliente que escreve formal ("Boa tarde, gostaria de saber...") recebe a resposta sem gíria
function noTom(r, cort) {
    if (r && r.answer && cort.formal) r.answer = cortesia.formalizar(r.answer);
    return r;
}

async function mensagemCliente(args) {
    const cort = cortesia.analisar(args.question);
    return noTom(await montarMensagem({ ...args, cort }), cort);
}

async function montarMensagem({ question, history = [], nome, semCumprimento = false, cort }) {
    const cat = await repo.catalog();
    const primeiro = primeiroNome(nome);
    // Só cortesia ("obrigado pela atenção", "bom dia, tudo bem?", "bom fim de semana!"): retribui no mesmo tom.
    // E-mail na mensagem e carro citado seguem o caminho normal.
    if (cort.soCortesia && !semCumprimento && !/[\w.+-]+@[\w-]+\.[\w.]+/.test(question) && !modelosCitados(cat, entender(cat, question)).length) {
        const answer = cortesia.pecasCliente(cort, { nome: primeiro, vendedorFalou: vendedorJaFalou(history), puro: true });
        if (answer) return { mode: "cliente", answer, aviso: null, sources: [] };
    }
    // Sem a parte de cortesia, sobra a pergunta ("obrigado! e a autonomia?" -> "e a autonomia?")
    const pergunta = cort.tem && cort.resto ? cort.resto : question;
    // Abreviações ("qto", "vlr"), nome de carro separado ("b 10") e erros de digitação ("jaeco") já corrigidos
    const q = entender(cat, pergunta);
    const ctx = contexto(cat);
    const oi = semCumprimento ? "" : abertura(cort, primeiro, history);

    let modelos = modelosCitados(cat, q);
    const citadosAgora = modelos.length;
    // Pergunta sobre a loja toda, sem citar carro ("qual tem mais autonomia?", "qual o mais barato?", "tem algum com banco ventilado?")
    if (!modelos.length) {
        const carroNaConversa = history.some(msg => msg && typeof msg.content === "string" && modelosCitados(cat, entender(cat, msg.content)).length);
        if (busca.ehPerguntaLoja(q, { semCarroNaConversa: !carroNaConversa })) {
            const r = busca.perguntaLoja(cat, q);
            const texto = r && busca.lojaCliente(cat, r);
            if (texto) return { mode: "cliente", answer: `${oi}${texto}`.trim(), aviso: null, sources: ctx.lista };
        }
    }
    if (!modelos.length) {
        for (const msg of [...history].reverse()) {
            if (!msg || typeof msg.content !== "string") continue;
            modelos = modelosCitados(cat, entender(cat, msg.content));
            if (modelos.length) break;
        }
    }

    // Cliente mandou o e-mail
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(question)) {
        return {
            mode: "cliente",
            answer: sortear([`Fechado${primeiro ? `, ${primeiro}` : ""}! Anotei seu e-mail, já te mando tudo por lá.`, `Perfeito${primeiro ? `, ${primeiro}` : ""}, anotado! Te mando por e-mail ainda hoje.`]),
            sources: []
        };
    }
    // "ok", "valeu", "obrigado": fecha com simpatia
    if (/^\s*(ok+|okay|blz|beleza|valeu|vlw|obrigad[oa]|brigad[oa]|show|top|perfeito|certo|combinado|fechado|massa|otimo)\b[\s\w!.,]{0,20}$/.test(q) && !/\?/.test(question)) {
        return {
            mode: "cliente",
            answer: sortear([`Imagina${primeiro ? `, ${primeiro}` : ""}! Qualquer dúvida é só me chamar.`, `Tamo junto${primeiro ? `, ${primeiro}` : ""}! Se pintar qualquer dúvida, me chama aqui.`, `Por nada${primeiro ? `, ${primeiro}` : ""}! Tô por aqui pro que precisar.`]),
            sources: []
        };
    }
    // Só um "oi" / "bom dia"
    if (!modelos.length && /^\s*(oi+|ola|opa|e ai|eai|bom dia|boa tarde|boa noite|tudo bem|td bem)\b[\s!?.,]*$/.test(q)) {
        return {
            mode: "cliente",
            answer: `${oi || "Opa! "}${sortear(["Me conta, qual carro te chamou atenção?", "Em que posso te ajudar? Tá olhando algum modelo?", "Tô à disposição! Tá pensando em algum carro?"])}`.trim(),
            sources: []
        };
    }
    // Test drive / visita
    if (/test ?drive|visitar|passar na loja|conhecer pessoalmente|agendar|marcar/.test(q) && !/preco|valor|autonomia/.test(q)) {
        const carro = modelos[0] ? ` o ${apelido(cat, modelos[0])}` : "";
        return {
            mode: "cliente",
            answer: `${oi}${sortear([`Bora! Vai ser um prazer te mostrar${carro}.`, `Fechado! Te encaixo num test drive${carro ? ` com${carro}` : ""}.`, `Demais! Vamos marcar sim${carro ? `, você vai curtir${carro}` : ""}.`])} ${sortear(["Qual dia e horário ficam melhor pra você?", "Que dia fica bom pra você? De manhã ou à tarde?"])}`.trim(),
            sources: []
        };
    }
    // "Onde eu vou carregar?" (sem carro citado)
    if (!modelos.length && /onde (eu )?(vou|vai|da pra|posso|consigo) carregar|onde (se )?carrega/.test(q)) {
        return {
            mode: "cliente",
            answer: `${oi}Na maioria dos casos você carrega em casa, durante a noite, numa tomada ou num wallbox, e acorda com a bateria cheia. Pra viagem, tem eletroposto na estrada também.`.trim(),
            sources: []
        };
    }
    // Ultra-Híbrido: "precisa de tomada?", "e se a bateria acabar?" (sem carro citado: o da loja)
    if (extras.perguntaReev(q)) {
        const alvo = modelos.length ? modelos : cat.models.filter(x => cat.brands.find(b => b.id === x.brandId)?.own && x.soldInBrazil !== false);
        const r = extras.respostaReev(cat, alvo, q, (v, sp) => (ctx.usar(v, sp), ""));
        if (r) return { mode: "cliente", answer: `${oi}${r.cliente}`.trim(), aviso: null, sources: ctx.lista };
    }
    // "Qual a garantia da Omoda?", "a garantia cobre a bateria?" (sem carro citado): a garantia da marca ou da loja
    if (!modelos.length && /garantia/.test(q)) {
        const r = garantiaDaMarca(cat, q, ctx);
        if (r) return { mode: "cliente", answer: `${oi}${r}`.trim(), aviso: null, sources: ctx.lista };
    }
    if (!modelos.length) return null;

    const m = modelos[0];
    const OUTRO_ASSUNTO = /preco|custa|valor|autonomia|garantia|quantos km|recarga|carregar|porta.?malas|potencia|financ|parcela/;
    let corTexto = null, corAviso = null;
    // Versões do mesmo carro ("C10 elétrico ou ultra híbrido?") e cor específica ("tem o C10 verde?")
    if (modelos.length === 1) {
        const d = extras.diferencaVersoes(cat, m, q, (v, sp) => (ctx.usar(v, sp), ""));
        if (d) return { mode: "cliente", answer: `${oi}${d.cliente}`.trim(), aviso: null, sources: ctx.lista };
        const c = extras.respostaCor(cat, m, q, (v, sp) => (ctx.usar(v, sp), ""));
        // Só a cor: responde já. Cor + outro assunto ("tem verde? quanto custa?"): a cor vai na frente do resto
        if (c && !OUTRO_ASSUNTO.test(q)) return { mode: "cliente", answer: `${oi}${c.cliente}`.trim(), aviso: c.aviso, sources: ctx.lista };
        if (c) { corTexto = c.cliente; corAviso = c.aviso; }
    }
    const pedeComparacao = modelos.length >= 2 && /\bx\b|\bvs\b|versus|contra|compar|\bou\b|melhor|diferenca|mais (espacoso|economico|barato|forte|potente|rapido)/.test(q);
    const CUSTO = /\b(quanto|custo|gasto|gasta|preco)\b.{0,25}(carregar|recarga|recarregar|carga)|(carregar|recarga).{0,25}(custa|custo|gasto|preco)/;
    const pedeCusto = !/tempo|demora|minuto|hora/.test(q) && CUSTO.test(q);

    let r = null;
    if (pedeComparacao) r = await comparacao(cat, modelos[0], modelos[1], q, ctx);
    // "Tem X?": procura o item em qualquer texto da ficha (itens de série, ADAS, conectividade...)
    const termo = corTexto ? null : busca.termoTem(q, modelos.flatMap(x => [x.name, cat.brands.find(b => b.id === x.brandId)?.name || "", ...cat.versions.filter(v => v.modelId === x.id).map(v => v.name)]), { simNao: true });
    if (!r && termo) {
        const achou = busca.itemCliente(cat, busca.itemDoModelo(cat, m, versoesDe(cat, m, q), termo));
        if (achou) r = { texto: achou.texto, aviso: achou.aviso, fecho: "" };
    }
    // Citou o nome exato de um item da ficha ("garantia de pintura"): responde só esse item
    if (!r && chavesPeloNomeExato(versoesDe(cat, m, q), q, TRATADAS).length) r = ficha(cat, m, q, ctx, true);
    if (!r) {
        // Cada assunto pedido vira uma parte da resposta, na ordem em que o cliente perguntou
        // ("quantos cavalos e qual a autonomia" -> potência e autonomia)
        const assuntos = [
            { re: CUSTO, ok: pedeCusto, fn: () => custoRecarga(cat, m, q, ctx) || hibridoSemTomada(cat, m, q, ctx), preco: false },
            { re: /preco|custa|valor|tabela|financ|parcela|campanha|promoc|black friday|quanto (ta|esta|sai|fica|e o|e a)\b/, ok: !pedeCusto, fn: () => preco(cat, m, q, ctx), preco: true },
            { re: /autonomia|alcance|quantos km|(quanto|quantos km).{0,20}(roda|anda|faz|aguenta|dura)|(roda|anda) quanto|so (na bateria|no eletrico)|consumo|economic|gasta muito|viaj|viagem|estrada(?! de terra)|rodovia/, ok: true, fn: () => autonomia(cat, m, q, ctx) },
            { re: /garantia/, ok: true, fn: () => garantia(cat, m, q, ctx) },
            { re: /recarga|carregar|carregamento|carrega(?!dor)|carregador (rapido|de parede|em casa)|wallbox|tomada|eletroposto/, ok: !pedeCusto && !/inducao|celular|smartphone|sem fio/.test(q) && !/(vem|acompanha|inclui)\w* (com )?(o |um )?carregador/.test(q), fn: () => hibridoSemTomada(cat, m, q, ctx) || tempoRecarga(cat, m, q, ctx) },
            { re: /automatic|cambio|marcha|manual/, ok: true, fn: () => automatico(cat, m, q, ctx) },
            { re: new RegExp(INTENCOES_FICHA.map(i => i.termos.source).join("|")), ok: true, fn: () => ficha(cat, m, q, ctx), ficha: true }
        ].map(a => ({ ...a, pos: a.ok ? q.search(a.re) : -1 }))
            // Item achado só pelo nome (campo novo, por exemplo): a ficha entra por último
            .map(a => (a.ficha && a.pos < 0 && chavesPorNome(versoesDe(cat, m, q), q, TRATADAS).length ? { ...a, pos: q.length } : a))
            .filter(a => a.pos >= 0).sort((a, b) => a.pos - b.pos);
        const partes = [];
        for (const a of assuntos) {
            const p = a.fn();
            if (p && !partes.some(x => x.texto === p.texto)) partes.push({ ...p, preco: a.preco });
            if (partes.length >= 3) break;
        }
        if (partes.length) {
            const nome = apelido(cat, m);
            // Da segunda parte em diante, "O B10 tem..." vira "Ele tem..."
            const texto = partes.map((p, i) => (i === 0 ? p.texto : p.texto.replace(new RegExp(`^O ${escapar(nome)} `), "Ele "))).join(" ");
            r = { texto, fecho: (partes.find(p => p.preco) || partes[0]).fecho };
        }
    }
    // Só citou o carro, sem pedir nada específico ("e o C10?", "me fala do B10", "tenho interesse no 7")
    // Perguntou se tem um item e ele não está na ficha: sem resposta (o vendedor confere), nada de resumo genérico
    // nem resposta de outro assunto ("tem CarPlay?" -> não manda a conectividade que não fala de CarPlay)
    if (termo && (!r || (!r.aviso && !busca.termoPresente(r.texto, termo) && !pedeComparacao))) return null;
    if (!r && (/me fala|fala (do|mais)|\be o\b|\be a\b|sobre o|conhecer|detalhes|como e o|interess|gostei/.test(q) || (citadosAgora && q.replace(/[?!.,]/g, " ").trim().split(/\s+/).length <= 3))) r = resumo(cat, m, q, ctx);
    if (!r && corTexto) r = { texto: "", fecho: "" };
    if (!r) return null;
    // "O C10 vem no Verde Boreal. Ele começa em R$ ..." (sem repetir o nome do carro)
    if (corTexto) r = { ...r, texto: `${corTexto} ${r.texto.replace(new RegExp(`^O ${escapar(apelido(cat, m))} `), "Ele ")}`.trim() };

    const avisos = [];
    if (corAviso) avisos.push(corAviso);
    // "Quanto custa cada cor?" sem preço por cor na base: o vendedor fica sabendo antes de mandar
    const PRECO = /preco|custa|valor|tabela|quanto (ta|esta|sai|fica)/;
    if (pedePrecoPorCor(/\bcor(es)?\b/.test(q) ? ["cores"] : [], q, PRECO.test(q)) && !temPrecoDeCor(versoesDe(cat, m, q))) {
        avisos.push("A base não tem preço por cor: o valor é o da versão. Se a pintura tiver acréscimo, confira antes de mandar.");
    }
    if (m.soldInBrazil === false) avisos.push(`${m.name} não é vendido no Brasil (só referência).`);
    if (r.aviso) avisos.push(r.aviso);
    if (ctx.naoConfirmados.size) avisos.push(`Não confirmado: ${[...ctx.naoConfirmados].slice(0, 3).join(", ")}. Confira antes de mandar.`);
    return {
        mode: "cliente",
        // "porta-malas de de 435 a 465" -> "de 435 a 465" (quando o número muda entre as versões)
        answer: `${oi}${r.texto}`.replace(/\b(de|em) de (\d)/g, "$1 $2").replace(/\ba de (\d)/g, "a $1").replace(/\s+/g, " ").trim(),
        aviso: avisos.join(" ") || null,
        sources: ctx.lista
    };
}

// Pergunta que bate com uma objeção ou dúvida frequente cadastrada (ex.: "híbrido que não carrega
// economiza mesmo?"): usa só a parte que responde o cliente. Para antes das orientações ao vendedor
// ("Mostre...", "Na calculadora...", "Não prometa..."). Na dúvida (resultado fraco ou empatado), não responde.
const ORIENTACAO = /^(mostre|use|apresente|reconhe[cç]a|ofere[cç]a|n[aã]o prometa|na calculadora|se (ele|o cliente|houver)|explique|compare|pergunte|lembre|cite|diga|fale|evite|convide|leve|deixe|multiplique|consulte|confira)\b/i;
async function respostaDaBase({ question, history = [], nome }) {
    const cort = cortesia.analisar(question);
    if (cort.soCortesia) return null;
    const pergunta = cort.tem && cort.resto ? cort.resto : question;
    const catalogo = await repo.catalog();
    const { results } = await knowledge.search(entender(catalogo, pergunta), { limit: 20 });
    // Só argumento do mesmo assunto da pergunta ("pode lavar?" -> "Pode lavar e andar na chuva?")
    const doAssunto = extras.argumentosRelevantes(pergunta, results, catalogo);
    const top = doAssunto[0];
    if (!top) return null;
    const segundo = doAssunto[1];
    if (top.score < 3) return null; // resultado fraco
    if (segundo && extras.relevancia(pergunta, segundo).comuns === extras.relevancia(pergunta, top).comuns && segundo.score > top.score * 0.88) return null; // empatado

    const cat = await repo.catalog();
    const a = cat.arguments.find(x => `arg-${x.id}` === top.id);
    if (!a || !["OBJECAO", "FAQ"].includes(a.type)) return null;
    const uteis = [];
    for (const f of String(a.body).split(/(?<=[.!?])\s+/)) {
        if (ORIENTACAO.test(f.trim())) break;
        uteis.push(f.trim());
    }
    if (!uteis.length) return null;
    const texto = uteis.join(" ")
        .replace(/^(Sim|N[aã]o)[:.]\s*(\S)/i, (_, sn, letra) => `${maiuscula(sn.toLowerCase())}! ${letra.toUpperCase()}`);
    const ctx = contexto(cat);
    ctx.citar({ titulo: a.title, fonte: cat.sources.find(x => x.id === a.sourceId), status: a.status, updatedAt: a.updatedAt, texto: a.body, tipo: top.kind });
    const oi = abertura(cort, primeiroNome(nome), history);
    return noTom({
        mode: "cliente",
        answer: `${oi}${texto}`.replace(/\s+/g, " ").trim(),
        aviso: a.status && a.status !== "OFICIAL" ? "Essa informação não está confirmada na base. Confira antes de mandar." : null,
        sources: ctx.lista
    }, cort);
}

module.exports = { mensagemCliente, respostaDaBase, primeiroNome, apelido };
