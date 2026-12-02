// Base do Assistente Cypher: linha Leapmotor vendida no Brasil e principais concorrentes.
// Pesquisa feita em 01/12/2026 nas fichas técnicas oficiais (Stellantis Media Brasil,
// BYD Brasil e rede Geely) e, para preços e campanhas, na imprensa especializada.
// Cada versão e cada item da ficha apontam para a fonte de onde o número saiu.
//
// Referências usam slug (texto) para ficar legível; o seed e o modo
// demonstração convertem em ids.
//
// Specs: { chave: valor }, { chave: [valor, "STATUS"] } ou { chave: [valor, "STATUS", "fonte"] }.
// Status e fonte padrão vêm da versão (specStatus e source). O preço usa priceSource.
// Para atualizar o banco depois de editar este arquivo: npm run atualizar-fichas

const VERIFICADO = "2026-12-01";

const sources = [
    // ---- Leapmotor (fichas oficiais publicadas pela Stellantis) ----
    { key: "st-c10-bev", name: "Ficha técnica oficial Leapmotor C10 Elétrico (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/522" },
    { key: "st-c10-reev", name: "Ficha técnica oficial Leapmotor C10 Ultra-Híbrido (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/521" },
    { key: "st-b10-bev", name: "Ficha técnica oficial Leapmotor B10 Elétrico (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/520" },
    { key: "st-b10-reev", name: "Ficha técnica oficial Leapmotor B10 Ultra-Híbrido (Stellantis Media Brasil)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/download-model-document/572" },
    { key: "st-b10-reev-press", name: "Comunicado Leapmotor B10 Ultra-Híbrido 2027 (Stellantis, 28/09/2026)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/leapmotor/press/leapmotor-b10-ultra-hibrido-2027-amplia-a-unica-gama-com-tecnologia-reev-do-brasil" },
    { key: "st-garantia", name: "Comunicado: Leapmotor amplia garantia para seis anos (Stellantis, 22/09/2026)", kind: "OFICIAL", url: "https://www.media.stellantis.com/br-pt/leapmotor/press/leapmotor-amplia-garantia-da-sua-gama-para-seis-anos" },
    { key: "st-lancamento", name: "Comunicado de estreia da Leapmotor no Brasil (Stellantis, 04/11/2025)", kind: "OFICIAL", url: "https://www.media.stellantis.com/uploads/br/news/lancamentoleapmotor-690a7ffb0afcc.pdf" },
    { key: "c10-itens", name: "Itens de série do C10 (ficha oficial distribuída pela rede e imprensa: O Povo, Motorshow)", kind: "IMPRENSA", url: "https://www.opovo.com.br/noticias/veiculos/2025/11/08/leapmotor-c10-o-suv-com-um-gerador-de-energia-ambulante.html" },
    { key: "b10-itens", name: "Itens de série do B10 Elétrico (CNN Brasil e AutoPapo, abr/2026)", kind: "IMPRENSA", url: "https://www.cnnbrasil.com.br/auto/leapmotor-b10-sera-nacional-e-suv-eletrico-parte-de-r-182-990/" },
    { key: "ncap-c10", name: "Euro NCAP: Leapmotor C10, 5 estrelas (2024)", kind: "OFICIAL", url: "https://www.euroncap.com/en/results/leapmotor/c10/53757" },
    { key: "ncap-b10", name: "Leapmotor B10: 5 estrelas Euro NCAP (comunicado Stellantis Portugal)", kind: "OFICIAL", url: "https://www.media.stellantis.com/uploads/pt/attachment/5106/leapmotorb10_cincoestrelasncap-691edf95d2b5f.pdf" },
    { key: "leap-precos", name: "Preços públicos Leapmotor na campanha de Black Friday (Autoo, nov/2026)", kind: "IMPRENSA", url: "https://www.autoo.com.br/black-friday-da-leapmotor-mantm-preos-dos-suvs-mas-oferece-brindes-e-financiamento/" },
    { key: "leap-bf", name: "Black Friday Leapmotor: condições de financiamento (Vrum, nov/2026)", kind: "IMPRENSA", url: "https://www.vrum.com.br/bom-negocio/2026/11/7537602-leapmotor-oferece-suvs-com-ipva-seguro-ou-wallbox-gratis-em-black-friday.html" },
    { key: "t03-brasil", name: "Leapmotor T03 não será vendido no Brasil (Garagem360)", kind: "IMPRENSA", url: "https://garagem360.com.br/leapmotor-t03-fica-para-tras-e-stellantis-desiste-de-lancar-rival-do-byd-dolphin-mini/" },
    { key: "st-t03-eu", name: "Ficha técnica oficial Leapmotor T03, versão europeia (Stellantis Media)", kind: "OFICIAL", url: "https://www.media.stellantis.com/uploads/fr/attachment/8217/t03brochure_en-66f58fb03368c.pdf" },
    { key: "t03-preco-pt", name: "Preço do T03 em Portugal (Guia do Automóvel)", kind: "IMPRENSA", url: "https://www.guiadoautomovel.pt/marcas/leapmotor/T03/precos" },

    // ---- Concorrentes ----
    { key: "geely-ex5", name: "Ficha técnica Geely EX5 (rede Geely Brasil)", kind: "OFICIAL", url: "https://static.autoforce.com/plugins/files/clientes/geely-brasil/produtos/ws/ficha-tecnica-geely-ex5.pdf" },
    { key: "geely-ex5-preco", name: "Preço Geely EX5 (Gazeta SP, set/2026)", kind: "IMPRENSA", url: "https://www.gazetasp.com.br/automotor/geely-ex5-oferece-nova-opcao-de-acabamento-da-cabine-na-versao-max-sem-custo-adicional/" },
    { key: "geely-emi", name: "Lançamento do Geely EX5 EM-i (O Povo, 16/04/2026)", kind: "IMPRENSA", url: "https://www.opovo.com.br/noticias/veiculos/2026/04/16/amp/geely-lanca-ex5-hibrido-com-autonomia-de-1-300-km-partindo-de-rs-1999-mil.html" },
    { key: "byd-yuan", name: "Ficha técnica BYD Yuan Plus AWD (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_YuanPlusAWD_V2.pdf" },
    { key: "byd-yuan-preco", name: "Preço BYD Yuan Plus AWD 2027 (AutoPapo)", kind: "IMPRENSA", url: "https://autopapo.com.br/noticia/byd-renova-yuan-plus-com-tracao-integral-e-desempenho-aprimorado/" },
    { key: "byd-songplus", name: "Ficha técnica BYD Song Plus 1.5T DM-i (BYD Brasil, jul/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_SongPlus1.5T_V2.pdf" },
    { key: "byd-songplus-preco", name: "Comunicado BYD Song Plus 2027 (BYD Brasil, 04/03/2026)", kind: "OFICIAL", url: "https://www.byd.com/br/noticias-byd-brasil/byd-song-plus-2027-alcanca-um-novo-patamar-com-motor-turbo---bat" },
    { key: "byd-songpro", name: "Ficha técnica BYD Song Pro DM-i Flex (BYD Brasil, rev. 05/08/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/product/songpro-flex/BYD_SongProFlex_Rev3_05_08_2026.pdf" },
    { key: "byd-songpro-preco", name: "Lançamento BYD Song Pro Flex 2027 (Band, 05/08/2026)", kind: "IMPRENSA", url: "https://www.band.com.br/bandmotor/noticias/novo-byd-song-pro-2027-ganha-visual-renovado-sem-subir-de-preco-202608052206" },
    { key: "byd-dolphin-gs", name: "Ficha técnica BYD Dolphin GS (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinGS_V2.pdf", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-se", name: "Ficha técnica BYD Dolphin Special Edition (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinSE_V2.pdf", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-plus", name: "Ficha técnica BYD Dolphin Plus (BYD Brasil, rev. 09/07/2026)", kind: "OFICIAL", url: "https://www.byd.com/material/__CN/byd-site/br/fichas-tecnicas-2026/update-13-07-2026/07-13-2026---ficha-txiunica/BYD_DolphinPlus_V2.pdf", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-site", name: "Página oficial do BYD Dolphin (BYD Brasil)", kind: "OFICIAL", url: "https://www.byd.com/br/car/dolphin", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-se-preco", name: "Comunicado de lançamento do Dolphin Special Edition (BYD Brasil, 07/04/2026)", kind: "OFICIAL", url: "https://www.byd.com/br/byd-lan%C3%A7a-dolphin-special-edition-e-yuan-plus-2027-tra%C3%A7%C3%A3o-integral", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-gs-preco", name: "Dolphin GS 2026 mantém preço de R$ 149.990 (Vrum, jul/2025; tabela FIPE 0 km de nov/2026 confirma)", kind: "IMPRENSA", url: "https://www.vrum.com.br/noticias/2025/07/7203200-byd-dolphin-gs-2026-estreia-com-novos-itens-e-mantem-preco-de-rs-149.html", checkedAt: "2026-12-02" },
    { key: "byd-dolphin-plus-preco", name: "Preços da família Dolphin 2027 (Tabela Carros, abr/2026)", kind: "IMPRENSA", url: "https://tabelacarros.com/post/byd-atualiza-linha-2027-com-dolphin-e-yuan-plus-potentes", checkedAt: "2026-12-02" },

    // ---- Internas ----
    { key: "base", name: "Base inicial Cypher (conferir com material oficial)", kind: "ESTIMATIVA", url: null },
    { key: "treinamento", name: "Treinamento interno da concessionária", kind: "INTERNO", url: null }
].map(s => ({ checkedAt: VERIFICADO, ...s }));

const brands = [
    { slug: "leapmotor", name: "Leapmotor", country: "China", own: true },
    { slug: "byd", name: "BYD", country: "China", own: false },
    { slug: "geely", name: "Geely", country: "China", own: false }
];

// Textos repetidos nas versões Leapmotor
const LEAP_GARANTIA = {
    garantia_anos: [6, "OFICIAL", "st-garantia"],
    garantia_bateria: ["8 anos para bateria, motor elétrico e inversor (veículo: 6 anos ou 150 mil km)", "OFICIAL", "st-garantia"]
};
const C10_EQUIP = {
    airbags: [7, "OFICIAL", "c10-itens"],
    adas: ["Leap Pilot (ADAS nível 2): piloto automático adaptativo com assistência em congestionamento, frenagem automática de emergência, assistente de faixa, alerta de ponto cego, leitura de placas e câmeras 360°", "OFICIAL", "c10-itens"],
    tela_central_pol: [14.6, "OFICIAL", "c10-itens"],
    ota: ["Sim", "OFICIAL", "c10-itens"],
    teto: ["Panorâmico Sky View de 2,1 m² (não abre)", "OFICIAL", "c10-itens"],
    conectividade: ["App Leapmotor com comandos remotos, chave digital no celular e cartão NFC, V2L (alimenta aparelhos externos)", "OFICIAL", "c10-itens"]
};

const models = [
    // Marca comercializada
    {
        slug: "leap-b10", brand: "leapmotor", name: "B10", bodyType: "SUV", segment: "SUV médio",
        powertrain: "BEV", color: "#4f6b8a",
        tagline: "SUV médio 100% elétrico ou Ultra-Híbrido, com tração traseira",
        description: "SUV médio de 4,5 m e 2,735 m de entre-eixos, produzido para o Brasil em duas versões: Elétrico (bateria de 56,2 kWh, 288 km pelo Inmetro) e Ultra-Híbrido REEV (bateria de 18,8 kWh e motor 1.5 que só gera energia, até 900 km WLTP). Nas duas, quem move as rodas é sempre o motor elétrico traseiro de 218 cv. Sete airbags, central de 14,6\" e teto panorâmico de série.",
        competitors: ["byd-song-pro", "geely-ex5", "byd-yuan-plus"],
        versions: [
            {
                name: "B10 Elétrico", modelYear: 2027, price: 182990, priceStatus: "OFICIAL", priceSource: "leap-precos",
                source: "st-b10-bev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 56.2, autonomia_inmetro: 288,
                    potencia_cv: 218, torque_nm: 240, zero_100: 7.6, vel_max: 170, tracao: "Traseira",
                    recarga_dc_kw: 140, recarga_ac_kw: 11, dc_30_80_min: 16,
                    comprimento_mm: 4515, entre_eixos_mm: 2735, porta_malas_l: 405,
                    airbags: [7, "OFICIAL", "b10-itens"],
                    adas: ["ADAS nível 2: piloto automático inteligente, centralizador de faixa, frenagem automática de emergência, alerta de ponto cego, alerta de tráfego cruzado com frenagem e câmera 360°", "OFICIAL", "b10-itens"],
                    ncap: ["5 estrelas Euro NCAP (2025)", "OFICIAL", "ncap-b10"],
                    tela_central_pol: [14.6, "OFICIAL", "b10-itens"],
                    teto: ["Panorâmico Skyview de 1,8 m² com cortina elétrica", "OFICIAL", "b10-itens"],
                    conectividade: ["Android Auto e Apple CarPlay sem fio, app Leap+", "OFICIAL", "b10-itens"],
                    ...LEAP_GARANTIA
                }
            },
            {
                name: "B10 Ultra-Híbrido", modelYear: 2027, price: 179990, priceStatus: "OFICIAL", priceSource: "st-b10-reev-press",
                source: "st-b10-reev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 18.8, autonomia_inmetro: 68, autonomia_total_wltp: 900,
                    potencia_cv: 218, torque_nm: 240, zero_100: 7.8, vel_max: 170, tracao: "Traseira",
                    motor_combustao: "1.5 a gasolina (1.499 cm³), só gera energia: não move as rodas. Tanque de 50 L",
                    recarga_dc_kw: 46, recarga_ac_kw: 6.6, dc_30_80_min: 18,
                    comprimento_mm: 4530, entre_eixos_mm: 2735, porta_malas_l: 350,
                    airbags: [7, "OFICIAL", "st-b10-reev-press"],
                    adas: ["Leap Pilot (nível 2): frenagem automática com detecção de pedestres e ciclistas, assistente de faixa, piloto automático adaptativo, alerta de tráfego cruzado traseiro, alerta de ponto cego, farol alto automático, leitura de placas e monitor de fadiga", "OFICIAL", "st-b10-reev-press"],
                    ncap: ["\"Nota máxima\" em testes de segurança, segundo a Leapmotor (o comunicado não diz qual programa)", "NAO_CONFIRMADO", "st-b10-reev-press"],
                    tela_central_pol: [14.6, "OFICIAL", "st-b10-reev-press"],
                    teto: ["Panorâmico SkyView de mais de 1,8 m²", "OFICIAL", "st-b10-reev-press"],
                    conectividade: ["Android Auto e Apple CarPlay sem fio, câmera 360°, som de 12 alto-falantes", "OFICIAL", "st-b10-reev-press"],
                    garantia_anos: [6, "OFICIAL", "st-b10-reev-press"],
                    garantia_bateria: ["8 anos para bateria, motor elétrico e componentes de alta tensão", "OFICIAL", "st-b10-reev-press"]
                }
            }
        ]
    },
    {
        slug: "leap-c10", brand: "leapmotor", name: "C10", bodyType: "SUV", segment: "SUV grande",
        powertrain: "BEV", color: "#1f5a44",
        tagline: "SUV grande 100% elétrico ou Ultra-Híbrido, com quase 1.000 km de autonomia",
        description: "SUV de 4,74 m com 2,825 m de entre-eixos e acabamento premium, em duas versões: Elétrico (bateria de 69,9 kWh, 338 km pelo Inmetro, porta-malas de 465 L + 32 L dianteiro) e Ultra-Híbrido REEV (bateria de 28,4 kWh, 111 km só no elétrico pelo Inmetro e até 950 km WLTP com o gerador 1.5). Tração sempre elétrica, traseira. 5 estrelas Euro NCAP.",
        competitors: ["byd-song-plus", "geely-ex5", "byd-yuan-plus", "byd-song-pro"],
        versions: [
            {
                name: "C10 Elétrico", modelYear: 2027, price: 214990, priceStatus: "OFICIAL", priceSource: "leap-precos",
                source: "st-c10-bev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 69.9, autonomia_inmetro: 338,
                    potencia_cv: 218, torque_nm: 320, zero_100: 8.3, vel_max: 170, tracao: "Traseira",
                    recarga_dc_kw: 84, recarga_ac_kw: 11, dc_30_80_min: 30,
                    comprimento_mm: 4739, entre_eixos_mm: 2825, porta_malas_l: 465,
                    ncap: ["5 estrelas Euro NCAP (2024)", "OFICIAL", "ncap-c10"],
                    ...C10_EQUIP,
                    ...LEAP_GARANTIA
                }
            },
            {
                name: "C10 Ultra-Híbrido", modelYear: 2027, price: 219990, priceStatus: "OFICIAL", priceSource: "leap-precos",
                source: "st-c10-reev", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 28.4, autonomia_inmetro: 111, autonomia_total_wltp: 950,
                    potencia_cv: 215, torque_nm: 320, zero_100: 8.2, vel_max: 170, tracao: "Traseira",
                    motor_combustao: "1.5 a gasolina (1.499 cm³, ciclo Atkinson), só gera energia: não move as rodas. Tanque de 50 L",
                    recarga_dc_kw: 65, recarga_ac_kw: 6.6, dc_30_80_min: 18,
                    comprimento_mm: 4739, entre_eixos_mm: 2825, porta_malas_l: 435,
                    ncap: ["5 estrelas Euro NCAP (teste de 2024, feito na versão elétrica)", "OFICIAL", "ncap-c10"],
                    ...C10_EQUIP,
                    ...LEAP_GARANTIA
                }
            }
        ]
    },

    // Referência (não vendido no Brasil)
    {
        slug: "leap-t03", brand: "leapmotor", name: "T03", bodyType: "HATCH", segment: "Compacto urbano",
        powertrain: "BEV", color: "#7fa8a0", soldInBrazil: false,
        tagline: "Hatch urbano elétrico vendido na Europa (não vendido no Brasil)",
        description: "Fica no sistema só como referência: a Stellantis desistiu de vender o T03 no Brasil. Na Europa é um compacto de 3,62 m e 4 lugares, com bateria de 37,3 kWh e 265 km de autonomia combinada (WLTP), vendido a partir de cerca de 19,3 mil euros em Portugal. Os números abaixo são da ficha europeia; não há medição do Inmetro.",
        competitors: [],
        versions: [{
            name: "T03 (Europa)", modelYear: 2025, price: null, priceStatus: "NAO_CONFIRMADO", priceSource: "t03-preco-pt",
            source: "st-t03-eu", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 37.3, autonomia_wltp: 265, consumo_kwh_100: 16.3,
                potencia_cv: 95, torque_nm: 158, zero_100: 12.7, vel_max: 130, tracao: "Dianteira",
                recarga_dc_kw: 48, recarga_ac_kw: 6.6, dc_30_80_min: 36,
                comprimento_mm: 3620, entre_eixos_mm: 2400, porta_malas_l: 210,
                airbags: 6, adas: "LEAP Pilot: piloto automático adaptativo, frenagem automática de emergência, alerta de colisão, assistente e alerta de faixa, ponto cego, alerta de abertura de porta e monitor de fadiga",
                ncap: ["Sem resultado Euro NCAP publicado", "NAO_CONFIRMADO", "st-t03-eu"],
                tela_central_pol: 10.1, ota: "Sim", teto: "Panorâmico com cortina elétrica",
                conectividade: "App Leapmotor com comandos remotos e chave Bluetooth, Wi-Fi a bordo, navegação online"
            }
        }]
    },

    // Concorrentes
    {
        slug: "geely-ex5", brand: "geely", name: "EX5", bodyType: "SUV", segment: "SUV médio",
        powertrain: "BEV", color: "#8a99ad", competitors: [],
        tagline: "SUV médio 100% elétrico, tração dianteira",
        versions: [{
            name: "EX5 Pro", modelYear: 2026, price: 195800, priceStatus: "NAO_CONFIRMADO", priceSource: "geely-ex5-preco", // Gazeta SP (set/2026) diz R$ 195.800; Webmotors ainda mostra R$ 205.800
            source: "geely-ex5", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 60.22, autonomia_inmetro: 413, potencia_cv: 218, torque_nm: 320, zero_100: 6.9, vel_max: 180,
                tracao: "Dianteira", recarga_dc_kw: 100, recarga_ac_kw: 11, dc_30_80_min: 20,
                comprimento_mm: 4615, entre_eixos_mm: 2750, porta_malas_l: 461,
                airbags: 6, adas: "ACC, assistente de faixa, frenagem automática de emergência, ponto cego, alerta e frenagem de tráfego cruzado traseiro, câmera 540°",
                tela_central_pol: 15.4,
                garantia_anos: [6, "NAO_CONFIRMADO"],
                garantia_bateria: ["8 anos ou 150 mil km (a ficha não deixa claro)", "NAO_CONFIRMADO"]
            }
        }]
    },
    {
        slug: "byd-yuan-plus", brand: "byd", name: "Yuan Plus AWD", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "BEV", color: "#7aa6c9", competitors: [],
        tagline: "SUV elétrico com dois motores e tração integral",
        versions: [{
            name: "Yuan Plus AWD", modelYear: 2027, price: 269990, priceStatus: "OFICIAL", priceSource: "byd-yuan-preco",
            source: "byd-yuan", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 74.88, autonomia_inmetro: 378, potencia_cv: 449, torque_nm: 560, zero_100: 3.9, vel_max: 200,
                tracao: "Integral (AWD)", recarga_dc_kw: 205, recarga_ac_kw: 11,
                comprimento_mm: 4455, entre_eixos_mm: 2720, porta_malas_l: 490,
                adas: "ACC, assistente de faixa, frenagem automática de emergência, ponto cego, alertas e frenagem de tráfego cruzado dianteiro e traseiro, leitura de placas",
                tela_central_pol: 15.6,
                garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km)"
            }
        }]
    },
    {
        slug: "byd-song-plus", brand: "byd", name: "Song Plus DM-i", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#7aa6c9", competitors: [],
        tagline: "SUV híbrido plug-in: motor a combustão também move as rodas",
        versions: [{
            name: "Song Plus 1.5T DM-i", modelYear: 2027, price: 249990, priceStatus: "OFICIAL", priceSource: "byd-songplus-preco",
            source: "byd-songplus", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 26.6, autonomia_inmetro: 99, autonomia_total_nedc: 1150, potencia_cv: 240, torque_nm: 300, zero_100: 8.1, vel_max: 180,
                motor_combustao: "1.5 turbo a gasolina, também move as rodas (híbrido plug-in). Tanque de 57 L", tracao: "Dianteira",
                recarga_dc_kw: 18, recarga_ac_kw: 6.6, comprimento_mm: 4780, entre_eixos_mm: 2770, porta_malas_l: 552,
                adas: "ACC, assistente de faixa, frenagem automática de emergência, ponto cego, alertas de colisão e de tráfego cruzado traseiro, leitura de placas",
                tela_central_pol: 15.6,
                garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km)"
            }
        }]
    },
    {
        slug: "byd-song-pro", brand: "byd", name: "Song Pro DM-i Flex", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#7aa6c9", competitors: [],
        tagline: "SUV híbrido plug-in flex, produzido no Brasil",
        versions: [{
            name: "Song Pro GS Flex", modelYear: 2027, price: 199990, priceStatus: "OFICIAL", priceSource: "byd-songpro-preco",
            source: "byd-songpro", specStatus: "OFICIAL",
            specs: {
                bateria_kwh: 18.3, autonomia_inmetro: 72, autonomia_total_nedc: 1105, potencia_cv: 219, torque_nm: 300, zero_100: 8.8, vel_max: 180,
                motor_combustao: "1.5 flex (etanol ou gasolina), também move as rodas (híbrido plug-in). Tanque de 52 L", tracao: "Dianteira",
                recarga_ac_kw: 6.6, comprimento_mm: 4740, entre_eixos_mm: 2710, porta_malas_l: 530,
                adas: "ACC, assistente de faixa, frenagem automática de emergência, alerta de colisão frontal, leitura de placas; ponto cego e tráfego cruzado traseiro (conferir na GS)",
                tela_central_pol: 12.8, teto: "Panorâmico com abertura elétrica (GS)",
                garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km, uso não comercial)"
            }
        }]
    },
    {
        slug: "byd-dolphin", brand: "byd", name: "Dolphin", bodyType: "HATCH", segment: "Hatch compacto",
        powertrain: "BEV", color: "#7aa6c9", competitors: [],
        tagline: "Hatch compacto 100% elétrico, nas versões GS, Special Edition e Plus",
        description: "O hatch elétrico mais conhecido da BYD no Brasil, com 2,70 m de entre-eixos (espaço interno de carro maior). Três versões: GS (entrada, 95 cv, 291 km pelo Inmetro), Special Edition (visual novo, 177 cv e pacote completo de assistências) e Plus (bateria maior, 204 cv, 330 km e teto panorâmico). Ponto fraco do GS e do SE: porta-malas de 250 L. O GS não tem frenagem automática nem alerta de faixa.",
        versions: [
            {
                name: "Dolphin GS", modelYear: 2026, price: 149990, priceStatus: "OFICIAL", priceSource: "byd-dolphin-gs-preco",
                source: "byd-dolphin-gs", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 44.9, autonomia_inmetro: 291, potencia_cv: 95, torque_nm: 180, zero_100: 10.9, vel_max: 150,
                    tracao: "Dianteira", recarga_dc_kw: 60, recarga_ac_kw: 6.6, dc_30_80_min: [30, "OFICIAL", "byd-dolphin-site"],
                    comprimento_mm: 4130, entre_eixos_mm: 2700, porta_malas_l: 250,
                    airbags: 6, adas: "Só o básico: piloto automático simples (sem ACC), controle de estabilidade e tração, monitoramento da pressão dos pneus. Sem frenagem automática, alerta de faixa ou ponto cego",
                    tela_central_pol: 12.8, ota: "Sim", conectividade: "V2L (alimenta aparelhos externos)",
                    garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km; uso comercial: 6 anos ou 100 mil km)"
                }
            },
            {
                name: "Dolphin Special Edition", modelYear: 2027, price: 159990, priceStatus: "OFICIAL", priceSource: "byd-dolphin-se-preco",
                source: "byd-dolphin-se", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 45.12, autonomia_inmetro: 272, potencia_cv: 177, torque_nm: 290, zero_100: 8, vel_max: 160,
                    tracao: "Dianteira", recarga_dc_kw: 80, recarga_ac_kw: 6.6,
                    comprimento_mm: 4280, entre_eixos_mm: 2700, porta_malas_l: 250,
                    airbags: 6, adas: "Pacote ADAS 2: ACC, alerta de colisão frontal, frenagem automática de emergência, assistente e alerta de mudança de faixa, ponto cego, alerta e frenagem de tráfego cruzado traseiro, alerta de abertura de porta, farol alto automático e câmera 360°",
                    tela_central_pol: 12.8, ota: "Sim", conectividade: "Apple CarPlay e Android Auto, Google Assistente, carregador de celular por indução de 50 W",
                    garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km; uso comercial: 6 anos ou 100 mil km)"
                }
            },
            {
                name: "Dolphin Plus", modelYear: 2026, price: 184800, priceStatus: "NAO_CONFIRMADO", priceSource: "byd-dolphin-plus-preco", // preço de tabela de abr/2026; FIPE 0 km de out/2026: R$ 182.902
                source: "byd-dolphin-plus", specStatus: "OFICIAL",
                specs: {
                    bateria_kwh: 60.48, autonomia_inmetro: 330, potencia_cv: 204, torque_nm: 310, zero_100: 7, vel_max: 160,
                    tracao: "Dianteira", recarga_dc_kw: 80, recarga_ac_kw: 11,
                    comprimento_mm: 4290, entre_eixos_mm: 2700, porta_malas_l: 345,
                    airbags: 7, adas: "Pacote ADAS 2: ACC, alertas de colisão frontal e traseira, frenagem automática de emergência, assistente e alerta de mudança de faixa, ponto cego, alertas e frenagem de tráfego cruzado dianteiro e traseiro, leitura de placas, alerta de abertura de porta e câmera 360°",
                    tela_central_pol: 12.8, ota: "Sim", teto: "Panorâmico com cortina elétrica",
                    conectividade: "Apple CarPlay e Android Auto, pacote de dados 4G, V2L",
                    garantia_anos: 6, garantia_bateria: "8 anos ou 200 mil km (veículo: 6 anos ou 200 mil km; uso comercial: 6 anos ou 100 mil km)"
                }
            }
        ]
    }
];

