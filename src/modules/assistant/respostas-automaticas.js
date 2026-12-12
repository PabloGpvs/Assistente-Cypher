// Respostas automáticas, sem IA paga.
// Entende o tipo de pergunta (número da ficha, comparação, objeção, preço, custo de recarga)
// e monta a resposta direto com os dados cadastrados, citando a fonte [1], [2]...
// Quando não reconhece a pergunta, devolve null e o assistente mostra os trechos da base.

const repo = require("../../database/repository");
const { versionFull, modelSummary, sourceOf } = require("../vehicles/vehicle.service");
const { compare } = require("../comparator/comparator.service");
const knowledge = require("../knowledge/knowledge.service");
const extras = require("./respostas-extras");
const contraproposta = require("../comparator/contraproposta.service");
const { entender } = require("./entender");
const busca = require("./busca-ficha");

const norm = t => knowledge.normalize(t);
const num = (n, casas = 1) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const reais = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
// Minúscula na primeira letra, menos em sigla ("DC de 30% a 80%", "ADAS")
const minusculaInicial = t => t && !/^[A-ZÀ-Ý]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
const semParenteses = t => String(t || "").replace(/\s*\([^)]*\)/g, "").trim();
const metrosDe = mm => num(mm / 1000, 2);
const TARIFA_MEDIA = 0.95; // R$/kWh, só para estimativa rápida (a calculadora usa a tarifa do cliente)

// O que a pergunta pede
const INTENCOES = [
    { chaves: ["autonomia_inmetro", "autonomia_wltp", "autonomia_total_wltp", "autonomia_total_nedc", "autonomia_total", "consumo_cidade_kml", "consumo_estrada_kml"], termos: /autonomia|alcance|quantos km|(quanto|quantos km).{0,20}(roda|anda|faz|aguenta|dura)|(roda|anda) quanto|so (na bateria|no eletrico)|economic|gasta muito|beberr/ },
    { chaves: ["bateria_kwh"], termos: /bateria|kwh/ },
    { chaves: ["potencia_cv"], termos: /potencia|cavalos|\bcv\b|forca\b/ },
    { chaves: ["torque_nm"], termos: /torque/ },
    { chaves: ["zero_100"], termos: /0 a 100|zero a cem|acelera/ },
    { chaves: ["vel_max"], termos: /velocidade|maxima/ },
    { chaves: ["recarga_dc_kw", "dc_30_80_min"], termos: /recarga rapida|carregador rapido|carga rapida|\bdc\b|eletroposto/ },
    { chaves: ["recarga_ac_kw"], termos: /em casa|wallbox|tomada|\bac\b/ },
    { chaves: ["recarga_dc_kw", "dc_30_80_min", "recarga_ac_kw"], termos: /recarga|carregar|carregamento|carrega(?!dor)|carregador (rapido|de parede|em casa)/ },
    { chaves: ["autonomia_inmetro", "autonomia_wltp", "autonomia_total_wltp", "autonomia_total", "dc_30_80_min"], termos: /viaj|viagem|estrada(?! de terra)|rodovia|pegar a estrada/ },
    { chaves: ["altura_solo_mm", "tracao"], termos: /estrada de terra|\bterra\b|off.?road|\blama\b|buraco|chao batido|trilha|fazenda|sitio|roca\b/ },
    { chaves: ["porta_malas_l"], termos: /porta.?malas|bagag|mala/ },
    { chaves: ["comprimento_mm", "entre_eixos_mm"], termos: /tamanho|comprimento|dimens|medidas/ },
    { chaves: ["entre_eixos_mm", "porta_malas_l"], termos: /espaco|entre.?eixos|banco de tras/ },
    { chaves: ["airbags", "ncap", "adas"], termos: /seguranca|seguro\b|ncap|estrelas|colisao/ },
    { chaves: ["airbags"], termos: /airbag/ },
    { chaves: ["adas"], termos: /adas|piloto|assistente de faixa|frenagem|ponto cego/ },
    { chaves: ["garantia_anos", "garantia_bateria"], termos: /garantia/ },
    { chaves: ["tela_central_pol"], termos: /tela|multimidia|central/ },
    { chaves: ["teto"], termos: /teto/ },
    { chaves: ["tracao"], termos: /tracao|4x4|\bawd\b|integral|(nas )?quatro rodas/ },
    { chaves: ["motor_combustao"], termos: /gasolina|gerador|combustao|tanque|abastec|etanol|alcool|\bflex\b/ },
    { chaves: ["consumo_kwh_100"], termos: /consumo|gasta quanto de energia/ },
    { chaves: ["lugares"], termos: /lugar|pessoas|cabe quantos|quantos cabem|familia grande/ },
    { chaves: ["cambio"], termos: /cambio|automatic|manual|marcha/ },
    { chaves: ["cores_internas"], termos: /cor(es)? (interna|de dentro|do interior|dos? bancos?|do acabamento)|interior (preto|claro|escuro|bege|caramelo|cinza)|acabamento interno|por dentro (e|vem) (de )?que cor|que cor (e|vem) (o interior|por dentro)/ },
    { chaves: ["cores"], termos: /\bcor(es)?\b(?! (interna|de dentro|do interior|dos? bancos?|do acabamento))|colorid/ },
    { chaves: ["pneus"], termos: /pneu/ },
    { chaves: ["rodas_pol"], termos: /\baro\b|\brodas\b/ },
    { chaves: ["altura_solo_mm"], termos: /altura (do|ao|livre do) (solo|chao)|vao livre|baixo demais|bate embaixo|lombada|valeta/ },
    { chaves: ["largura_mm"], termos: /largura|\blargo\b/ },
    { chaves: ["altura_mm"], termos: /\baltura\b(?! (do|ao|livre do) (solo|chao))|\balto\b/ },
    { chaves: ["peso_kg"], termos: /\bpeso\b|quanto pesa|pesado/ },
    { chaves: ["tanque_l"], termos: /tanque|litros de (combustivel|gasolina)/ },
    { chaves: ["som"], termos: /\bsom\b|alto.?falante|caixas? de som|\baudio\b/ },
    { chaves: ["bancos"], termos: /\bbancos?\b(?! de tras)|couro|ventilad|aquecimento do banco|massag/ },
    { chaves: ["ar_condicionado"], termos: /ar.?condicionado|climatiz|\bar quente\b/ },
    { chaves: ["itens_serie"], termos: /itens de serie|de serie|o que vem|vem com o que|equipad|opcionais|acessorios/ }
];

// Item da ficha pelo nome: acha qualquer item (inclusive os campos novos criados nos Cadastros)
// cujo nome aparece na pergunta ("quais cores tem?" -> "Cores disponíveis"; "garantia de pintura" -> campo novo)
const PALAVRAS_GENERICAS = new Set(["garantia", "bateria", "recarga", "autonomia", "consumo", "potencia", "preco", "valor", "carro", "versao", "motor",
    "total", "eletrica", "eletrico", "combinada", "central", "rapida", "casa", "veiculo", "gasolina", "inmetro", "wltp", "nedc", "cidade", "estrada",
    "conducao", "disponiveis", "sistema", "tecnologia", "teste", "com", "sem", "para", "dos", "das"]);
