// Explicador rápido: termos que o cliente ouve e nem sempre entende.
// Cada termo tem a explicação para o vendedor e a frase pronta para falar com o cliente.
// O Guia de vendas mostra a lista (GET /api/glossario) e o Assistente responde "o que é X?" com ela.

const TERMOS = [
    { id: "bev", termo: "BEV (100% elétrico)", categoria: "Motorização", aliases: ["bev", "100% eletrico", "eletrico puro", "carro eletrico"],
      explicacao: "Battery Electric Vehicle: só tem motor elétrico e bateria. Não tem motor a combustão nem tanque; toda a energia vem da tomada ou do carregador.",
      cliente: "É 100% elétrico: não usa gasolina nenhuma. Você carrega na tomada, de preferência em casa, e roda só com a bateria." },
    { id: "reev", termo: "REEV (Ultra-Híbrido)", categoria: "Motorização", aliases: ["reev", "ultra hibrido", "ultra-hibrido", "extensor de autonomia", "range extender", "gerador a gasolina"],
      explicacao: "Range Extended Electric Vehicle. Quem move as rodas é sempre o motor elétrico; o motor a gasolina funciona só como gerador para carregar a bateria quando ela acaba. Na Leapmotor é chamado de Ultra-Híbrido.",
      cliente: "Ele anda sempre no elétrico, então é silencioso e forte como um elétrico. Quando a bateria acaba, um motorzinho a gasolina vira gerador e recarrega ela: você nunca fica na mão." },
    { id: "phev", termo: "PHEV (híbrido plug-in)", categoria: "Motorização", aliases: ["phev", "plug-in", "plug in", "hibrido plug", "hibrido de tomada"],
      explicacao: "Plug-in Hybrid Electric Vehicle: tem motor a combustão e motor elétrico, e os dois podem mover as rodas. A bateria é maior que a de um híbrido comum e carrega na tomada, permitindo rodar dezenas de quilômetros só no elétrico.",
      cliente: "Dá pra carregar na tomada e fazer o dia a dia só no elétrico. Na estrada, o motor a gasolina entra junto e você viaja sem se preocupar com recarga." },
    { id: "hev", termo: "HEV (híbrido pleno)", categoria: "Motorização", aliases: ["hev", "hibrido pleno", "full hybrid", "hibrido comum", "hibrido sem tomada", "auto recarregavel"],
      explicacao: "Hybrid Electric Vehicle: motor a combustão e elétrico com uma bateria pequena que se recarrega sozinha, nas frenagens e com o próprio motor. Não tem tomada.",
      cliente: "Você abastece como um carro normal e nunca precisa carregar. O motor elétrico ajuda o tempo todo, e o consumo cai bastante, principalmente na cidade." },
    { id: "shs-h", termo: "SHS-H", categoria: "Motorização", aliases: ["shs-h", "shs h", "super hybrid system h"],
      explicacao: "Super Hybrid System da Omoda & Jaecoo na versão híbrida plena (HEV): bateria pequena, sem tomada, que se recarrega sozinha.",
      cliente: "É o híbrido que não precisa de tomada: você só abastece, e ele economiza sozinho usando o motor elétrico." },
    { id: "shs-p", termo: "SHS-P", categoria: "Motorização", aliases: ["shs-p", "shs p", "super hybrid system p"],
      explicacao: "Super Hybrid System da Omoda & Jaecoo na versão plug-in (PHEV): bateria maior que carrega na tomada e permite rodar só no elétrico no dia a dia.",
      cliente: "É o híbrido de tomada: no dia a dia você roda no elétrico, e na viagem o motor a gasolina garante a autonomia longa." },
    { id: "kwh", termo: "kWh (tamanho da bateria)", categoria: "Bateria e recarga", aliases: ["kwh", "quilowatt hora", "kilowatt hora", "capacidade da bateria", "tamanho da bateria"],
      explicacao: "Quilowatt-hora mede quanta energia a bateria guarda, como os litros de um tanque. Quanto mais kWh, mais autonomia (dependendo do consumo do carro).",
      cliente: "O kWh é como o tamanho do tanque: quanto maior, mais longe você vai com uma carga." },
    { id: "kw", termo: "kW (potência de recarga)", categoria: "Bateria e recarga", aliases: ["kw", "quilowatt", "kilowatt", "potencia de recarga"],
      explicacao: "Quilowatt mede potência. Na recarga, indica a velocidade com que a energia entra na bateria: um carregador de 7 kW é lento, um de 100 kW ou mais é rápido. Também aparece na potência do motor (1 kW ≈ 1,36 cv).",
      cliente: "Na recarga, o kW é a velocidade da mangueira: quanto maior o número, mais rápido enche." },
    { id: "ac-dc", termo: "Recarga AC × DC", categoria: "Bateria e recarga", aliases: ["recarga ac", "recarga dc", "ac e dc", "ac x dc", "corrente alternada", "corrente continua", "carregador rapido", "recarga rapida", "recarga lenta"],
      explicacao: "AC (corrente alternada) é a recarga de casa, no wallbox ou em postos lentos: mais barata e boa para a noite toda. DC (corrente contínua) é a recarga rápida dos eletropostos de estrada, que carrega em minutos.",
      cliente: "Em casa você carrega devagar enquanto dorme, gastando pouco. Na estrada tem o carregador rápido, que em uns 20 a 30 minutos te deixa pronto pra seguir." },
    { id: "wallbox", termo: "Wallbox", categoria: "Bateria e recarga", aliases: ["wallbox", "carregador de parede", "carregador residencial"],
      explicacao: "Carregador de parede instalado na garagem. Carrega bem mais rápido que a tomada comum, com mais segurança. Precisa de instalação por eletricista e, às vezes, de reforço no quadro de energia.",
      cliente: "É o carregador que fica na parede da sua garagem: você chega, conecta, e de manhã o carro está cheio." },
    { id: "30-80", termo: "Tempo de 30% a 80%", categoria: "Bateria e recarga", aliases: ["30 a 80", "30% a 80%", "30 80", "dez a oitenta", "10 a 80"],
      explicacao: "É a medida padrão de recarga rápida: o carregamento é mais rápido nessa faixa e fica mais lento perto de 100% para proteger a bateria. Por isso as fichas informam o tempo de 30% a 80% (ou de 10% a 80%).",
      cliente: "A recarga rápida é mais rápida no meio da bateria. Na viagem você para, toma um café, e sai com 80%, que é o que precisa." },
    { id: "inmetro", termo: "Autonomia Inmetro", categoria: "Autonomia", aliases: ["inmetro", "pbev", "autonomia inmetro", "etiqueta do inmetro"],
      explicacao: "Medição feita no Brasil (PBEV/Inmetro), mais rigorosa que os ciclos de outros países. Costuma ser a que mais se aproxima do uso real misto aqui.",
      cliente: "Esse é o número do Inmetro, o mais pé no chão: é medido aqui no Brasil e chega perto do que você faz no dia a dia." },
    { id: "wltp", termo: "WLTP", categoria: "Autonomia", aliases: ["wltp"],
      explicacao: "Ciclo de medição europeu. Dá números de autonomia maiores que os do Inmetro, por isso não dá para comparar um carro medido no WLTP com outro medido no Inmetro.",
      cliente: "Esse número é da medição europeia, que é mais otimista. Pra comparar certinho, olha sempre o do Inmetro." },
    { id: "nedc", termo: "NEDC", categoria: "Autonomia", aliases: ["nedc"],
      explicacao: "Ciclo de medição antigo, ainda usado em algumas fichas. É o mais otimista de todos; fica bem acima do uso real.",
      cliente: "Esse é um padrão antigo e bem otimista. O número que vale mesmo pro dia a dia é o do Inmetro." },
    { id: "cltc", termo: "CLTC", categoria: "Autonomia", aliases: ["cltc"],
      explicacao: "Ciclo de medição chinês, usado em lançamentos na China. Também é otimista; não compare com o número do Inmetro.",
      cliente: "Esse é o número da medição chinesa, mais otimista. O que vale aqui é o do Inmetro." },
    { id: "regeneracao", termo: "Frenagem regenerativa", categoria: "Direção", aliases: ["regeneracao", "regenerativa", "frenagem regenerativa", "freio regenerativo", "regen"],
      explicacao: "Quando o motorista tira o pé ou freia, o motor elétrico vira gerador e devolve energia para a bateria. Aumenta a autonomia na cidade e gasta menos as pastilhas de freio.",
      cliente: "Cada vez que você tira o pé ou freia, o carro recupera energia pra bateria. No trânsito da cidade isso faz muita diferença." },
    { id: "one-pedal", termo: "One pedal (um pedal)", categoria: "Direção", aliases: ["one pedal", "um pedal", "pedal unico"],
      explicacao: "Modo em que a regeneração é tão forte que o carro desacelera quase até parar só tirando o pé do acelerador. Dá para dirigir na cidade quase sem usar o freio.",
      cliente: "Com esse modo você dirige praticamente só com o acelerador: tirou o pé, o carro vai parando sozinho e ainda recarrega." },
    { id: "v2l", termo: "V2L", categoria: "Tecnologia", aliases: ["v2l", "vehicle to load", "carro vira tomada", "fornece energia"],
      explicacao: "Vehicle-to-Load: o carro fornece energia da bateria para aparelhos externos, como uma tomada portátil (camping, ferramentas, eletrodomésticos).",
      cliente: "O carro vira uma tomada: dá pra ligar uma geladeirinha no camping, uma furadeira, até uma cafeteira." },
    { id: "adas", termo: "ADAS", categoria: "Tecnologia", aliases: ["adas", "assistencias de conducao", "assistentes de conducao", "piloto automatico adaptativo", "acc"],
      explicacao: "Sistemas de assistência ao motorista: piloto automático adaptativo, manutenção de faixa, frenagem automática de emergência, alerta de ponto cego, entre outros. Não deixam o carro autônomo; ajudam e aumentam a segurança.",
      cliente: "São os assistentes de direção: o carro mantém distância do da frente, ajuda a ficar na faixa e freia sozinho se precisar. Na estrada cansa muito menos." },
    { id: "ota", termo: "Atualização OTA", categoria: "Tecnologia", aliases: ["ota", "over the air", "atualizacao remota", "atualizacao pela internet"],
      explicacao: "Over-the-air: o carro recebe atualizações de software pela internet, como um celular, sem ir à concessionária.",
      cliente: "O carro se atualiza sozinho pela internet, igual celular: ganha melhorias sem você precisar levar na loja." },
    { id: "lfp", termo: "Bateria LFP", categoria: "Bateria e recarga", aliases: ["lfp", "litio ferro fosfato", "fosfato de ferro"],
      explicacao: "Bateria de lítio-ferro-fosfato: muito durável (suporta mais ciclos de recarga), mais segura contra superaquecimento e sem cobalto. Pode ser carregada até 100% no dia a dia com menos desgaste.",
      cliente: "É um tipo de bateria muito durável e segura, feita pra aguentar muitos anos de recarga." },
    { id: "soh", termo: "Saúde da bateria (SOH)", categoria: "Bateria e recarga", aliases: ["soh", "saude da bateria", "estado de saude", "degradacao", "bateria vai estragar", "vida util da bateria"],
      explicacao: "State of Health: quanto da capacidade original a bateria ainda tem. Baterias perdem capacidade devagar ao longo dos anos; a garantia da bateria cobre perdas acima do limite do contrato.",
      cliente: "A bateria perde capacidade bem devagar, ao longo de muitos anos. E ela tem garantia própria, mais longa que a do carro, justamente pra você ficar tranquilo." }
];