const salesArguments = [
    { model: null, type: "DIFERENCIAL", title: "Tração sempre elétrica, até no Ultra-Híbrido", tags: ["reev", "ultra-híbrido", "condução"], status: "OFICIAL", source: "st-lancamento",
      body: "Toda a linha Leapmotor no Brasil anda 100% do tempo com motor elétrico. No Ultra-Híbrido (REEV) o motor 1.5 a gasolina só gera energia para a bateria e nunca move as rodas. Por isso o carro tem o silêncio e a resposta de um elétrico, mesmo com o gerador ligado." },
    { model: null, type: "DIFERENCIAL", title: "Garantia de 6 anos e 8 anos para a parte elétrica", tags: ["garantia", "bateria", "pós-venda"], status: "OFICIAL", source: "st-garantia",
      body: "A linha 2027 tem garantia de 6 anos ou 150 mil km (o que vier primeiro). Bateria de tração, motor elétrico e inversor têm 8 anos. Vale também para carros 2026/2027 já entregues." },
    { model: null, type: "DIFERENCIAL", title: "Atualizações pela internet (OTA)", tags: ["tecnologia", "software"], status: "OFICIAL", source: "c10-itens",
      body: "O carro recebe melhorias de software pela internet, como um celular. Novas funções e correções chegam sem precisar ir à concessionária." },
    { model: null, type: "DIFERENCIAL", title: "Pós-venda com a estrutura da Stellantis", tags: ["pós-venda", "confiança", "peças"], status: "OFICIAL", source: "st-lancamento",
      body: "A Leapmotor é parceira da Stellantis (Fiat, Jeep, Peugeot, Citroën, Ram) e usa a estrutura de pós-venda do grupo, com revisões a preço fixo. Mostre ao cliente a oficina da loja e o plano de revisões; confirme prazos de peças da sua região antes de prometer." },
    { model: null, type: "ARGUMENTO", title: "Segurança 5 estrelas Euro NCAP", tags: ["segurança", "família", "airbags"], status: "OFICIAL", source: "ncap-c10",
      body: "O C10 tirou 5 estrelas no Euro NCAP em 2024 (89% em proteção de adultos e 85% de crianças) e o B10 também tem 5 estrelas Euro NCAP. Os dois vêm com 7 airbags, incluindo um central entre os bancos da frente." },
    { model: "leap-c10", type: "ARGUMENTO", title: "Espaço de carro maior pelo preço de SUV médio", tags: ["espaço", "família"], status: "OFICIAL", source: "st-c10-bev",
      body: "Com 2,825 m de entre-eixos e 4,74 m de comprimento, o C10 oferece espaço traseiro de categoria acima. Na versão Elétrica são 465 L de porta-malas e mais 32 L sob o capô. Sente o cliente no banco de trás: é o argumento que mais convence famílias." },
    { model: "leap-c10", type: "ARGUMENTO", title: "C10 Ultra-Híbrido: elétrico no dia a dia, sem ansiedade na estrada", tags: ["reev", "autonomia", "viagem"], status: "OFICIAL", source: "st-c10-reev",
      body: "São 111 km só no elétrico (Inmetro), suficiente para a semana de muita gente, e até 950 km (WLTP) com o gerador. Na cidade o cliente roda no elétrico; na viagem não depende de eletroposto." },
    { model: "leap-b10", type: "ARGUMENTO", title: "B10 Ultra-Híbrido: o Leapmotor mais em conta", tags: ["preço", "reev", "entrada"], status: "OFICIAL", source: "st-b10-reev-press",
      body: "Por R$ 179.990 o B10 Ultra-Híbrido é a porta de entrada da marca, R$ 3 mil abaixo do B10 Elétrico, com a mesma potência de 218 cv, até 900 km de autonomia (WLTP), 7 airbags e teto panorâmico." },
    { model: "leap-b10", type: "ARGUMENTO", title: "B10 Elétrico: recarga rápida de 16 minutos", tags: ["recarga", "elétrico"], status: "OFICIAL", source: "st-b10-bev",
      body: "Em carregador rápido de 140 kW o B10 Elétrico vai de 30% a 80% em cerca de 16 minutos, o tempo de um café. Em casa, com carregador de 11 kW, faz de 30% a 80% em 3,9 horas." },
    { model: null, type: "OBJECAO", title: "\"É uma marca nova, e o pós-venda?\"", tags: ["pós-venda", "confiança", "revenda"], status: "OFICIAL", source: "st-garantia",
      body: "Reconheça a dúvida, que é legítima. Mostre a garantia de 6 anos (8 anos para bateria, motor elétrico e inversor), a parceria com a Stellantis e o plano de revisões a preço fixo. Ofereça o contato da oficina da concessionária. Não prometa prazos de peças que você não confirmou." },
    { model: null, type: "OBJECAO", title: "\"A bateria vai durar quanto? E se der problema?\"", tags: ["bateria", "garantia"], status: "OFICIAL", source: "st-garantia",
      body: "As baterias da Leapmotor são LFP (fosfato de ferro-lítio), química conhecida pela durabilidade em ciclos de carga, e têm garantia de 8 anos junto com motor elétrico e inversor. Explique que a perda de capacidade é gradual, não um defeito de uma hora para outra." },
    { model: null, type: "OBJECAO", title: "\"Onde eu vou carregar?\"", tags: ["recarga", "infraestrutura"],
      body: "Pergunte onde o cliente mora e se tem garagem. Na maior parte dos casos a recarga é feita em casa, durante a noite. Para viagens, mostre os eletropostos na rota dele. Se ele não tiver onde carregar, apresente o C10 ou o B10 Ultra-Híbrido: dá para abastecer com gasolina." },
    { model: null, type: "OBJECAO", title: "\"Carro elétrico desvaloriza muito\"", tags: ["revenda", "desvalorização"],
      body: "Evite prometer valor de revenda. Mostre o custo total de uso (energia, revisões e impostos) na calculadora: a economia mensal compensa parte da depreciação. Se houver programa de recompra ou supervalorização do usado vigente, apresente." },
    { model: null, type: "FAQ", title: "Qual a diferença entre o Ultra-Híbrido e um híbrido plug-in?", tags: ["reev", "phev", "concorrência"], status: "OFICIAL", source: "st-lancamento",
      body: "No Ultra-Híbrido (REEV) da Leapmotor o motor a gasolina só gera energia e as rodas são sempre movidas pelo motor elétrico. Em um híbrido plug-in como o BYD Song Plus ou o Song Pro, o motor a combustão também move as rodas. Na prática, o REEV dirige sempre como um elétrico." },
    { model: null, type: "FAQ", title: "Pode lavar e andar na chuva?", tags: ["uso", "segurança"],
      body: "Sim. O sistema elétrico é selado e projetado para chuva, lavagem e trechos alagados rasos dentro do limite indicado no manual." },
    { model: null, type: "FAQ", title: "Quanto custa carregar em casa?", tags: ["recarga", "economia"],
      body: "Multiplique o tamanho da bateria (kWh) pela tarifa de energia (R$/kWh). A calculadora do Cypher faz a conta por mês com base na quilometragem do cliente." },
    { model: null, type: "FAQ", title: "O T03 ainda vai chegar?", tags: ["t03", "linha", "lançamentos"], status: "OFICIAL", source: "t03-brasil",
      body: "Não. A Stellantis desistiu de vender o T03 no Brasil: ele aparece no Cypher só como referência, com a ficha europeia. A linha atual é B10 e C10, cada um nas versões Elétrico e Ultra-Híbrido. O hatch B03 foi confirmado para 2027 e o B05 só foi exibido no Festival Interlagos, sem lançamento confirmado." }
];