const raiz = w => w.replace(/(oes|aes|es|s)$/, "");
function chavesPorNome(versoes, q, ignorar = []) {
    const daPergunta = new Set(norm(q).split(/[^a-z0-9]+/).filter(w => w.length >= 3).map(raiz));
    const achadas = new Set();
    for (const v of versoes) {
        for (const s of v.specs || []) {
            if (ignorar.includes(s.key) || achadas.has(s.key)) continue;
            if (/capacidade de carga/i.test(s.label || "") && !/capacidade|carga util|peso|\bkg\b|aguenta/.test(norm(q))) continue;
            const palavras = norm(String(s.label || "").replace(/\s*\([^)]*\)/g, "")).split(/[^a-z0-9]+/)
                .filter(w => w.length >= 3 && !PALAVRAS_GENERICAS.has(w)).map(raiz);
            if (palavras.some(w => daPergunta.has(w))) achadas.add(s.key);
        }
    }
    return [...achadas];
}
// Item citado pelo nome exato ("garantia de pintura"): a pergunta é sobre ele, não sobre a garantia em geral
function chavesPeloNomeExato(versoes, q, ignorar = []) {
    const pergunta = ` ${norm(q).replace(/[^a-z0-9]+/g, " ")} `;
    const achadas = new Set();
    for (const v of versoes) {
        for (const s of v.specs || []) {
            if (ignorar.includes(s.key)) continue;
            const nome = norm(String(s.label || "").replace(/\s*\([^)]*\)/g, "")).replace(/[^a-z0-9]+/g, " ").trim();
            if (nome.split(" ").length >= 2 && pergunta.includes(` ${nome} `)) achadas.add(s.key);
        }
    }
    return [...achadas];
}

// Cores: "quantas cores tem?" é a pintura; as cores internas só entram se perguntou do interior
const PEDE_INTERIOR = /intern|de dentro|interior|dos? bancos?|acabamento|por dentro/;
function semCoresInternas(chaves, q) {
    return chaves.includes("cores") && !PEDE_INTERIOR.test(q) ? chaves.filter(k => k !== "cores_internas") : chaves;
}
// "Quanto custa cada cor?": pergunta de preço por cor
const PEDE_PRECO_COR = /cada (uma|cor)|por cor|\bcada\b|diferenca|mais (cara|caro)|acrescimo|adicional|(muda|mudam|altera|alteram|influencia|influenciam|interfere|interferem) (o |no )?(preco|valor)|metalica|perolizad|solida/;
const pedePrecoPorCor = (chaves, q, pedePreco) => chaves.includes("cores") && pedePreco && PEDE_PRECO_COR.test(q);
// A ficha tem um campo com o preço da pintura ("Preço por cor", "Adicional de pintura")?
const ehPrecoDeCor = s => { const t = norm(`${s.label || ""} ${s.key || ""}`); return /\bcor|pintura/.test(t) && /preco|valor|adicional|acrescimo|custo/.test(t); };
const temPrecoDeCor = versoes => versoes.some(v => (v.specs || []).some(ehPrecoDeCor));
const AVISO_PRECO_COR = "Preço por cor: a base não tem diferença de preço por cor cadastrada, então os valores acima são os da versão. Se alguma pintura (metálica, perolizada, bicolor) tiver acréscimo, confira na tabela da loja e cadastre no painel.";

const FRASES = {
    autonomia_inmetro: v => `${v} só na bateria (Inmetro)`,
    autonomia_wltp: v => `${v} só na bateria (WLTP, medição europeia)`,
    autonomia_total_wltp: v => `até ${v} no total com o gerador (WLTP)`,
    autonomia_total_nedc: v => `até ${v} no total com o motor a combustão (NEDC)`,
    dc_30_80_min: v => `de 30% a 80% em ${v}`,
    garantia_anos: v => `${v} de garantia do veículo`,
    garantia_bateria: v => `bateria: ${semParenteses(v)}`
};

// Fontes citadas na resposta
function citacoes() {
    const lista = [];
    function citar({ titulo, fonte, status, updatedAt, texto, tipo = "Ficha técnica" }) {
        const nome = fonte?.name || "Fonte não informada";
        let item = lista.find(x => x.source === nome && x.title === titulo);
        if (!item) {
            item = { n: lista.length + 1, kind: tipo, title: titulo, status: status || "OFICIAL", source: nome, url: fonte?.url || null, updatedAt, text: "" };
            lista.push(item);
        }
        if (texto && !item.text.includes(texto)) item.text += (item.text ? " · " : "") + texto;
        if (status && status !== "OFICIAL") item.status = status;
        return `[${item.n}]`;
    }
    return { lista, citar };
}

// Modelos e versões citados
function modelosCitados(cat, pergunta) {
    const q = ` ${norm(pergunta)} `;
    const apelidos = [];
    const limpo = t => norm(t).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    for (const m of cat.models) {
        const nome = limpo(m.name);
        const marca = limpo(cat.brands.find(b => b.id === m.brandId)?.name || "");
        const palavras = nome.split(" ");
        const primeira = palavras[0];
        // Com a marca na frente ("omoda 5", "jaecoo 7") e, se não for curto demais, só o nome
        const opcoes = new Set();
        if (marca) [nome, palavras.slice(0, 2).join(" "), primeira].forEach(x => opcoes.add(`${marca} ${x}`));
        if (nome.length >= 3) opcoes.add(nome);
        if (palavras.slice(0, 2).join(" ").length >= 3) opcoes.add(palavras.slice(0, 2).join(" "));
        const repetida = cat.models.filter(x => limpo(x.name).split(" ")[0] === primeira).length > 1;
        if (!repetida && primeira.length >= 3) opcoes.add(primeira);
        // Nome curto com letra e número ("E5"): também vale sozinho, se nenhum outro modelo usa
        if (!repetida && /^([a-z]\d|\d[a-z])$/.test(primeira)) opcoes.add(primeira);
        for (const a of opcoes) apelidos.push({ a, m });
    }
    apelidos.sort((x, y) => y.a.length - x.a.length);
    const achados = [];
    let resto = q.replace(/[^a-z0-9 ]/g, " ");
    for (const { a, m } of apelidos) {
        const re = new RegExp(`\\b${a.replace(/ /g, "\\s+")}\\b`);
        if (re.test(resto)) {
            if (!achados.includes(m)) achados.push(m);
            resto = resto.replace(re, " ");
        }
    }
    // ordem em que aparecem na pergunta
    return achados.sort((x, y) => q.indexOf(norm(x.name).split(" ")[0]) - q.indexOf(norm(y.name).split(" ")[0]));
}

function qualificador(q) {
    if (/ultra|reev|gerador|extensor/.test(q)) return "REEV";
    if (/plug ?in|phev|shs ?p\b/.test(q)) return "PHEV";
    if (/hibrido|hev|shs ?h\b/.test(q)) return "HIBRIDO"; // qualquer híbrido: REEV, PHEV ou HEV
    if (/eletrico|bev|100%/.test(q)) return "BEV";
    return null;
}
const HIBRIDOS = ["REEV", "PHEV", "HEV"];
const confereMotor = (qual, powertrain) => (qual === "HIBRIDO" ? HIBRIDOS.includes(powertrain) : powertrain === qual);

