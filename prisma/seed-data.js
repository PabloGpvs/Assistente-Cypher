// Base inicial do Assistente Cypher.
// ATENÇÃO: números e preços desta base são uma PRIMEIRA CARGA para desenvolvimento.
// Estão marcados como ESTIMADO ou NAO_CONFIRMADO e precisam ser conferidos e
// substituídos pelos dados oficiais (tabela de preços, ficha técnica e catálogo
// da fabricante) no painel administrativo antes do uso com clientes.
//
// Referências usam slug (texto) para ficar legível; o seed e o modo
// demonstração convertem em ids.
//
// Specs: { chave: valor } ou { chave: [valor, "STATUS"] } para mudar o status
// só daquele item. O status padrão vem da versão (specStatus).

const sources = [
    { key: "base", name: "Base inicial Cypher (conferir com material oficial)", kind: "ESTIMATIVA", url: null },
    { key: "site-leap", name: "Site oficial da fabricante (a cadastrar)", kind: "OFICIAL", url: null },
    { key: "imprensa", name: "Imprensa especializada (a cadastrar)", kind: "IMPRENSA", url: null },
    { key: "treinamento", name: "Treinamento interno da concessionária", kind: "INTERNO", url: null }
];

const brands = [
    { slug: "leapmotor", name: "Leapmotor", country: "China", own: true },
    { slug: "byd", name: "BYD", country: "China", own: false },
    { slug: "renault", name: "Renault", country: "França", own: false },
    { slug: "geely", name: "Geely", country: "China", own: false }
];