const market = [
    { brand: "leapmotor", model: null, kind: "CAMPANHA", title: "Black Friday Leapmotor: wallbox, seguro ou IPVA grátis",
      detail: "Na compra de um B10 ou C10 0 km o cliente escolhe um brinde: wallbox, seguro ou IPVA 2026 com emplacamento. C10 Ultra-Híbrido com 60% de entrada e saldo em 36x a 0%; C10 Elétrico e B10 Ultra-Híbrido com 60% de entrada e 24x a 0,99% ao mês. Os preços não mudaram.",
      date: "2026-11-12", status: "OFICIAL", source: "leap-bf" },
    { brand: "leapmotor", model: "leap-b10", kind: "LANCAMENTO", title: "B10 Ultra-Híbrido chega às lojas por R$ 179.990",
      detail: "Versão única REEV, a mais barata da marca. 218 cv, bateria de 18,8 kWh e até 900 km (WLTP).", date: "2026-10-15", status: "OFICIAL", source: "st-b10-reev-press" },
    { brand: "leapmotor", model: null, kind: "VERSAO", title: "Garantia da linha 2027 sobe para 6 anos",
      detail: "6 anos ou 150 mil km para B10 e C10 2026/2027 em diante, inclusive carros já entregues. Bateria, motor elétrico e inversor seguem com 8 anos.", date: "2026-09-22", status: "OFICIAL", source: "st-garantia" },
    { brand: "byd", model: "byd-song-pro", kind: "LANCAMENTO", title: "BYD Song Pro vira flex e passa a ser feito no Brasil",
      detail: "GL por R$ 176.990 e GS por R$ 199.990. 219 cv na GS, 72 km no elétrico (Inmetro). Concorre direto com o B10 Ultra-Híbrido.", date: "2026-08-04", status: "OFICIAL", source: "byd-songpro-preco" },
    { brand: "geely", model: null, kind: "LANCAMENTO", title: "Geely EX5 EM-i, híbrido plug-in, chega ao Brasil",
      detail: "Versões Pro, Max e Ultra, de R$ 199,9 mil a R$ 244,9 mil, com até 112 km no elétrico (Inmetro). Mais um rival dos Ultra-Híbridos.", date: "2026-04-16", status: "OFICIAL", source: "geely-emi" },
    { brand: "byd", model: "byd-song-plus", kind: "VERSAO", title: "BYD Song Plus 2027 ganha bateria maior e motor turbo",
      detail: "Bateria de 26,6 kWh e 99 km no elétrico (Inmetro), mantendo R$ 249.990.", date: "2026-03-04", status: "OFICIAL", source: "byd-songplus-preco" }
];