// Versões que a pergunta pede: pelo tipo de motor ("ultra-híbrido", "elétrico") e pelo nome da versão
// ("Prestige", "Elite", "Comfort"...). Sem nada disso na pergunta, ficam todas.
function filtrarVersoes(versoes, q) {
    const qual = qualificador(q);
    let vs = versoes;
    if (qual && vs.some(v => confereMotor(qual, v.powertrain))) vs = vs.filter(v => confereMotor(qual, v.powertrain));
    if (vs.length < 2) return vs;
    const palavras = v => new Set(norm(v.name).split(/[^a-z0-9]+/).filter(p => p.length >= 4));
    const todas = vs.map(palavras);
    const distintas = [...new Set(todas.flatMap(t => [...t]))].filter(p => !todas.every(t => t.has(p)));
    const pedidas = distintas.filter(p => new RegExp(`\\b${p}\\b`).test(q));
    if (!pedidas.length) return vs;
    const filtradas = vs.filter((v, i) => pedidas.some(p => todas[i].has(p)));
    return filtradas.length ? filtradas : vs;
}

const nomeVersao = (cat, v) => `${cat.brands.find(b => b.id === cat.models.find(m => m.id === v.modelId)?.brandId)?.name || ""} ${v.name}`.trim();

function valorDe(item) {
    if (typeof item.numeric === "number") return `${num(item.numeric)}${item.unit ? " " + item.unit : ""}`;
    return item.value;
}

function avisoStatus(itens) {
    const ruins = itens.filter(i => i.status && i.status !== "OFICIAL");
    if (!ruins.length) return "";
    return `\n\nAtenção: ${ruins.map(i => i.label || i.titulo).filter(Boolean).slice(0, 3).join(", ")} ${ruins.length > 1 ? "estão marcados" : "está marcado"} como não confirmado. Confira antes de passar ao cliente.`;
}

function avisoReferencia(modelos) {
    const ref = modelos.filter(m => m.soldInBrazil === false);
    return ref.length ? `\n\n${ref.map(m => m.name).join(", ")}: não vendido no Brasil, dados da ficha europeia (só referência).` : "";
}

// Tipos de resposta
// "É 4x4?": responde sim ou não antes de dizer a tração
const TRACAO_INTEGRAL = /integral|4x4|awd|quatro|dianteira e traseira|dois motores/i;
const fraseTracao4x4 = valor => (TRACAO_INTEGRAL.test(String(valor)) ? `é 4x4, sim: tração ${minusculaInicial(String(valor))}` : `não é 4x4: tem tração ${String(valor).toLowerCase()}`);

function respostaFicha(cat, modelos, chaves, q, citar) {
    const qual = qualificador(q);
    const pede4x4 = /4x4|\bawd\b|integral|quatro rodas/.test(q);
    const linhas = [];
    const usados = [];
    for (const m of modelos) {
        const versoes = filtrarVersoes(cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v)), q);
        const nomeModelo = `${cat.brands.find(b => b.id === m.brandId)?.name || ""} ${m.name}`.trim();
        // Versões com os mesmos números ficam numa linha só ("igual nas 3 versões"), em vez de repetir
        const grupos = [];
        for (const v of versoes) {
            let itens = chaves.map(k => v.specs.find(s => s.key === k)).filter(Boolean);
            // Consumo em km/l só entra na autonomia de quem não tem autonomia elétrica (híbrido pleno), ou se pediu consumo
            if (itens.some(i => i.key.startsWith("autonomia")) && !/consumo|km\/l|economic|gasolina/.test(q)) itens = itens.filter(i => !i.key.startsWith("consumo_"));
            if (!itens.length) continue;
            const titulo = nomeVersao(cat, v);
            const frases = itens.map(i => (i.key === "tracao" && pede4x4 ? fraseTracao4x4(i.value)
                : FRASES[i.key] ? FRASES[i.key](valorDe(i)) : `${minusculaInicial(i.label)}: ${valorDe(i)}`));
            const refs = itens.map(i => citar({ titulo, fonte: i.source, status: i.status, updatedAt: i.updatedAt, texto: `${i.label}: ${valorDe(i)}` }));
            const chave = frases.join("; ");
            let g = grupos.find(x => x.chave === chave);
            if (!g) grupos.push(g = { chave, frases, versoes: [], refs: [] });
            g.versoes.push(v.name.startsWith(m.name) ? (v.name.slice(m.name.length).trim() || v.name) : v.name);
            g.refs.push(...refs);
            usados.push(...itens);
        }
        for (const g of grupos) {
            const refs = [...new Set(g.refs)].join("");
            const quem = grupos.length === 1
                ? `**${nomeModelo}**${g.versoes.length > 1 ? ` (igual ${g.versoes.length === 2 ? "nas duas" : `nas ${g.versoes.length}`} versões)` : ""}`
                : `**${nomeModelo} ${g.versoes.join(" e ")}**`;
            linhas.push(`${quem}: ${g.frases.join("; ")} ${refs}`);
        }
    }
    if (!linhas.length) return null;
    let texto = linhas.length === 1 ? linhas[0] : linhas.map(l => `• ${l}`).join("\n");

    // Frase pronta para os assuntos mais comuns
    const primeira = usados[0];
    if (chaves.includes("autonomia_inmetro") && linhas.length) {
        const bev = usados.find(i => i.key === "autonomia_inmetro" && i.numeric > 150);
        const total = usados.find(i => i.key.startsWith("autonomia_total"));
        if (total) texto += `\n\nComo falar com o cliente: "No dia a dia você roda no elétrico, e na viagem o motor a gasolina garante até ${valorDe(total)} sem depender de eletroposto."`;
        else if (bev) texto += `\n\nComo falar com o cliente: "São ${valorDe(bev)} pelo Inmetro, que é a medição mais rigorosa. Na prática, uma carga cobre a semana de quem roda na cidade."`;
    } else if (chaves.includes("garantia_anos") && primeira) {
        const anos = usados.find(i => i.key === "garantia_anos");
        if (anos) texto += `\n\nComo falar com o cliente: "São ${valorDe(anos)} de garantia do carro e 8 anos para a bateria e o motor elétrico, que é a parte que mais preocupa quem nunca teve elétrico."`;
    }
    return texto + avisoStatus(usados) + avisoReferencia(modelos);
}

function respostaPreco(cat, modelos, citar) {
    const linhas = [];
    const usados = [];
    for (const m of modelos) {
        for (const v of cat.versions.filter(x => x.modelId === m.id)) {
            const titulo = nomeVersao(cat, v);
            const fonte = sourceOf(cat, v.sourceId);
            if (v.price == null) { linhas.push(`• **${titulo}**: sem preço no Brasil`); continue; }
            linhas.push(`• **${titulo}**: ${reais(v.price)} ${citar({ titulo, fonte, status: v.priceStatus, updatedAt: v.updatedAt, texto: `Preço: ${reais(v.price)}`, tipo: "Preço" })}`);
            usados.push({ status: v.priceStatus, label: `preço do ${titulo}` });
        }
    }
    if (!linhas.length) return null;
    let texto = linhas.join("\n");
    const proprias = modelos.filter(m => cat.brands.find(b => b.id === m.brandId)?.own);
    const campanha = cat.market.filter(e => e.kind === "CAMPANHA" && proprias.some(m => m.brandId === e.brandId))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    if (campanha) {
        texto += `\n\nCampanha: ${campanha.title}. ${campanha.detail || ""} ${citar({ titulo: campanha.title, fonte: sourceOf(cat, campanha.sourceId), status: campanha.status, updatedAt: campanha.date, texto: campanha.detail, tipo: "Mercado" })}`;
    }
    return texto + avisoStatus(usados) + avisoReferencia(modelos);
}

