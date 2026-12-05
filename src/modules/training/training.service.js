// Prova do Guia de vendas.
//
// - Mini-teste por etapa: 5 perguntas sorteadas entre as 8 do tema; passa com 4 acertos.
// - Prova final: 2 perguntas de cada um dos 14 temas (28); passa com 70%.
//   Libera quando todos os mini-testes foram aprovados (gerente e admin podem fazer antes).
//
// A correção é feita no servidor: a tela recebe as perguntas sem a resposta certa.
// A prova em andamento fica na memória do servidor (some se ele reiniciar: é só começar de novo).
// Cada resposta vale na primeira vez: não dá para trocar depois de ver a correção.

const crypto = require("crypto");
const db = require("../../database/crm-repository");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { PERGUNTAS } = require("./perguntas");
const produto = require("./produto");

// Ordem dos temas = ordem das etapas do guia (public/js/guia-dados.js)
// "produto" é gerado da ficha técnica do catálogo (produto.js); os outros vêm de perguntas.js
const TEMAS = ["preparo", "contato", "recepcao", "descoberta", "apresentacao", "testdrive", "usado", "proposta", "objecoes", "fechamento", "entrega", "posvenda", "objecoes-comuns", "produto"];
const REGRAS = {
    ETAPA: { porTema: 5, minimoAcertos: 4 },
    FINAL: { porTema: 2, minimoNota: 70 }
};
const VALIDADE_MS = 3 * 3600000;

const sessoes = new Map();
const gestor = user => ["ADMIN", "DIRETOR", "GERENTE"].includes(user.role);

function embaralhar(lista) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function limparVencidas() {
    const agora = Date.now();
    for (const [id, s] of sessoes) if (agora - s.criada > VALIDADE_MS) sessoes.delete(id);
}

async function bancoDo(tema) {
    return tema === "produto" ? produto.gerar() : PERGUNTAS.filter(p => p.tema === tema);
}

async function sorteio(tema, quantos) {
    return embaralhar(await bancoDo(tema)).slice(0, quantos);
}

// Pergunta pronta para a tela: alternativas embaralhadas, sem dizer qual é a certa.
// Certo/Errado ficam sempre nessa ordem.
function montar(p) {
    const vf = p.erradas.length === 1 && [p.certa, p.erradas[0]].every(x => x === "Certo" || x === "Errado");
    const opcoes = vf ? ["Certo", "Errado"] : embaralhar([p.certa, ...p.erradas]);
    return { pid: p.id, tema: p.tema, texto: p.texto, opcoes, certa: opcoes.indexOf(p.certa), explicacao: p.explicacao };
}

async function progresso(user) {
    const tentativas = await db.listar("quiz", { userId: user.id });
    const temas = TEMAS.map(id => {
        const minhas = tentativas.filter(t => t.kind === "ETAPA" && t.topic === id);
        const aprovada = minhas.filter(t => t.passed).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
        return {
            id, tentativas: minhas.length, aprovado: Boolean(aprovada), aprovadoEm: aprovada?.createdAt || null,
            melhor: minhas.length ? Math.max(...minhas.map(t => t.score)) : null
        };
    });
    const finais = tentativas.filter(t => t.kind === "FINAL");
    const aprovadaFinal = finais.filter(t => t.passed).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    const aprovados = temas.filter(t => t.aprovado).length;
    return {
        temas,
        aprovados, totalTemas: TEMAS.length,
        final: {
            tentativas: finais.length, aprovado: Boolean(aprovadaFinal), aprovadoEm: aprovadaFinal?.createdAt || null,
            melhor: finais.length ? Math.max(...finais.map(t => t.score)) : null,
            liberada: aprovados === TEMAS.length || gestor(user),
            perguntas: TEMAS.length * REGRAS.FINAL.porTema, minimo: REGRAS.FINAL.minimoNota
        },
        regras: { etapa: { perguntas: REGRAS.ETAPA.porTema, minimoAcertos: REGRAS.ETAPA.minimoAcertos } }
    };
}

