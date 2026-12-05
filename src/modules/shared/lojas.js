// Lojas do grupo. Cada loja tem a própria equipe, clientes, agenda, simulações, treinamento
// e argumentos de venda; o catálogo (fichas, fotos, concorrentes) é um só, e "nossa marca"
// muda conforme a loja (marcas com Brand.store igual ao id da loja).
//
// GERENTE e VENDEDOR pertencem a uma loja (User.store). ADMIN e DIRETOR acessam todas e escolhem a
// loja pela aba do sistema, que manda o cabeçalho X-Loja em cada requisição.
//
// A loja da requisição fica num contexto (AsyncLocalStorage) aberto pelo login
// (auth.middleware), então os repositórios filtram sozinhos, sem passar a loja de mão em mão.

const { AsyncLocalStorage } = require("async_hooks");

const LOJAS = [
    { id: "leapmotor", nome: "Leapmotor", marcas: "Leapmotor", tema: "leap" },
    { id: "omoda-jaecoo", nome: "Omoda | Jaecoo", marcas: "Omoda & Jaecoo", tema: "oj" }
];
const PADRAO = LOJAS[0].id;

const contexto = new AsyncLocalStorage();

const lojaValida = id => LOJAS.some(l => l.id === id);
const dadosDaLoja = id => LOJAS.find(l => l.id === id) || null;

// Loja da requisição atual (null fora de uma requisição com login, ex.: página pública da simulação)
function lojaAtual() {
    return contexto.getStore()?.loja ?? null;
}

// Roda fn dentro do contexto da loja
function comLoja(loja, fn) {
    return contexto.run({ loja }, fn);
}

// Loja em que o usuário trabalha nesta requisição
function lojaDoUsuario(user, pedida) {
    if (user.role === "ADMIN" || user.role === "DIRETOR") return lojaValida(pedida) ? pedida : PADRAO;
    return lojaValida(user.store) ? user.store : PADRAO;
}

function lerLoja(v, { obrigatoria = true } = {}) {
    if (!v && !obrigatoria) return null;
    if (!lojaValida(v)) {
        const HttpError = require("./http-error");
        throw new HttpError(400, `Loja inválida. Use: ${LOJAS.map(l => l.id).join(", ")}.`);
    }
    return v;
}

module.exports = { LOJAS, PADRAO, lojaValida, dadosDaLoja, lojaAtual, comLoja, lojaDoUsuario, lerLoja };