const documents = [
    { model: "leap-c10", title: "Ficha técnica oficial C10 Elétrico", kind: "FICHA", source: "st-c10-bev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/522",
      content: "C10 Elétrico (BEV): motor traseiro de 218 cv e 320 Nm, bateria LFP de 69,9 kWh, 338 km de autonomia (Inmetro). Recarga AC 11 kW (30-80% em 3,9 h) e DC 84 kW (30-80% em 30 min). 0 a 100 km/h em 8,3 s, máxima de 170 km/h. 4.739 mm de comprimento, 2.825 mm de entre-eixos, porta-malas de 465 L + 32 L dianteiro. Rodas aro 20." },
    { model: "leap-c10", title: "Ficha técnica oficial C10 Ultra-Híbrido", kind: "FICHA", source: "st-c10-reev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/521",
      content: "C10 Ultra-Híbrido (REEV): motor elétrico traseiro de 215 cv e 320 Nm; motor 1.5 a gasolina só como gerador, tanque de 50 L. Bateria LFP de 28,4 kWh: 111 km no elétrico (Inmetro) e 950 km no total (WLTP). Recarga AC 6,6 kW (30-80% em 3 h) e DC 65 kW (30-80% em 18 min). 0 a 100 km/h em 8,2 s. Porta-malas de 435 L." },
    { model: "leap-b10", title: "Ficha técnica oficial B10 Elétrico", kind: "FICHA", source: "st-b10-bev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/520",
      content: "B10 Elétrico (BEV): motor traseiro de 218 cv e 240 Nm, bateria LFP de 56,2 kWh, 288 km de autonomia (Inmetro). Recarga AC 11 kW (30-80% em 3,9 h) e DC 140 kW (30-80% em 16 min). 0 a 100 km/h em 7,6 s. 4.515 mm de comprimento, 2.735 mm de entre-eixos, porta-malas de 405 L + 21,5 L dianteiro. Rodas aro 18." },
    { model: "leap-b10", title: "Ficha técnica oficial B10 Ultra-Híbrido", kind: "FICHA", source: "st-b10-reev",
      url: "https://www.media.stellantis.com/br-pt/download-model-document/572",
      content: "B10 Ultra-Híbrido (REEV): motor elétrico de 218 cv e 240 Nm; motor 1.5 a gasolina só como gerador, tanque de 50 L. Bateria LFP de 18,8 kWh: 68 km no elétrico (Inmetro) e 900 km no total (WLTP). Consumo Inmetro de 13,5 km/l na cidade e 12,3 km/l na estrada. Recarga AC 6,6 kW (0-100% em 3,5 h) e DC 46 kW (30-80% em 18 min). 0 a 100 km/h em 7,8 s. Porta-malas de 350 L (1.419 L com bancos rebatidos)." },
    { model: null, title: "Treinamento: vender carro elétrico para quem nunca teve um", kind: "TREINAMENTO", url: null, source: "treinamento",
      content: "Comece pelo uso diário do cliente. Calcule quilometragem mensal. Mostre custo por km. Faça test-drive com regeneração forte para mostrar a condução com um pedal." }
];

module.exports = { sources, brands, models, salesArguments, market, documents };