const models = [
    // ---------------- Marca comercializada ----------------
    {
        slug: "leap-t03", brand: "leapmotor", name: "T03", bodyType: "HATCH", segment: "Compacto urbano",
        powertrain: "BEV", color: "#7fd1c7",
        tagline: "Elétrico urbano, compacto e conectado",
        description: "Hatch compacto 100% elétrico pensado para a cidade: fácil de estacionar, barato de rodar e com bom pacote de tecnologia para o segmento.",
        competitors: ["byd-dolphin-mini", "renault-kwid-etech"],
        versions: [{
            name: "T03", modelYear: 2026, price: 119990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
            specs: {
                bateria_kwh: 37.3, autonomia_wltp: 265, autonomia_inmetro: [200, "NAO_CONFIRMADO"], consumo_kwh_100: 14.1,
                potencia_cv: 95, torque_nm: 158, zero_100: 12.7, vel_max: 130, tracao: "Dianteira",
                recarga_dc_kw: 48, recarga_ac_kw: 6.6, dc_30_80_min: 36,
                comprimento_mm: 3620, entre_eixos_mm: 2400, porta_malas_l: 210,
                airbags: 6, adas: "Frenagem autônoma, controle de cruzeiro adaptativo, alerta de faixa", ncap: ["A confirmar", "NAO_CONFIRMADO"],
                tela_central_pol: 10.1, ota: "Sim", teto: "Panorâmico fixo", conectividade: "App, Apple CarPlay/Android Auto (conferir versão)",
                garantia_anos: [6, "NAO_CONFIRMADO"], garantia_bateria: ["8 anos (a confirmar)", "NAO_CONFIRMADO"]
            }
        }]
    },
    {
        slug: "leap-b10", brand: "leapmotor", name: "B10", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "BEV", color: "#9fb4ff",
        tagline: "SUV elétrico compacto com plataforma LEAP 3.5",
        description: "SUV compacto elétrico de tração traseira, com bateria integrada ao chassi (CTC), bom espaço interno e central multimídia grande.",
        competitors: ["byd-yuan-plus", "geely-ex5"],
        versions: [{
            name: "B10 Pro Max", modelYear: 2026, price: 172990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
            specs: {
                bateria_kwh: 67.1, autonomia_wltp: 434, autonomia_inmetro: [350, "NAO_CONFIRMADO"], consumo_kwh_100: 16.4,
                potencia_cv: 218, torque_nm: 240, zero_100: 8.0, vel_max: 170, tracao: "Traseira",
                recarga_dc_kw: 168, recarga_ac_kw: 11, dc_30_80_min: 19,
                comprimento_mm: 4515, entre_eixos_mm: 2735, porta_malas_l: 430,
                airbags: 6, adas: "Pacote nível 2: ACC com centralização em faixa, frenagem autônoma, câmeras 360°", ncap: ["A confirmar", "NAO_CONFIRMADO"],
                tela_central_pol: 14.6, ota: "Sim", teto: "Panorâmico", conectividade: "App, chave digital, comandos de voz",
                garantia_anos: [6, "NAO_CONFIRMADO"], garantia_bateria: ["8 anos (a confirmar)", "NAO_CONFIRMADO"]
            }
        }]
    },
    {
        slug: "leap-c10", brand: "leapmotor", name: "C10", bodyType: "SUV", segment: "SUV médio",
        powertrain: "BEV", color: "#c9b8ff",
        tagline: "SUV médio elétrico, espaçoso e tecnológico",
        description: "SUV médio de 4,7 m com grande entre-eixos, acabamento premium e muita tecnologia embarcada. Disponível 100% elétrico ou com extensor de autonomia (REEV).",
        competitors: ["byd-yuan-plus", "geely-ex5", "byd-song-plus"],
        versions: [
            {
                name: "C10 BEV", modelYear: 2026, price: 189990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
                specs: {
                    bateria_kwh: 69.9, autonomia_wltp: 420, autonomia_inmetro: [338, "NAO_CONFIRMADO"], consumo_kwh_100: 18.2,
                    potencia_cv: 218, torque_nm: 320, zero_100: 7.5, vel_max: 170, tracao: "Traseira",
                    recarga_dc_kw: 84, recarga_ac_kw: 11, dc_30_80_min: 30,
                    comprimento_mm: 4739, entre_eixos_mm: 2825, porta_malas_l: 435,
                    airbags: 6, adas: "Pacote nível 2 com ACC, centralização em faixa, frenagem autônoma, câmeras 360°", ncap: ["Euro NCAP (verificar resultado)", "NAO_CONFIRMADO"],
                    tela_central_pol: 14.6, ota: "Sim", teto: "Panorâmico", conectividade: "App, chave digital, comandos de voz",
                    garantia_anos: [6, "NAO_CONFIRMADO"], garantia_bateria: ["8 anos (a confirmar)", "NAO_CONFIRMADO"]
                }
            },
            {
                name: "C10 REEV", modelYear: 2026, price: 199990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
                specs: {
                    bateria_kwh: 28.4, autonomia_wltp: 145, autonomia_total: 950,
                    potencia_cv: 215, torque_nm: 320, zero_100: 8.5, vel_max: 170, tracao: "Traseira",
                    motor_combustao: "1.5 a gasolina, só gera energia (não traciona as rodas)",
                    recarga_dc_kw: 65, recarga_ac_kw: 6.6, dc_30_80_min: 18,
                    comprimento_mm: 4739, entre_eixos_mm: 2825, porta_malas_l: 435,
                    airbags: 6, adas: "Pacote nível 2 com ACC, centralização em faixa, frenagem autônoma, câmeras 360°", ncap: ["Euro NCAP (verificar resultado)", "NAO_CONFIRMADO"],
                    tela_central_pol: 14.6, ota: "Sim", teto: "Panorâmico", conectividade: "App, chave digital, comandos de voz",
                    garantia_anos: [6, "NAO_CONFIRMADO"], garantia_bateria: ["8 anos (a confirmar)", "NAO_CONFIRMADO"]
                }
            }
        ]
    },

    // ---------------- Concorrentes ----------------
    {
        slug: "byd-dolphin-mini", brand: "byd", name: "Dolphin Mini", bodyType: "HATCH", segment: "Compacto urbano",
        powertrain: "BEV", color: "#8ad0ff", competitors: [],
        versions: [{
            name: "Dolphin Mini GS", modelYear: 2026, price: 119990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
            specs: {
                bateria_kwh: 38, autonomia_inmetro: 280, potencia_cv: 75, torque_nm: 135, vel_max: 130, tracao: "Dianteira",
                recarga_dc_kw: 40, recarga_ac_kw: 6.6, comprimento_mm: 3780, entre_eixos_mm: 2500, porta_malas_l: 230,
                airbags: 6, tela_central_pol: 10.1, ota: "Sim", garantia_anos: 6, garantia_bateria: "8 anos"
            }
        }]
    },
    {
        slug: "renault-kwid-etech", brand: "renault", name: "Kwid E-Tech", bodyType: "HATCH", segment: "Compacto urbano",
        powertrain: "BEV", color: "#ffcf7a", competitors: [],
        versions: [{
            name: "Kwid E-Tech", modelYear: 2026, price: 99990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
            specs: {
                bateria_kwh: 26.8, autonomia_inmetro: 180, potencia_cv: 65, torque_nm: 113, vel_max: 130, tracao: "Dianteira",
                recarga_dc_kw: 30, recarga_ac_kw: 7, comprimento_mm: 3730, entre_eixos_mm: 2420, porta_malas_l: 290,
                airbags: 6, tela_central_pol: 7, ota: "Não", garantia_anos: 3, garantia_bateria: "8 anos"
            }
        }]
    },
    {
        slug: "byd-yuan-plus", brand: "byd", name: "Yuan Plus", bodyType: "SUV", segment: "SUV compacto",
        powertrain: "BEV", color: "#8ad0ff", competitors: [],
        versions: [{
            name: "Yuan Plus", modelYear: 2026, price: 229990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
            specs: {
                bateria_kwh: 60.5, autonomia_wltp: 420, autonomia_inmetro: 294, potencia_cv: 204, torque_nm: 310, zero_100: 7.3, vel_max: 160,
                tracao: "Dianteira", recarga_dc_kw: 88, recarga_ac_kw: 7, comprimento_mm: 4455, entre_eixos_mm: 2720, porta_malas_l: 440,
                airbags: 7, tela_central_pol: 12.8, ota: "Sim", teto: "Panorâmico", garantia_anos: 6, garantia_bateria: "8 anos"
            }
        }]
    },
    {
        slug: "geely-ex5", brand: "geely", name: "EX5", bodyType: "SUV", segment: "SUV médio",
        powertrain: "BEV", color: "#b7c4d6", competitors: [],
        versions: [{
            name: "EX5 Max", modelYear: 2026, price: 199990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
            specs: {
                bateria_kwh: 60.2, autonomia_wltp: 413, potencia_cv: 218, torque_nm: 320, zero_100: 7.1, vel_max: 175,
                tracao: "Dianteira", recarga_dc_kw: 100, recarga_ac_kw: 11, comprimento_mm: 4615, entre_eixos_mm: 2750, porta_malas_l: 461,
                airbags: 7, tela_central_pol: 15.4, ota: "Sim", teto: "Panorâmico", garantia_anos: 5, garantia_bateria: "8 anos"
            }
        }]
    },
    {
        slug: "byd-song-plus", brand: "byd", name: "Song Plus DM-i", bodyType: "SUV", segment: "SUV médio",
        powertrain: "PHEV", color: "#8ad0ff", competitors: [],
        versions: [{
            name: "Song Plus DM-i", modelYear: 2026, price: 229990, priceStatus: "ESTIMADO", specStatus: "ESTIMADO",
            specs: {
                bateria_kwh: 26.6, autonomia_wltp: 100, autonomia_total: 1100, potencia_cv: 235, torque_nm: 325, zero_100: 7.9,
                motor_combustao: "1.5 a gasolina, também traciona as rodas", tracao: "Dianteira",
                recarga_dc_kw: 40, recarga_ac_kw: 6.6, comprimento_mm: 4775, entre_eixos_mm: 2765, porta_malas_l: 574,
                airbags: 6, tela_central_pol: 15.6, ota: "Sim", teto: "Panorâmico", garantia_anos: 6, garantia_bateria: "8 anos"
            }
        }]
    }
];