async function iniciar(user, body = {}) {
    limparVencidas();
    let tipo, tema = null, itens;
    if (body.final) {
        const p = await progresso(user);
        if (!p.final.liberada) throw new HttpError(403, `A prova final libera quando você passar nos ${TEMAS.length} mini-testes. Faltam ${TEMAS.length - p.aprovados}.`);
        tipo = "FINAL";
        itens = (await Promise.all(TEMAS.map(t => sorteio(t, REGRAS.FINAL.porTema)))).flat().map(montar);
    } else {
        tema = String(body.tema || "");
        if (!TEMAS.includes(tema)) throw new HttpError(400, "Tema da prova inválido.");
        tipo = "ETAPA";
        itens = (await sorteio(tema, REGRAS.ETAPA.porTema)).map(montar);
        if (!itens.length) throw new HttpError(400, "Ainda não há perguntas para este tema.");
    }

    // Uma prova por vez: começar outra descarta a anterior
    for (const [id, s] of sessoes) if (s.userId === user.id) sessoes.delete(id);
    const id = crypto.randomBytes(12).toString("base64url");
    sessoes.set(id, { id, userId: user.id, tipo, tema, itens, respostas: itens.map(() => null), criada: Date.now() });

    return {
        sessao: id, tipo, tema, total: itens.length,
        minimo: tipo === "FINAL" ? { nota: REGRAS.FINAL.minimoNota } : { acertos: REGRAS.ETAPA.minimoAcertos },
        perguntas: itens.map((it, n) => ({ n, tema: it.tema, texto: it.texto, opcoes: it.opcoes }))
    };
}

function sessaoDe(user, id) {
    limparVencidas();
    const s = sessoes.get(String(id || ""));
    if (!s || s.userId !== user.id) throw new HttpError(410, "Esta prova expirou. Comece de novo.");
    return s;
}

async function responder(user, body = {}) {
    const s = sessaoDe(user, body.sessao);
    const n = Number(body.n);
    const opcao = Number(body.opcao);
    const item = s.itens[n];
    if (!item) throw new HttpError(400, "Pergunta inválida.");
    if (!Number.isInteger(opcao) || opcao < 0 || opcao >= item.opcoes.length) throw new HttpError(400, "Escolha uma das alternativas.");
    if (s.respostas[n] === null) s.respostas[n] = opcao; // vale a primeira resposta

    // Mini-teste: correção na hora (aprender errando). Prova final: só no fim.
    if (s.tipo === "FINAL") return { ok: true };
    return { correta: s.respostas[n] === item.certa, certa: item.certa, explicacao: item.explicacao };
}

async function finalizar(user, body = {}) {
    const s = sessaoDe(user, body.sessao);
    const acertos = s.itens.filter((it, n) => s.respostas[n] === it.certa).length;
    const total = s.itens.length;
    const nota = Math.round((acertos / total) * 1000) / 10;
    const aprovado = s.tipo === "FINAL" ? nota >= REGRAS.FINAL.minimoNota : acertos >= REGRAS.ETAPA.minimoAcertos;
    const erradas = s.itens.filter((it, n) => s.respostas[n] !== it.certa).map(it => it.pid);

    const antes = await progresso(user);
    await db.criar("quiz", { userId: user.id, kind: s.tipo, topic: s.tema, total, correct: acertos, score: nota, passed: aprovado, wrongIds: erradas });
    sessoes.delete(s.id);

    return {
        tipo: s.tipo, tema: s.tema, acertos, total, nota, aprovado,
        minimo: s.tipo === "FINAL" ? { nota: REGRAS.FINAL.minimoNota } : { acertos: REGRAS.ETAPA.minimoAcertos },
        // Primeira vez que passa na prova final: ganha o selo
        novoSelo: s.tipo === "FINAL" && aprovado && !antes.final.aprovado,
        revisao: s.itens.map((it, n) => ({
            n, tema: it.tema, texto: it.texto, opcoes: it.opcoes, sua: s.respostas[n], certa: it.certa,
            acertou: s.respostas[n] === it.certa, explicacao: it.explicacao
        }))
    };
}

// Visão do gerente
// Só ADMIN e GERENTE (a rota exige o perfil). Resultados de todos os vendedores.

