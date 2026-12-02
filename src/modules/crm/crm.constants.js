// Listas fixas do módulo de vendas (as telas recebem por /api/crm/meta)

const ETAPAS = [
    { id: "NOVO", rotulo: "Novo" },
    { id: "CONTATO", rotulo: "Em contato" },
    { id: "TEST_DRIVE", rotulo: "Test drive" },
    { id: "PROPOSTA", rotulo: "Proposta" },
    { id: "NEGOCIACAO", rotulo: "Negociação" },
    { id: "GANHO", rotulo: "Vendido" },
    { id: "PERDIDO", rotulo: "Perdido" }
];
const ABERTAS = ["NOVO", "CONTATO", "TEST_DRIVE", "PROPOSTA", "NEGOCIACAO"];
const ordemEtapa = id => ETAPAS.findIndex(e => e.id === id);

const ORIGENS = [
    { id: "LOJA", rotulo: "Visitou a loja" },
    { id: "WHATSAPP", rotulo: "WhatsApp" },
    { id: "INSTAGRAM", rotulo: "Instagram / redes" },
    { id: "SITE", rotulo: "Site" },
    { id: "TELEFONE", rotulo: "Telefone" },
    { id: "INDICACAO", rotulo: "Indicação" },
    { id: "EVENTO", rotulo: "Evento / feirão" },
    { id: "OUTRO", rotulo: "Outro" }
];

const MOTIVOS_PERDA = [
    { id: "PRECO", rotulo: "Preço / condição" },
    { id: "CONCORRENTE", rotulo: "Comprou de concorrente" },
    { id: "CREDITO", rotulo: "Crédito não aprovado" },
    { id: "AUTONOMIA", rotulo: "Autonomia / recarga" },
    { id: "AVALIACAO_USADO", rotulo: "Avaliação do usado" },
    { id: "PRAZO_ENTREGA", rotulo: "Prazo de entrega" },
    { id: "DESISTIU", rotulo: "Desistiu da compra" },
    { id: "SEM_RETORNO", rotulo: "Parou de responder" },
    { id: "OUTRO", rotulo: "Outro" }
];

const TIPOS_TAREFA = [
    { id: "LIGAR", rotulo: "Ligar" },
    { id: "WHATSAPP", rotulo: "Mensagem" },
    { id: "TEST_DRIVE", rotulo: "Test drive" },
    { id: "VISITA", rotulo: "Visita na loja" },
    { id: "OUTRO", rotulo: "Outro" }
];

const STATUS_PROPOSTA = ["ENVIADA", "INTERESSE", "ACEITA", "RECUSADA", "CANCELADA"];

const ids = lista => lista.map(x => x.id);
const rotulo = (lista, id) => lista.find(x => x.id === id)?.rotulo || id;

module.exports = { ETAPAS, ABERTAS, ORIGENS, MOTIVOS_PERDA, TIPOS_TAREFA, STATUS_PROPOSTA, ordemEtapa, ids, rotulo };