const salesArguments = [
    { model: null, type: "DIFERENCIAL", title: "Bateria integrada ao chassi (CTC)", tags: ["bateria", "segurança", "espaço"],
      body: "Na tecnologia Cell-to-Chassis a bateria faz parte da estrutura do carro. Em linguagem simples: o carro fica mais rígido, mais leve e sobra mais espaço interno para os passageiros." },
    { model: null, type: "DIFERENCIAL", title: "Atualizações pela internet (OTA)", tags: ["tecnologia", "software"],
      body: "O carro recebe melhorias de software pela internet, como um celular. Novas funções e correções chegam sem precisar ir à concessionária." },
    { model: null, type: "DIFERENCIAL", title: "Respaldo de um grande grupo automotivo", tags: ["pós-venda", "confiança"], status: "NAO_CONFIRMADO",
      body: "A operação no Brasil conta com a estrutura de distribuição e pós-venda de um grande grupo parceiro. Confirme com a concessionária a rede de oficinas e o estoque de peças da sua região antes de usar este argumento." },
    { model: "leap-c10", type: "ARGUMENTO", title: "Espaço de carro maior pelo preço de SUV médio", tags: ["espaço", "família"],
      body: "Com cerca de 2,8 m de entre-eixos, o C10 oferece espaço traseiro comparável a SUVs de categoria acima. Mostre ao cliente sentando no banco de trás: é o argumento que mais convence famílias." },
    { model: "leap-c10", type: "ARGUMENTO", title: "REEV: elétrico no dia a dia, sem ansiedade na estrada", tags: ["reev", "autonomia", "viagem"],
      body: "No C10 REEV quem move as rodas é sempre o motor elétrico. O motor a gasolina só funciona como gerador quando a bateria acaba. Na cidade o cliente roda no elétrico; na viagem não depende de eletroposto." },
    { model: "leap-t03", type: "ARGUMENTO", title: "Custo por km muito baixo na cidade", tags: ["economia", "urbano"],
      body: "Use a calculadora de custos para mostrar ao cliente quanto ele gasta por mês com combustível hoje e quanto gastaria carregando o T03 em casa." },
    { model: null, type: "OBJECAO", title: "\"É uma marca nova, e o pós-venda?\"", tags: ["pós-venda", "confiança", "revenda"],
      body: "Reconheça a dúvida, que é legítima. Mostre a rede de atendimento, a garantia do veículo e da bateria e o plano de revisões. Ofereça o contato da oficina da concessionária. Não prometa prazos de peças que você não confirmou." },
    { model: null, type: "OBJECAO", title: "\"A bateria vai durar quanto? E se der problema?\"", tags: ["bateria", "garantia"],
      body: "Baterias LFP têm grande durabilidade em ciclos de carga e a bateria tem garantia própria (confira o prazo vigente na ficha). Explique que a perda de capacidade é gradual, não um defeito de uma hora para outra." },
    { model: null, type: "OBJECAO", title: "\"Onde eu vou carregar?\"", tags: ["recarga", "infraestrutura"],
      body: "Pergunte onde o cliente mora e se tem garagem. Na maioria dos casos 90% da recarga é feita em casa, durante a noite. Para viagens, mostre os eletropostos na rota dele. Se não houver garagem, apresente a versão REEV." },
    { model: null, type: "OBJECAO", title: "\"Carro elétrico desvaloriza muito\"", tags: ["revenda", "desvalorização"],
      body: "Evite prometer valor de revenda. Mostre o custo total de uso (combustível, revisões e impostos) na calculadora: a economia mensal compensa parte da depreciação. Se houver programa de recompra ou garantia transferível, apresente." },
    { model: null, type: "FAQ", title: "Pode lavar e andar na chuva?", tags: ["uso", "segurança"],
      body: "Sim. O sistema elétrico é selado e projetado para chuva, lavagem e trechos alagados rasos dentro do limite indicado no manual." },
    { model: null, type: "FAQ", title: "Quanto custa carregar em casa?", tags: ["recarga", "economia"],
      body: "Multiplique o tamanho da bateria (kWh) pela tarifa de energia (R$/kWh). A calculadora do Cypher faz a conta por mês com base na quilometragem do cliente." }
];