async function equipe() {
    const [usuarios, tentativas, doCatalogo] = await Promise.all([repo.listUsersDaLoja(), db.listar("quiz"), produto.gerar()]);
    const PORID = new Map([...PERGUNTAS, ...doCatalogo].map(p => [p.id, p]));
    const total = TEMAS.length;

    // Por vendedor: ativos, mais os inativos que já fizeram alguma prova
    const comProva = new Set(tentativas.map(t => t.userId));
    const pessoas = usuarios.filter(u => u.active !== false || comProva.has(u.id)).map(u => {
        const minhas = tentativas.filter(t => t.userId === u.id);
        const aprovados = new Set(minhas.filter(t => t.kind === "ETAPA" && t.passed).map(t => t.topic)).size;
        const finais = minhas.filter(t => t.kind === "FINAL");
        const finalOk = finais.filter(t => t.passed).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
        const ultima = minhas.map(t => t.createdAt).sort().pop() || null;
        return {
            id: u.id, nome: u.name, perfil: u.role, ativo: u.active !== false,
            aprovados, totalTemas: total, tentativas: minhas.length, ultimaEm: ultima,
            final: {
                aprovado: Boolean(finalOk), aprovadoEm: finalOk?.createdAt || null, tentativas: finais.length,
                melhor: finais.length ? Math.max(...finais.map(t => t.score)) : null
            },
            situacao: finalOk ? "CERTIFICADO" : aprovados === total ? "PRONTO_FINAL" : minhas.length ? "EM_ANDAMENTO" : "NAO_COMECOU"
        };
    }).sort((a, b) => Number(b.final.aprovado) - Number(a.final.aprovado) || b.aprovados - a.aprovados || a.nome.localeCompare(b.nome));

    // Perguntas que a equipe mais erra (quantas vezes cada uma foi errada)
    const erros = new Map();
    tentativas.forEach(t => (Array.isArray(t.wrongIds) ? t.wrongIds : []).forEach(id => erros.set(id, (erros.get(id) || 0) + 1)));
    const maisErradas = [...erros.entries()]
        .filter(([id]) => PORID.has(id))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([id, vezes]) => {
            const p = PORID.get(id);
            return { id, tema: p.tema, texto: p.texto, certa: p.certa, explicacao: p.explicacao, vezes };
        });

    // Temas mais difíceis: % de reprovação nos mini-testes
    const temas = TEMAS.map(id => {
        const lista = tentativas.filter(t => t.kind === "ETAPA" && t.topic === id);
        const reprovadas = lista.filter(t => !t.passed).length;
        return {
            id, tentativas: lista.length, reprovadas,
            reprovacao: lista.length ? Math.round((reprovadas / lista.length) * 1000) / 10 : null,
            aprovados: new Set(lista.filter(t => t.passed).map(t => t.userId)).size
        };
    });

    return {
        resumo: {
            pessoas: pessoas.length,
            certificados: pessoas.filter(p => p.situacao === "CERTIFICADO").length,
            emAndamento: pessoas.filter(p => p.situacao === "EM_ANDAMENTO" || p.situacao === "PRONTO_FINAL").length,
            naoComecaram: pessoas.filter(p => p.situacao === "NAO_COMECOU").length,
            tentativas: tentativas.length
        },
        pessoas, maisErradas, temas
    };
}

// Detalhe de um vendedor: situação em cada tema e as últimas tentativas
async function vendedor(id) {
    const u = await repo.findUserById(Number(id));
    if (!u) throw new HttpError(404, "Usuário não encontrado.");
    const p = await progresso({ id: u.id, role: u.role });
    const tentativas = (await db.listar("quiz", { userId: u.id }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 30)
        .map(t => ({ id: t.id, tipo: t.kind, tema: t.topic, acertos: t.correct, total: t.total, nota: t.score, aprovado: t.passed, em: t.createdAt }));
    return { id: u.id, nome: u.name, perfil: u.role, ativo: u.active !== false, ...p, historico: tentativas };
}

module.exports = { TEMAS, REGRAS, progresso, iniciar, responder, finalizar, equipe, vendedor, _sessoes: sessoes };