function respostaCustoRecarga(cat, modelos, q, citar) {
    const qual = qualificador(q);
    const linhas = [];
    for (const m of modelos) {
        const versoes = filtrarVersoes(cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v)), q);
        for (const v of versoes) {
            const bat = v.specs.find(s => s.key === "bateria_kwh");
            if (!bat) continue;
            const titulo = nomeVersao(cat, v);
            const auto = v.specs.find(s => s.key === "autonomia_inmetro") || v.specs.find(s => s.key === "autonomia_wltp");
            const custo = bat.numeric * TARIFA_MEDIA;
            const porKm = auto?.numeric ? ` (cerca de R$ ${num(custo / auto.numeric, 2)} por km)` : "";
            linhas.push(`• **${titulo}**: bateria de ${valorDe(bat)} ${citar({ titulo, fonte: bat.source, status: bat.status, updatedAt: bat.updatedAt, texto: `Bateria: ${valorDe(bat)}` })}, carga completa por cerca de ${reais(custo)}${porKm}`);
        }
    }
    if (!linhas.length) return null;
    return `${linhas.join("\n")}\n\nConta feita com tarifa média estimada de R$ ${num(TARIFA_MEDIA, 2)}/kWh. Para o valor do cliente, use a Calculadora (aba Custo de uso) com a tarifa da conta de luz dele.`
        + avisoReferencia(modelos);
}

function escolherVersao(cat, modelo, q, rival) {
    const versoes = cat.versions.filter(v => v.modelId === modelo.id).map(v => versionFull(cat, v));
    const pedidas = filtrarVersoes(versoes, q);
    if (pedidas.length < versoes.length) return pedidas[0];
    // Compara maçã com maçã: contra híbrido, usa uma versão híbrida; contra elétrico, a elétrica
    if (rival) {
        const tipoRival = versionFull(cat, cat.versions.find(v => v.modelId === rival.id)).powertrain;
        const quer = HIBRIDOS.includes(tipoRival) ? "HIBRIDO" : "BEV";
        const parecida = versoes.find(v => confereMotor(quer, v.powertrain));
        if (parecida) return parecida;
    }
    return versoes[0];
}

// O que a comparação deve olhar, pelo que foi perguntado ("qual tem mais autonomia, C10 ou Jaecoo 7?" -> só autonomia)
const FOCO = [
    { termos: /autonomia|alcance|anda mais|roda mais|vai mais longe|quantos km/, tipo: "autonomia" },
    { termos: /porta-malas|bagag|\bmalas?\b/, chaves: ["porta_malas_l"] },
    { termos: /espaco|espacoso|tamanho|grande\b|cabe mais|comprimento/, chaves: ["entre_eixos_mm", "comprimento_mm", "porta_malas_l"] },
    { termos: /potencia|potente|cavalos|\bcv\b|forte|torque/, chaves: ["potencia_cv", "torque_nm"] },
    { termos: /mais rapido|acelera|0 a 100/, chaves: ["zero_100"] },
    { termos: /bateria/, chaves: ["bateria_kwh"] },
    { termos: /seguranca|seguro\b|airbag|ncap/, chaves: ["airbags", "ncap"] },
    { termos: /tela|multimidia/, chaves: ["tela_central_pol"] },
    { termos: /recarga|carrega/, chaves: ["dc_30_80_min", "recarga_dc_kw", "recarga_ac_kw"] },
    { termos: /garantia/, chaves: ["garantia_anos", "garantia_bateria"] },
    { termos: /\bpeso\b|pesado|pesa/, chaves: ["peso_kg"] },
    { termos: /consumo|economic|gasta menos/, chaves: ["consumo_kwh_100", "consumo_cidade_kml", "consumo_estrada_kml"] },
    { termos: /preco|barato|caro|valor|custa|em conta/, preco: true }
];

