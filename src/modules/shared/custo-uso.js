// Custo de uso: carro elétrico / Ultra-Híbrido contra o carro atual (gasolina ou etanol).
// O mesmo arquivo roda no servidor (proposta) e no navegador (calculadora: /js/custo-uso.js).
//
// Premissas padrão (dez/2026), todas editáveis na tela:
//  - Gasolina R$ 6,47/L e etanol R$ 4,15/L: média nacional ANP, semana de 1 a 7/11/2026.
//  - Energia em casa R$ 0,95/kWh (tarifa residencial final, com impostos, típica de R$ 0,90 a 1,10).
//  - Eletroposto R$ 2,00/kWh: mediana dos pontos públicos com preço declarado (set/2026).
//  - 10% de perdas na recarga (a energia que sai da tomada é maior que a que entra na bateria).

(function (raiz) {
    const PADRAO = {
        kmMes: 1500,
        pctCasa: 90,          // % da energia carregada em casa (o resto em eletroposto)
        tarifaCasa: 0.95,
        tarifaRua: 2.0,
        precoGasolina: 6.47,
        precoEtanol: 4.15,
        combustivel: "GASOLINA", // do carro atual
        kmlAtual: 10,
        perdas: 0.10,
        fonte: "Combustíveis: média nacional ANP (1 a 7/11/2026). Energia: tarifa residencial típica e mediana de eletropostos (2026)."
    };

    const num = (v, padrao) => (v === "" || v == null || !Number.isFinite(Number(v)) ? padrao : Number(v));
    const limitar = (v, min, max) => Math.min(Math.max(v, min), max);

    // d: { kmMes, consumo (kWh/100 km), reev (bool), pctEletrico, kmlGerador, pctCasa, tarifaCasa, tarifaRua,
    //      precoGasolina, precoEtanol, combustivel, kmlAtual }
    function calcular(d = {}) {
        const kmMes = limitar(num(d.kmMes, PADRAO.kmMes), 0, 20000);
        const consumo = limitar(num(d.consumo, 18), 5, 60);
        const reev = Boolean(d.reev);
        const pctEletrico = reev ? limitar(num(d.pctEletrico, 80), 0, 100) : 100;
        const kmlGerador = limitar(num(d.kmlGerador, 14), 3, 40);
        const pctCasa = limitar(num(d.pctCasa, PADRAO.pctCasa), 0, 100);
        const tarifaCasa = limitar(num(d.tarifaCasa, PADRAO.tarifaCasa), 0, 5);
        const tarifaRua = limitar(num(d.tarifaRua, PADRAO.tarifaRua), 0, 10);
        const precoGasolina = limitar(num(d.precoGasolina, PADRAO.precoGasolina), 0, 20);
        const precoEtanol = limitar(num(d.precoEtanol, PADRAO.precoEtanol), 0, 20);
        const combustivel = d.combustivel === "ETANOL" ? "ETANOL" : "GASOLINA";
        const kmlAtual = limitar(num(d.kmlAtual, PADRAO.kmlAtual), 1, 40);

        // Carro novo: parte elétrica (casa + eletroposto, com perdas) + parte no gerador (gasolina)
        const kmEletrico = kmMes * pctEletrico / 100;
        const kmGerador = kmMes - kmEletrico;
        const kwh = kmEletrico * consumo / 100 * (1 + PADRAO.perdas);
        const tarifaMedia = (pctCasa / 100) * tarifaCasa + (1 - pctCasa / 100) * tarifaRua;
        const energia = kwh * tarifaMedia;
        const gasolinaGerador = reev && kmGerador > 0 ? kmGerador / kmlGerador * precoGasolina : 0;
        const novoMes = energia + gasolinaGerador;

        // Carro atual
        const precoAtual = combustivel === "ETANOL" ? precoEtanol : precoGasolina;
        const atualMes = kmMes / kmlAtual * precoAtual;
        const economiaMes = atualMes - novoMes;

        const r2 = v => Math.round(v * 100) / 100;
        return {
            entrada: { kmMes, consumo, reev, pctEletrico, kmlGerador, pctCasa, tarifaCasa, tarifaRua, precoGasolina, precoEtanol, combustivel, kmlAtual },
            kwhMes: Math.round(kwh),
            energiaMes: r2(energia),
            gasolinaGeradorMes: r2(gasolinaGerador),
            novoMes: r2(novoMes),
            atualMes: r2(atualMes),
            economiaMes: r2(economiaMes),
            economiaAno: r2(economiaMes * 12),
            economia5Anos: r2(economiaMes * 60),
            kmNovo: kmMes ? r2(novoMes / kmMes) : 0,
            kmAtual: kmMes ? r2(atualMes / kmMes) : 0,
            reducaoPct: atualMes ? Math.round((economiaMes / atualMes) * 100) : 0
        };
    }

    // Valores sugeridos a partir da ficha da versão (specs: lista { key, value, numeric })
    // - consumo: da ficha; se não houver, estima por bateria ÷ autonomia Inmetro (fica um pouco acima do real, conservador)
    // - Ultra-Híbrido: km/l do gerador estimado por (autonomia total WLTP - autonomia elétrica) ÷ tanque
    function sugestaoDaFicha(specs = [], kmMes = PADRAO.kmMes) {
        const s = k => specs.find(x => x.key === k);
        const n = k => (typeof s(k)?.numeric === "number" ? s(k).numeric : null);
        const autonomia = n("autonomia_inmetro") ?? n("autonomia_wltp");
        let consumo = n("consumo_kwh_100");
        let origemConsumo = "ficha técnica";
        if (consumo == null && n("bateria_kwh") && autonomia) {
            consumo = Math.round(n("bateria_kwh") / autonomia * 1000) / 10;
            origemConsumo = "estimado: bateria ÷ autonomia elétrica";
        }
        const motor = s("motor_combustao")?.value || "";
        const reev = Boolean(motor); // tem motor a combustão (Ultra-Híbrido, plug-in ou híbrido pleno)
        const hibridoPleno = reev && !autonomia; // não carrega na tomada: roda sempre com combustível
        let kmlGerador = null;
        let pctEletrico = 100;
        if (reev) {
            // km/l: o consumo Inmetro da ficha (55% cidade, 45% estrada); sem ele, estimado pela autonomia total
            const cidade = n("consumo_cidade_kml");
            const estrada = n("consumo_estrada_kml");
            const tanque = Number((motor.match(/tanque de (\d+)/i) || [])[1]) || null;
            const total = n("autonomia_total_wltp") ?? n("autonomia_total_nedc") ?? n("autonomia_total");
            if (cidade && estrada) kmlGerador = Math.round((cidade * 0.55 + estrada * 0.45) * 10) / 10;
            else if (cidade || estrada) kmlGerador = cidade || estrada;
            else if (tanque && total && autonomia) kmlGerador = Math.round((total - autonomia) / tanque * 10) / 10;
            // Carregando todo dia: a parte do dia a dia coberta pela bateria (90% da autonomia, arredondado de 5 em 5)
            const kmDia = kmMes / 30;
            pctEletrico = hibridoPleno ? 0 : autonomia && kmDia ? Math.min(100, Math.round((autonomia * 0.9 / kmDia) * 20) * 5) : 80;
        }
        return { consumo, origemConsumo, reev, hibridoPleno, kmlGerador, pctEletrico, autonomia };
    }

    const api = { PADRAO, calcular, sugestaoDaFicha };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else raiz.CustoUso = api;
})(typeof window !== "undefined" ? window : globalThis);