const market = [
    { brand: "leapmotor", model: "leap-b10", kind: "LANCAMENTO", title: "B10 chega à rede brasileira", detail: "Lançamento do SUV compacto elétrico. Conferir data e preço oficiais.", date: "2026-09-15", status: "NAO_CONFIRMADO" },
    { brand: "byd", model: "byd-dolphin-mini", kind: "PRECO", title: "BYD revisa preço do Dolphin Mini", detail: "Movimento de preço reportado pela imprensa. Confirmar na tabela atual.", date: "2026-10-20", status: "NAO_CONFIRMADO" },
    { brand: "geely", model: "geely-ex5", kind: "CAMPANHA", title: "Geely EX5 com taxa reduzida", detail: "Campanha de financiamento informada por concessionárias. Confirmar condições.", date: "2026-11-05", status: "NAO_CONFIRMADO" },
    { brand: "leapmotor", model: "leap-c10", kind: "VERSAO", title: "C10 REEV amplia oferta", detail: "Versão com extensor de autonomia ganha destaque na linha.", date: "2026-11-18", status: "ESTIMADO" }
];

const documents = [
    { model: "leap-c10", title: "Catálogo C10 (cadastrar PDF oficial)", kind: "CATALOGO", url: null,
      content: "C10 SUV médio elétrico. Versões BEV e REEV. Bateria LFP integrada ao chassi. Teto panorâmico, tela de 14,6 polegadas, câmeras 360 graus, piloto adaptativo." },
    { model: "leap-t03", title: "Ficha técnica T03 (cadastrar PDF oficial)", kind: "FICHA", url: null,
      content: "T03 hatch compacto elétrico urbano. Bateria de 37,3 kWh. Recarga DC e AC. Seis airbags." },
    { model: null, title: "Treinamento: vender carro elétrico para quem nunca teve um", kind: "TREINAMENTO", url: null,
      content: "Comece pelo uso diário do cliente. Calcule quilometragem mensal. Mostre custo por km. Faça test-drive com regeneração forte para mostrar a condução com um pedal." }
];

// Usuários de demonstração. Troque as senhas antes de colocar em produção.
const users = [
    { name: "Administrador Cypher", email: "admin@cypher.local", password: "cypher123", role: "ADMIN" },
    { name: "Vendedor Demo", email: "vendedor@cypher.local", password: "cypher123", role: "VENDEDOR" }
];

module.exports = { sources, brands, models, salesArguments, market, documents, users };