async function respostaComparacao(cat, a, b, q, citar) {
    const focos = FOCO.filter(f => f.termos.test(q));
    // Autonomia: só no elétrico e no total, separados, com todas as versões pedidas de cada um
    if (focos.some(f => f.tipo === "autonomia")) {
        const vsA = filtrarVersoes(cat.versions.filter(v => v.modelId === a.id).map(v => versionFull(cat, v)), q);
        const vsB = filtrarVersoes(cat.versions.filter(v => v.modelId === b.id).map(v => versionFull(cat, v)), q);
        const c = busca.compararAutonomia(cat, a, vsA, b, vsB);
        if (c.el.a || c.el.b || c.tot.a || c.tot.b) return busca.autonomiaVendedor(cat, c, citar) + avisoReferencia([a, b]);
    }
    const va = escolherVersao(cat, a, q, b);
    const vb = escolherVersao(cat, b, q, a);
    if (!va || !vb) return null;
    const c = await compare([va.id, vb.id]);
    const [ca, cb] = c.columns;
    const nomeA = `${ca.brand} ${ca.versionName}`;
    const nomeB = `${cb.brand} ${cb.versionName}`;
    // "o 5 SHS-H Comfort ganha em..." -> "o Jaecoo 5 SHS-H Comfort ganha em..."
    const rotA = /^\d/.test(ca.versionName) ? nomeA : ca.versionName;
    const rotB = /^\d/.test(cb.versionName) ? nomeB : cb.versionName;
    const fmt = (cel, linha) => (typeof cel.numeric !== "number" ? cel.value
        : linha.unit === "mm" ? `${metrosDe(cel.numeric)} m` : `${num(cel.numeric)}${linha.unit ? " " + linha.unit : ""}`);

    // Perguntou de um assunto: compara só ele, com os números dos dois
    const chavesFoco = [...new Set(focos.flatMap(f => f.chaves || []))];
    const focoPreco = focos.some(f => f.preco);
    if (chavesFoco.length || focoPreco) {
        const itens = [];
        let pontosA = 0, pontosB = 0;
        if (focoPreco && ca.price != null && cb.price != null) {
            itens.push(`• preço: ${reais(ca.price)} contra ${reais(cb.price)}`);
            if (ca.price < cb.price) pontosA++; else if (cb.price < ca.price) pontosB++;
        }
        for (const linha of c.groups.flatMap(g => g.rows).filter(l => chavesFoco.includes(l.key))) {
            const [x, y] = linha.cells;
            if (!x || !y) continue;
            const ref = citar({ titulo: nomeA, fonte: x.source, status: x.status, texto: `${linha.label}: ${fmt(x, linha)}` })
                + citar({ titulo: nomeB, fonte: y.source, status: y.status, texto: `${linha.label}: ${fmt(y, linha)}` });
            itens.push(`• ${minusculaInicial(semParenteses(linha.label))}: ${fmt(x, linha)} contra ${fmt(y, linha)} ${ref}`);
            if (x.best && !y.best) pontosA++; else if (y.best && !x.best) pontosB++;
        }
        if (itens.length) {
            const veredito = pontosA > pontosB ? `nesse ponto, o ${rotA} leva vantagem.` : pontosB > pontosA ? `nesse ponto, o ${rotB} leva vantagem.` : "nesse ponto, os dois ficam empatados.";
            return `**${nomeA} x ${nomeB}**\n\n**Resposta:** ${veredito}\n\n${itens.join("\n")}` + avisoReferencia([a, b]);
        }
    }
    // Nomes que o vendedor fala (a ficha usa os nomes técnicos)
    const NOMES = { dc_30_80_min: "tempo de recarga rápida (30% a 80%)", recarga_dc_kw: "potência de recarga rápida", recarga_ac_kw: "recarga em casa",
        zero_100: "aceleração (0 a 100 km/h)", entre_eixos_mm: "entre-eixos", autonomia_inmetro: "autonomia elétrica", tela_central_pol: "tela central" };
    const CURTOS = { dc_30_80_min: "tempo de recarga rápida", recarga_dc_kw: "potência de recarga", zero_100: "aceleração", entre_eixos_mm: "espaço interno" };
    const rotulo = linha => NOMES[linha.key] || minusculaInicial(semParenteses(linha.label));

    // Só entram as diferenças que o cliente percebe (5% ou mais); as maiores primeiro, até 4 de cada lado
    const ganhaA = [], ganhaB = [];
    if (ca.price != null && cb.price != null && ca.price !== cb.price) {
        const dif = Math.abs(ca.price - cb.price);
        (ca.price < cb.price ? ganhaA : ganhaB).push({ peso: 9, curto: "preço", texto: `preço: ${reais(dif)} a menos (${reais(Math.min(ca.price, cb.price))} contra ${reais(Math.max(ca.price, cb.price))})` });
    }
    for (const linha of c.groups.flatMap(g => g.rows)) {
        const [x, y] = linha.cells;
        if (!x || !y || linha.key === "reais_por_km" || (!x.best && !y.best)) continue;
        if (typeof x.numeric === "number" && typeof y.numeric === "number") {
            const maior = Math.max(Math.abs(x.numeric), Math.abs(y.numeric)) || 1;
            if (Math.abs(x.numeric - y.numeric) / maior < 0.05) continue;
        }
        const [vence, perde] = x.best ? [x, y] : [y, x];
        const ref = citar({ titulo: nomeA, fonte: x.source, status: x.status, texto: `${linha.label}: ${fmt(x, linha)}` })
            + citar({ titulo: nomeB, fonte: y.source, status: y.status, texto: `${linha.label}: ${fmt(y, linha)}` });
        const peso = typeof x.numeric === "number" && typeof y.numeric === "number"
            ? Math.abs(x.numeric - y.numeric) / (Math.max(Math.abs(x.numeric), Math.abs(y.numeric)) || 1) : 0.05;
        (x.best ? ganhaA : ganhaB).push({ peso, curto: CURTOS[linha.key] || rotulo(linha).replace(/\s*\(.*\)$/, ""), texto: `${rotulo(linha)}: ${fmt(vence, linha)} contra ${fmt(perde, linha)} ${ref}` });
    }
    const top = l => l.sort((p, q2) => q2.peso - p.peso).slice(0, 4);
    const A = top(ganhaA), B = top(ganhaB);
    const lista = itens => itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}` : itens[0];

    let texto = `**${nomeA}** (${ca.price != null ? reais(ca.price) : "sem preço no Brasil"}) x **${nomeB}** (${cb.price != null ? reais(cb.price) : "sem preço no Brasil"})`;
    // Resumo em uma frase
    const partes = [];
    if (A.length) partes.push(`o ${rotA} ganha em ${lista(A.slice(0, 3).map(i => i.curto))}`);
    if (B.length) partes.push(`o ${rotB} ganha em ${lista(B.slice(0, 3).map(i => i.curto))}`);
    texto += partes.length ? `\n\n**Resumo:** ${partes.join("; ")}.` : "\n\n**Resumo:** na ficha cadastrada, os dois ficam praticamente empatados.";
    if (A.length) texto += `\n\n**Onde o ${rotA} leva vantagem**\n${A.map(i => `• ${i.texto}`).join("\n")}`;
    if (B.length) texto += `\n\n**Onde o ${rotB} leva vantagem**\n${B.map(i => `• ${i.texto}`).join("\n")}`;

    const tipoA = va.powertrain, tipoB = vb.powertrain;
    if (tipoA === "REEV" && tipoB === "PHEV") texto += `\n\n**Diferença de conceito:** no ${rotA} quem move as rodas é sempre o motor elétrico (o motor a gasolina só gera energia). No ${rotB}, híbrido plug-in, o motor a combustão também move as rodas.`;
    if (tipoA === "PHEV" && tipoB === "REEV") texto += `\n\n**Diferença de conceito:** no ${rotB} quem move as rodas é sempre o motor elétrico (o motor a gasolina só gera energia). No ${rotA}, híbrido plug-in, o motor a combustão também move as rodas.`;
    const modelos = [a, b].map(m => ({ ...m }));
    return texto + avisoReferencia(modelos);
}

function respostaArgumento(cat, resultados, citar) {
    // O segundo argumento só entra se for quase tão relevante quanto o primeiro
    const todos = resultados.filter(r => String(r.id).startsWith("arg-"));
    const args = todos.filter((r, i) => i === 0 || (i === 1 && r.score >= todos[0].score * 0.75));
    if (!args.length) return null;
    const TIPO = { OBJECAO: "Objeção", FAQ: "Pergunta frequente", DIFERENCIAL: "Diferencial", ARGUMENTO: "Argumento" };
    const partes = args.map((r, i) => {
        const a = cat.arguments.find(x => `arg-${x.id}` === r.id);
        if (!a) return null;
        const ref = citar({ titulo: a.title, fonte: sourceOf(cat, a.sourceId), status: a.status, updatedAt: a.updatedAt, texto: a.body, tipo: r.kind });
        const titulo = String(a.title).replace(/^["“]|["”]$/g, "");
        const frases = String(a.body).split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/).map(f => f.trim()).filter(Boolean);
        // Objeção: cada frase vira um passo de como responder; os outros tipos ficam em parágrafo
        const corpo = a.type === "OBJECAO" && frases.length > 1 ? `**Como responder**\n${frases.map(f => `• ${f}`).join("\n")}` : a.body;
        return `${i === 0 ? "" : "Também ajuda: "}**${TIPO[a.type] || "Argumento"}:** ${a.type === "OBJECAO" ? `“${titulo}”` : titulo} ${ref}\n${corpo}`;
    }).filter(Boolean);
    return partes.join("\n\n");
}

function respostaResumo(cat, modelo, citar) {
    const resumo = modelSummary(cat, modelo);
    const versoes = cat.versions.filter(v => v.modelId === modelo.id).map(v => versionFull(cat, v));
    const chaves = ["autonomia_inmetro", "autonomia_wltp", "autonomia_total_wltp", "potencia_cv", "bateria_kwh"];
    const linhas = versoes.map(v => {
        const titulo = nomeVersao(cat, v);
        const itens = chaves.map(k => v.specs.find(s => s.key === k)).filter(Boolean);
        const preco = v.price != null ? reais(v.price) : "sem preço no Brasil";
        const ref = itens[0] ? citar({ titulo, fonte: itens[0].source, status: itens[0].status, texto: itens.map(i => `${i.label}: ${valorDe(i)}`).join("; ") }) : "";
        return `• **${titulo}** (${preco}): ${itens.map(i => FRASES[i.key] ? FRASES[i.key](valorDe(i)) : `${valorDe(i)} de ${minusculaInicial(i.label)}`).join(", ")} ${ref}`;
    });
    return `**${resumo.fullName}**: ${modelo.description || modelo.tagline || ""}\n\n${linhas.join("\n")}` + avisoReferencia([modelo]);
}

// Entrada
// "R$ 185.000", "185 mil", "185000" -> número. O desconto é lido à parte.
function valorEmReais(trecho) {
    if (!trecho) return null;
    const mil = trecho.match(/(\d+(?:[.,]\d+)?)\s*mil\b/i);
    if (mil) return Math.round(Number(mil[1].replace(",", ".")) * 1000);
    const n = trecho.match(/\d{1,3}(?:\.\d{3})+|\d{4,7}/);
    return n ? Number(n[0].replace(/\./g, "")) : null;
}
function valoresDaPergunta(pergunta) {
    const reDesconto = /(?:desconto\s*(?:de|ate|até)?\s*)(r\$\s*)?[\d.,]+\s*(mil)?|(r\$\s*)?[\d.,]+\s*(mil)?\s*de\s*desconto/i;
    const trechoDesconto = pergunta.match(reDesconto)?.[0];
    const resto = trechoDesconto ? pergunta.replace(trechoDesconto, " ") : pergunta;
    const trechoPreco = resto.match(/r\$\s*[\d.,]+\s*(mil)?|\d+(?:[.,]\d+)?\s*mil\b|\b\d{1,3}(?:\.\d{3})+\b/i)?.[0];
    return { desconto: valorEmReais(trechoDesconto), precoRival: valorEmReais(trechoPreco) };
}

// Contraproposta: o concorrente bateu de frente com o nosso
async function respostaContraproposta(cat, nossoModelo, rivalModelo, question, q, citar) {
    const vn = escolherVersao(cat, nossoModelo, q, rivalModelo);
    const vr = escolherVersao(cat, rivalModelo, q, nossoModelo);
    if (!vn || !vr) return null;
    const { desconto, precoRival } = valoresDaPergunta(question);
    const r = await contraproposta.montar({ ownVersionId: vn.id, rivalVersionId: vr.id, rivalPrice: precoRival, discount: desconto });
    let texto = `**Como rebater: ${r.nosso.nome} x ${r.rival.nome}**`;
    if (r.perdas.length) {
        texto += `\n\nOnde o ${r.rival.versao} ganha e o que responder:`;
        for (const p of r.perdas) {
            const refs = p.linhas.map(l => l.fontes.map(f => citar({ titulo: f.veiculo, fonte: f.fonte, status: f.status, texto: `${l.rotulo}: ${f.veiculo === r.nosso.nome ? l.nosso : l.rival}` })).join("")).join("");
            const numeros = p.linhas.length === 1 ? `${p.linhas[0].rival} contra ${p.linhas[0].nosso}` : p.linhas.map(l => `${minusculaInicial(l.rotulo)} ${l.rival} contra ${l.nosso}`).join("; ");
            texto += `\n• **${p.rotulo}** (${numeros}) ${[...new Set(refs.match(/\[\d+\]/g))].join("")}\n${p.resposta}`;
        }
    } else texto += `\n\nNa ficha cadastrada, o ${r.rival.versao} não ganha do ${r.nosso.versao} em nenhum item numérico.`;
    if (r.preco) {
        const pr = r.preco;
        texto += `\n\nPreço: ${r.nosso.versao} ${reais(pr.nossoFinal)}${pr.desconto ? ` (com ${reais(pr.desconto)} de desconto)` : ""} x ${r.rival.versao} ${reais(pr.ofertaRival)}${pr.ofertaInformada ? " (oferta que o cliente recebeu)" : " (tabela)"}.`;
        texto += pr.diferenca > 0 ? ` O nosso fica ${reais(pr.diferenca)} acima: dá cerca de ${reais(pr.porMes)} por mês em ${pr.parcelas} parcelas, sem juros.`
            : pr.diferenca < 0 ? ` O nosso sai ${reais(-pr.diferenca)} mais barato.` : " Preços empatados.";
    }
    texto += `\n\nRoteiro:\n${r.roteiro.map((p, i) => `${i + 1}. ${p}`).join("\n")}`;
    texto += `\n\nPara gerar a simulação com desconto, use "Montar resposta" no fim do Comparador.`;
    return texto;
}

async function responder({ question, history = [], modelSlug }) {
    const cat = await repo.catalog();
    // Abreviações, nome de carro separado ("b 10") e erros de digitação ("jaeco") já corrigidos
    const q = entender(cat, question);
    const { lista, citar } = citacoes();

    let modelos = modelosCitados(cat, q);
    // Pergunta sobre a loja toda, sem citar carro ("qual tem mais autonomia?", "qual o mais barato?", "qual tem banco ventilado?")
    if (!modelos.length) {
        const carroNaConversa = Boolean(modelSlug) || history.some(m => m && typeof m.content === "string" && modelosCitados(cat, entender(cat, m.content)).length);
        if (busca.ehPerguntaLoja(q, { semCarroNaConversa: !carroNaConversa })) {
            const r = busca.perguntaLoja(cat, q);
            let texto = r && busca.lojaVendedor(cat, r, citar);
            // Não está em nenhuma ficha, mas há argumento do mesmo assunto ("tem pós-venda?" -> objeção do pós-venda)
            if (texto && /^Não achei isso/.test(texto.trim())) {
                const { results } = await knowledge.search(q, { limit: 20 });
                const doAssunto = extras.argumentosRelevantes(question, results, cat);
                if (doAssunto.length) texto = respostaArgumento(cat, doAssunto, citar);
            }
            if (texto) return { mode: "auto", answer: texto.trim(), sources: lista, naoAchou: /^Não achei isso/.test(texto.trim()) };
        }
    }
    // Pergunta de continuação ("e a garantia?"): usa o carro citado mais recentemente na conversa,
    // pelo cliente ou pelo vendedor, mesmo com "ok" e "um minuto" no meio
    if (!modelos.length) {
        for (const m of [...history].reverse()) {
            if (!m || typeof m.content !== "string") continue;
            modelos = modelosCitados(cat, entender(cat, m.content));
            if (modelos.length) break;
        }
    }
    if (!modelos.length && modelSlug) modelos = cat.models.filter(m => m.slug === modelSlug);
    modelos = modelos.map(m => ({ ...m, soldInBrazil: m.soldInBrazil !== false }));

    const pedeObjecao = /cliente (acha|diz|disse|falou|reclama|tem medo|pergunta|perguntou|quer saber)|como (respond|rebat|contorn|argument)|objec|explic|expliq|o que e\b|como funciona|diferenca entre|vale a pena/.test(q);
    const pedeComparacao = modelos.length >= 2 && /\bx\b|\bvs\b|versus|contra|compar|\bou\b|melhor|diferenca/.test(q);
    const pedeCustoRecarga = !/tempo|demora|minuto|hora/.test(q) && /\b(quanto|custo|gasto|gasta|preco)\b.{0,25}(carregar|recarga|recarregar|carga)|(carregar|recarga).{0,25}(custa|custo|gasto|preco)/.test(q);
    const pedePreco = !pedeCustoRecarga && /preco|custa|valor|tabela|financ|parcela|campanha|promoc|black friday|quanto (ta|esta|sai|fica|e o|e a)\b/.test(q);
    let chaves = [...new Set(INTENCOES.filter(i => i.termos.test(q)).flatMap(i => i.chaves))];
    const chavesDaPergunta = chaves.length > 0; // assunto da ficha pedido com todas as letras (cores, porta-malas...)
    // "Carregador por indução" é do celular, não da bateria do carro
    if (/inducao|celular|smartphone|sem fio/.test(q)) chaves = chaves.filter(k => !["recarga_dc_kw", "dc_30_80_min", "recarga_ac_kw"].includes(k));
    if (chaves.includes("garantia_anos") && !/kwh|capacidade|tamanho da bateria/.test(q)) chaves = chaves.filter(k => k !== "bateria_kwh");
    // Itens que não têm uma regra própria (campos novos, por exemplo): acha pelo nome
    if (modelos.length) {
        const versoesDoModelo = cat.versions.filter(v => v.modelId === modelos[0].id).map(v => versionFull(cat, v));
        const exatas = chavesPeloNomeExato(versoesDoModelo, q, ["garantia_anos", "garantia_bateria"]);
        chaves = exatas.length ? exatas : [...chaves, ...chavesPorNome(versoesDoModelo, q, chaves)];
    }
    chaves = semCoresInternas(chaves, q);
    // "O motor a gasolina move as rodas?" é sobre o motor, não sobre o aro
    if (/move(m)? as rodas|movimenta as rodas|empurra|traciona/.test(q)) chaves = chaves.filter(k => k !== "rodas_pol");
    // "Vem com carregador?" é item de série, não potência de recarga
    if (/(vem|acompanha|inclui)\w* (com )?(o |um )?carregador|carregador (vem|incluso|de brinde|portatil)/.test(q)) chaves = chaves.filter(k => !["recarga_dc_kw", "dc_30_80_min", "recarga_ac_kw"].includes(k));
    const versoesCitadas = modelos.flatMap(m => cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v)));
    const faltaPrecoCor = pedePrecoPorCor(chaves, q, pedePreco) && !temPrecoDeCor(versoesCitadas);
    if (pedePrecoPorCor(chaves, q, pedePreco) && !faltaPrecoCor) {
        for (const v of versoesCitadas) for (const sp of v.specs || []) if (ehPrecoDeCor(sp) && !chaves.includes(sp.key)) chaves.push(sp.key);
    }

    const pedeContraproposta = /contra ?proposta|contra-?oferta|rebat(e|er)|bat(e|er|endo) de frente|cobrir (a )?(oferta|proposta|simulação)|perdendo (a venda )?para|(concorrente|outro|ele) .{0,30}(e |esta |ta )?(melhor|mais barato|mais em conta)/.test(q);
    const marcaPropria = m => cat.brands.find(b => b.id === m.brandId)?.own;
    const nossoModelo = modelos.find(m => marcaPropria(m) && m.soldInBrazil);
    const rivalModelo = modelos.find(m => !marcaPropria(m));

    const citarSpec = (v, sp) => citar({ titulo: nomeVersao(cat, v), fonte: sp.source, status: sp.status, updatedAt: sp.updatedAt, texto: `${sp.label}: ${valorDe(sp)}` });
    let texto = null;
    let faltouNaBase = faltaPrecoCor;
    // "As cores mudam o valor?" sem citar carro: o preço é por versão
    if (!modelos.length && pedePrecoPorCor(/\bcor(es)?\b|pintura/.test(q) ? ["cores"] : [], q, pedePreco || /valor|preco|cara|caro/.test(q))) {
        const nossos = cat.models.filter(m => marcaPropria(m) && m.soldInBrazil !== false);
        const versoesNossas = nossos.flatMap(m => cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v)));
        if (temPrecoDeCor(versoesNossas)) {
            const chavesCor = [...new Set(versoesNossas.flatMap(v => v.specs.filter(ehPrecoDeCor).map(sp => sp.key)))];
            texto = respostaFicha(cat, nossos, chavesCor, q, citar);
        } else {
            texto = "**Na base, o preço é por versão:** não há diferença de preço por cor cadastrada em nenhum modelo da loja. Se alguma pintura (metálica, perolizada, bicolor) tiver acréscimo, confira na tabela da loja e cadastre no painel (um campo \"Preço por cor\" na ficha).";
            faltouNaBase = true;
        }
    }
    if (!texto && pedeContraproposta && nossoModelo && rivalModelo) texto = await respostaContraproposta(cat, nossoModelo, rivalModelo, question, q, citar);
    if (!texto && pedeComparacao) texto = await respostaComparacao(cat, modelos[0], modelos[1], q, citar);
    // Versões do mesmo carro ("C10 elétrico ou ultra híbrido?")
    if (!texto && modelos.length === 1) {
        const d = extras.diferencaVersoes(cat, modelos[0], q, citarSpec);
        if (d) texto = `${d.vendedor}\n\nComo falar com o cliente: "${d.cliente}"`;
    }
    // Ultra-Híbrido: "precisa de tomada?", "e se a bateria acabar?" (sem carro citado: o da loja)
    if (!texto && extras.perguntaReev(q)) {
        const alvo = modelos.length ? modelos : cat.models.filter(m => marcaPropria(m) && m.soldInBrazil !== false);
        const r = extras.respostaReev(cat, alvo, q, citarSpec);
        if (r) texto = `${r.vendedor}\n\nComo falar com o cliente: "${r.cliente}"`;
    }
    // Cor específica ("tem o C10 verde?")
    if (!texto && modelos.length === 1) {
        const r = extras.respostaCor(cat, modelos[0], q, citarSpec);
        // Cor + preço na mesma pergunta ("tem verde? quanto custa?"): as duas respostas
        const preco = r && pedePreco ? respostaPreco(cat, modelos, citar) : null;
        if (r) texto = `${r.vendedor}${preco ? `\n\n${preco}` : ""}${r.aviso ? `\n\n${r.aviso}` : ""}`;
    }
    if (!texto && pedeObjecao) {
        // Busca sem o nome do modelo, para não esconder os argumentos gerais da marca
        let semModelo = question;
        for (const m of modelos) semModelo = semModelo.replace(new RegExp(m.name.split(" ")[0].replace(/[-]/g, "\\-"), "ig"), " ");
        const { results } = await knowledge.search(semModelo, { limit: 20 });
        texto = respostaArgumento(cat, extras.argumentosRelevantes(question, results, cat), citar);
        // Explicação ligada a um modelo: soma os números que importam
        if (texto && modelos.length === 1) {
            const chavesExtra = chaves.length ? chaves : (qualificador(q) === "REEV" ? ["autonomia_inmetro", "autonomia_total_wltp", "autonomia_total_nedc"] : []);
            const extra = chavesExtra.length ? respostaFicha(cat, modelos, chavesExtra, q, citar) : null;
            if (extra) texto += `\n\n**Números do ${modelos[0].name}**\n${extra}`;
        }
    }
    // "Tem X?": procura o item em qualquer texto da ficha (itens de série, ADAS, conectividade...)
    let termo = modelos.length ? busca.termoTem(q, modelos.flatMap(m => [m.name, cat.brands.find(b => b.id === m.brandId)?.name || "", ...cat.versions.filter(v => v.modelId === m.id).map(v => v.name)]), { simNao: true }) : null;
    // "Tem carregamento rápido?" é a recarga da ficha, não um item de série
    if (termo && /carreg|recarg/.test(norm(String(termo))) && chaves.some(k => ["recarga_dc_kw", "dc_30_80_min"].includes(k))) termo = null;
    if (!texto && termo) {
        const itens = modelos.map(m => busca.itemDoModelo(cat, m, filtrarVersoes(cat.versions.filter(v => v.modelId === m.id).map(v => versionFull(cat, v)), q), termo));
        const achou = busca.itemVendedor(cat, itens, citar);
        if (achou) texto = achou + avisoReferencia(modelos);
    }
    if (!texto && modelos.length && pedeCustoRecarga) texto = respostaCustoRecarga(cat, modelos, q, citar);
    if (!texto && modelos.length && pedePreco) {
        texto = respostaPreco(cat, modelos, citar);
        // Preço junto com outro assunto da ficha ("quantas cores tem e quanto custa?"): responde os dois,
        // na ordem em que foram perguntados
        if (texto && chavesDaPergunta && chaves.length) {
            const daFicha = respostaFicha(cat, modelos, chaves, q, citar);
            if (daFicha) {
                const posPreco = q.search(/preco|custa|valor|tabela|quanto (ta|esta|sai|fica)/);
                const posFicha = Math.min(...INTENCOES.filter(i => i.termos.test(q)).map(i => q.search(i.termos)).filter(n => n >= 0));
                texto = posFicha < posPreco ? `${daFicha}\n\n${texto}` : `${texto}\n\n${daFicha}`;
            }
        }
        if (texto && faltaPrecoCor) texto += `\n\n${AVISO_PRECO_COR}`;
    }
    if (!texto && modelos.length && chaves.length) {
        texto = respostaFicha(cat, modelos, chaves, q, citar);
        // "Tem X?" e a ficha respondeu outro assunto (que nem cita o item): melhor dizer que não achou
        if (texto && termo && !busca.termoPresente(texto, termo)) texto = null;
    }
    // Pergunta que a equipe já respondeu em Cadastros (dúvida frequente vinda de "Perguntas sem resposta"):
    // vale mais que o "não achei" e que o resumo genérico do carro
    if (!texto) {
        const { results } = await knowledge.search(question, { limit: 6 });
        // Só quando o título bate com a pergunta (quase todas as palavras), não por citar o mesmo carro
        const palavras = t => new Set(norm(t).split(/[^a-z0-9]+/).filter(w => w.length >= 4));
        const daPergunta = palavras(question);
        const parecida = r => {
            const doTitulo = palavras(r.title);
            const comuns = [...daPergunta].filter(w => doTitulo.has(w)).length;
            return daPergunta.size >= 2 && comuns / daPergunta.size >= 0.7;
        };
        const faq = results.find(r => String(r.id).startsWith("arg-") && parecida(r));
        if (faq) texto = respostaArgumento(cat, [faq, ...results.filter(r => r !== faq && String(r.id).startsWith("arg-"))], citar);
    }
    // Perguntou se tem um item e ele não está na ficha: não devolve o resumo genérico do carro
    if (!texto && termo) texto = `Não achei isso na ficha cadastrada do ${modelos.map(m => `${cat.brands.find(b => b.id === m.brandId)?.name || ""} ${m.name}`.trim()).join(" nem do ")}. Antes de responder ao cliente, confirme com a fábrica ou cadastre o item no painel.`;
    if (!texto && modelos.length === 1) {
        // Resumo do carro só quando a pergunta é genérica ("me fala do B10", "e o C10?");
        // pergunta de outro assunto ("a revisão é cara?", "cabe cadeirinha?") não vira resumo
        const generica = /me fala|fala (do|da|mais)|\be o\b|\be a\b|sobre o|conhecer|detalhes|como e o|interess|gostei|resumo|ficha|apresent/.test(q)
            || q.replace(/[?!.,]/g, " ").trim().split(/\s+/).length <= 3 || Boolean(modelSlug) && !chaves.length && q.split(/\s+/).length <= 5;
        if (generica) texto = respostaResumo(cat, modelos[0], citar);
        else {
            const nome = `${cat.brands.find(b => b.id === modelos[0].brandId)?.name || ""} ${modelos[0].name}`.trim();
            texto = `Não achei isso na ficha cadastrada do ${nome}. Antes de responder ao cliente, confirme com a loja ou com a fábrica e cadastre a informação no painel.`;
        }
    }
    // Assunto da ficha sem citar carro ("garantia da bateria", "recarga rápida"): responde para a nossa linha toda
    // (só os assuntos que o cliente pergunta da marca inteira; "cor favorita do vendedor" não vira lista de cores)
    const DA_LINHA = ["garantia_anos", "garantia_bateria", "recarga_dc_kw", "dc_30_80_min", "recarga_ac_kw", "porta_malas_l", "lugares"];
    if (!texto && !modelos.length && chaves.length && chaves.every(k => DA_LINHA.includes(k))) {
        const nossos = cat.models.filter(m => marcaPropria(m) && m.soldInBrazil !== false);
        if (nossos.length) texto = respostaFicha(cat, nossos, chaves, q, citar);
    }
    if (!texto) {
        // Sem modelo: tenta um argumento/FAQ que responda direto
        const { results } = await knowledge.search(q, { limit: 20 });
        // Só argumento do mesmo assunto ("pode lavar?" -> lavar); senão é melhor dizer que não tem
        const doAssunto = extras.argumentosRelevantes(question, results, cat);
        if (doAssunto.length) texto = respostaArgumento(cat, doAssunto, citar);
    }
    if (!texto) return null;
    // naoAchou: o item não está na ficha; a resposta avisa, e a pergunta vai para "Perguntas sem resposta"
    return { mode: "auto", answer: texto.trim(), sources: lista, naoAchou: /^Não achei isso/.test(texto.trim()) || faltouNaBase };
}

module.exports = { responder, modelosCitados, _util: { valorDe, semCoresInternas, pedePrecoPorCor, temPrecoDeCor, ehPrecoDeCor, norm, num, reais, qualificador, confereMotor, filtrarVersoes, escolherVersao, citacoes, nomeVersao, entender, chavesPorNome, chavesPeloNomeExato } };
