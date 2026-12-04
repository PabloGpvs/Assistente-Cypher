// Dicionário da ficha técnica. Cada Spec do banco usa uma destas chaves.
// better: "maior" | "menor" | null  -> usado pelo comparador para apontar vantagem.
// Para outros tipos de veículo (moto, caminhão) basta acrescentar chaves aqui.

const GROUPS = [
    "Bateria e autonomia",
    "Consumo de combustível",
    "Motor e desempenho",
    "Recarga",
    "Dimensões",
    "Segurança",
    "Tecnologia e conforto",
    "Garantia"
];

const SPEC_KEYS = {
    bateria_kwh:        { label: "Bateria", unit: "kWh", group: "Bateria e autonomia", better: "maior" },
    autonomia_wltp:     { label: "Autonomia elétrica (WLTP)", unit: "km", group: "Bateria e autonomia", better: "maior" },
    autonomia_inmetro:  { label: "Autonomia elétrica (Inmetro/PBEV)", unit: "km", group: "Bateria e autonomia", better: "maior" },
    autonomia_total:    { label: "Autonomia combinada", unit: "km", group: "Bateria e autonomia", better: "maior" },
    autonomia_total_wltp: { label: "Autonomia total, com o gerador (WLTP)", unit: "km", group: "Bateria e autonomia", better: "maior" },
    autonomia_total_nedc: { label: "Autonomia total, com o motor a combustão (NEDC)", unit: "km", group: "Bateria e autonomia", better: "maior" },
    consumo_kwh_100:    { label: "Consumo", unit: "kWh/100 km", group: "Bateria e autonomia", better: "menor" },

    consumo_cidade_kml: { label: "Consumo na cidade, gasolina (Inmetro)", unit: "km/l", group: "Consumo de combustível", better: "maior" },
    consumo_estrada_kml:{ label: "Consumo na estrada, gasolina (Inmetro)", unit: "km/l", group: "Consumo de combustível", better: "maior" },

    potencia_cv:        { label: "Potência", unit: "cv", group: "Motor e desempenho", better: "maior" },
    torque_nm:          { label: "Torque", unit: "Nm", group: "Motor e desempenho", better: "maior" },
    zero_100:           { label: "0 a 100 km/h", unit: "s", group: "Motor e desempenho", better: "menor" },
    vel_max:            { label: "Velocidade máxima", unit: "km/h", group: "Motor e desempenho", better: "maior" },
    tracao:             { label: "Tração", unit: "", group: "Motor e desempenho", better: null },
    motor_combustao:    { label: "Motor a combustão", unit: "", group: "Motor e desempenho", better: null },

    recarga_dc_kw:      { label: "Recarga rápida (DC)", unit: "kW", group: "Recarga", better: "maior" },
    recarga_ac_kw:      { label: "Recarga em casa (AC)", unit: "kW", group: "Recarga", better: "maior" },
    dc_30_80_min:       { label: "DC de 30% a 80%", unit: "min", group: "Recarga", better: "menor" },

    comprimento_mm:     { label: "Comprimento", unit: "mm", group: "Dimensões", better: null },
    entre_eixos_mm:     { label: "Entre-eixos", unit: "mm", group: "Dimensões", better: "maior" },
    porta_malas_l:      { label: "Porta-malas", unit: "L", group: "Dimensões", better: "maior" },

    airbags:            { label: "Airbags", unit: "", group: "Segurança", better: "maior" },
    adas:               { label: "Assistências à condução (ADAS)", unit: "", group: "Segurança", better: null },
    ncap:               { label: "Teste de colisão", unit: "", group: "Segurança", better: null },

    tela_central_pol:   { label: "Tela central", unit: "pol", group: "Tecnologia e conforto", better: "maior" },
    ota:                { label: "Atualização remota (OTA)", unit: "", group: "Tecnologia e conforto", better: null },
    teto:               { label: "Teto", unit: "", group: "Tecnologia e conforto", better: null },
    conectividade:      { label: "Conectividade", unit: "", group: "Tecnologia e conforto", better: null },

    garantia_anos:      { label: "Garantia do veículo", unit: "anos", group: "Garantia", better: "maior" },
    garantia_bateria:   { label: "Garantia da bateria", unit: "", group: "Garantia", better: null }
};

function describe(key) {
    return SPEC_KEYS[key] || { label: key, unit: "", group: "Outros", better: null };
}

module.exports = { GROUPS, SPEC_KEYS, describe };
