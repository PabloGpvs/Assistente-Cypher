// Painel de vendas do gerente: resultados do período, funil atual,
// desempenho por vendedor, motivos de perda, modelos e origens.

const db = require("../../database/crm-repository");
const C = require("./crm.constants");
const crm = require("./crm.service");

const DIA = 86400000;

async function painel(user, { dias, owner } = {}) {
    const periodo = [7, 30, 90, 365].includes(Number(dias)) ? Number(dias) : 30;
    const desde = Date.now() - periodo * DIA;
    const dono = crm.filtroDono(user, owner);
    const noPeriodo = data => data && new Date(data).getTime() >= desde;
    const doDono = r => dono == null || r.ownerId === dono;

    const [clientes, opps, tarefas, propostas, vendedores, modelos] = await Promise.all([
        db.listar("customers"), db.listar("opportunities"), db.listar("tasks", { doneAt: null }), db.listar("proposals"),
        crm.vendedoresMapa(), crm.modelosMapa()
    ]);
    const agora = Date.now();
    const C_ = clientes.filter(doDono);
    const O = opps.filter(doDono);
    const P = propostas.filter(doDono);
    const T = tarefas.filter(doDono);

    const ganhos = O.filter(o => o.stage === "GANHO" && noPeriodo(o.closedAt));
    const perdidos = O.filter(o => o.stage === "PERDIDO" && noPeriodo(o.closedAt));
    const abertas = O.filter(o => C.ABERTAS.includes(o.stage));
    const propostasPeriodo = P.filter(p => noPeriodo(p.createdAt));
    const soma = lista => lista.reduce((s, o) => s + (Number(o.value) || 0), 0);
    const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
    const media = lista => (lista.length ? Math.round((lista.reduce((s, n) => s + n, 0) / lista.length) * 10) / 10 : null);

    const kpis = {
        novosClientes: C_.filter(c => noPeriodo(c.createdAt)).length,
        negociacoesAbertas: abertas.length,
        valorEmAberto: soma(abertas),
        vendas: ganhos.length,
        valorVendido: soma(ganhos),
        ticketMedio: ganhos.length ? Math.round(soma(ganhos) / ganhos.length) : null,
        perdidas: perdidos.length,
        conversao: pct(ganhos.length, ganhos.length + perdidos.length),
        propostas: propostasPeriodo.length,
        propostasAbertasPeloCliente: pct(propostasPeriodo.filter(p => p.viewCount > 0).length, propostasPeriodo.length),
        diasAteFechar: media(ganhos.map(o => (new Date(o.closedAt) - new Date(o.createdAt)) / DIA)),
        tarefasAtrasadas: T.filter(t => new Date(t.dueAt).getTime() < agora).length
    };

    // Funil atual: quantas negociações abertas em cada etapa e há quanto tempo, em média
    const funil = C.ETAPAS.filter(e => C.ABERTAS.includes(e.id)).map(e => {
        const lista = abertas.filter(o => o.stage === e.id);
        return { id: e.id, rotulo: e.rotulo, quantidade: lista.length, valor: soma(lista), diasMedio: media(lista.map(o => (agora - new Date(o.stageAt)) / DIA)) };
    });

    // Por vendedor (só faz sentido olhando todos)
    const ids = [...new Set([...O, ...C_].map(r => r.ownerId).filter(Boolean))];
    const porVendedor = ids.map(id => {
        const meus = O.filter(o => o.ownerId === id);
        const g = ganhos.filter(o => o.ownerId === id);
        const p = perdidos.filter(o => o.ownerId === id);
        return {
            id, nome: vendedores.get(id)?.name || "Usuário removido", ativo: vendedores.get(id)?.active !== false,
            novos: C_.filter(c => c.ownerId === id && noPeriodo(c.createdAt)).length,
            abertas: meus.filter(o => C.ABERTAS.includes(o.stage)).length,
            propostas: propostasPeriodo.filter(x => x.ownerId === id).length,
            vendas: g.length, valorVendido: soma(g), perdidas: p.length, conversao: pct(g.length, g.length + p.length),
            atrasadas: T.filter(t => t.ownerId === id && new Date(t.dueAt).getTime() < agora).length
        };
    }).sort((a, b) => b.valorVendido - a.valorVendido || b.vendas - a.vendas || b.abertas - a.abertas);

    // Por que perdemos e para quem
    const contar = (lista, chave) => {
        const m = new Map();
        lista.forEach(x => { const k = chave(x); if (k) m.set(k, (m.get(k) || 0) + 1); });
        return [...m.entries()].map(([k, n]) => ({ chave: k, quantidade: n })).sort((a, b) => b.quantidade - a.quantidade);
    };
    const motivosPerda = contar(perdidos, o => o.lostReason).map(x => ({ ...x, rotulo: C.rotulo(C.MOTIVOS_PERDA, x.chave), pct: pct(x.quantidade, perdidos.length) }));
    const normalizar = t => t.trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|\s)\S/g, s => s.toUpperCase());
    const concorrentes = contar(perdidos, o => (o.lostTo ? normalizar(o.lostTo) : null)).slice(0, 8);

    // Modelos: procura (negociações criadas no período) e vendas
    const criadas = O.filter(o => noPeriodo(o.createdAt));
    const porModelo = [...new Set([...criadas, ...ganhos].map(o => o.modelSlug || ""))].map(slug => ({
        slug, nome: crm.nomeModelo(modelos, slug) || "Sem modelo definido",
        procura: criadas.filter(o => (o.modelSlug || "") === slug).length,
        vendas: ganhos.filter(o => (o.modelSlug || "") === slug).length
    })).sort((a, b) => b.procura - a.procura || b.vendas - a.vendas);

    // Origens: de onde vêm os clientes do período e quantos compraram
    const clientesPeriodo = C_.filter(c => noPeriodo(c.createdAt));
    const compraram = new Set(O.filter(o => o.stage === "GANHO").map(o => o.customerId));
    const origens = C.ORIGENS.map(o => {
        const lista = clientesPeriodo.filter(c => c.origin === o.id);
        const vendidos = lista.filter(c => compraram.has(c.id)).length;
        return { id: o.id, rotulo: o.rotulo, clientes: lista.length, vendas: vendidos, conversao: pct(vendidos, lista.length) };
    }).filter(o => o.clientes > 0).sort((a, b) => b.clientes - a.clientes);

    return { periodo, kpis, funil, porVendedor, motivosPerda, concorrentes, porModelo, origens };
}

module.exports = { painel };