const norm = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();

// Termo citado na pergunta (o mais específico: alias mais longo)
function acharTermo(pergunta) {
    const q = ` ${norm(pergunta)} `;
    let melhor = null, tamanho = 0;
    for (const t of TERMOS) {
        for (const a of t.aliases) {
            const al = norm(a);
            if (al && q.includes(` ${al} `) && al.length > tamanho) { melhor = t; tamanho = al.length; }
        }
    }
    return melhor;
}

// "o que é REEV?", "o que significa WLTP", "explica o V2L", "REEV é o quê?"
const PEDE_EXPLICACAO = /\bo que (e|eh|seria|significa|quer dizer)\b|\bque (e|eh) (isso|esse|essa)\b|\bsignifica\b|\bexplica|\bdefini|\b(e|eh) o que\b|\bpra que serve\b|\bpara que serve\b/;

function responderExplicacao(pergunta) {
    const q = norm(pergunta);
    if (!PEDE_EXPLICACAO.test(q) || /diferenca/.test(q)) return null;
    const t = acharTermo(pergunta);
    if (!t) return null;
    return {
        mode: "auto",
        answer: `**${t.termo}**\n${t.explicacao}\n\nComo falar com o cliente: "${t.cliente}"`,
        sources: [], termo: t.id
    };
}

module.exports = { TERMOS, acharTermo, responderExplicacao };
