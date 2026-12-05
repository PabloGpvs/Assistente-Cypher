// Contas de acesso: criar, editar, perfil, ativar/desativar, redefinir senha e excluir.
// Regras de segurança:
//  - ninguém altera o próprio perfil, status ou exclui a si mesmo pelo painel;
//  - sempre sobra pelo menos um ADMIN ativo;
//  - redefinir senha ou desativar derruba as sessões abertas da conta;
//  - conta que já entrou no sistema não é excluída (desative) para preservar o histórico;
//  - GERENTE e VENDEDOR trabalham numa loja (store); ADMIN e DIRETOR acessam todas (store vazio).

const bcrypt = require("bcryptjs");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { ROLES, todasAsLojas } = require("../shared/permissions");
const { problemaSenha, gerarSenha } = require("../shared/password");
const { lerLoja, lojaAtual, PADRAO } = require("../shared/lojas");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publico(u) {
    return {
        id: u.id, name: u.name, email: u.email, role: u.role, store: todasAsLojas(u.role) ? null : (u.store || PADRAO), active: u.active !== false,
        mustChangePassword: Boolean(u.mustChangePassword),
        lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null,
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : null
    };
}

function lerNome(v) {
    const nome = String(v || "").trim().replace(/\s+/g, " ");
    if (nome.length < 2) throw new HttpError(400, "Informe o nome completo.");
    if (nome.length > 80) throw new HttpError(400, "O nome pode ter no máximo 80 caracteres.");
    return nome;
}

function lerEmail(v) {
    const email = String(v || "").trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 120) throw new HttpError(400, "Informe um e-mail válido.");
    return email;
}

function lerPerfil(v) {
    if (!ROLES.includes(v)) throw new HttpError(400, "Perfil inválido.");
    return v;
}

// Loja da conta: ADMIN e DIRETOR não têm (acessam todas); os outros usam a informada ou a loja aberta
function lojaDaConta(role, pedida, atual) {
    if (todasAsLojas(role)) return null;
    if (pedida !== undefined && pedida !== null && pedida !== "") return lerLoja(String(pedida));
    return atual || lojaAtual() || PADRAO;
}

async function buscar(id) {
    const user = await repo.findUserById(id);
    if (!user) throw new HttpError(404, "Usuário não encontrado.");
    return user;
}

async function garantirOutroAdmin(user, mensagem) {
    if (user.role === "ADMIN" && user.active !== false && (await repo.countActiveAdmins()) <= 1) {
        throw new HttpError(400, mensagem);
    }
}

async function listar() {
    return (await repo.listUsers()).map(publico);
}

// Sem senha no corpo: gera uma provisória e devolve uma única vez (senhaProvisoria)
async function criar(body, atual) {
    const name = lerNome(body?.name);
    const email = lerEmail(body?.email);
    const role = lerPerfil(body?.role || "VENDEDOR");
    const informada = String(body?.password || "");
    const password = informada || gerarSenha();
    const erroSenha = problemaSenha(password);
    if (erroSenha) throw new HttpError(400, erroSenha);
    const mustChangePassword = body?.mustChangePassword === undefined ? !informada : Boolean(body.mustChangePassword);

    if (await repo.findUserByEmail(email)) throw new HttpError(409, "Já existe uma conta com este e-mail.");

    const store = lojaDaConta(role, body?.store);
    const user = await repo.createUser({ name, email, role, store, mustChangePassword, passwordHash: await bcrypt.hash(password, 10) });
    const out = publico(user);
    await repo.audit(atual?.id ?? null, "users", user.id, "CRIAR", null, out);
    return informada ? out : { ...out, senhaProvisoria: password };
}

async function editar(id, body, atual) {
    const user = await buscar(id);
    const data = {};
    if (body?.name !== undefined) data.name = lerNome(body.name);
    if (body?.email !== undefined) {
        data.email = lerEmail(body.email);
        const outro = await repo.findUserByEmail(data.email);
        if (outro && outro.id !== id) throw new HttpError(409, "Já existe uma conta com este e-mail.");
    }
    if (body?.role !== undefined) {
        data.role = lerPerfil(body.role);
        if (data.role !== user.role) {
            if (id === atual.id) throw new HttpError(400, "Você não pode alterar o próprio perfil.");
            if (data.role !== "ADMIN") await garantirOutroAdmin(user, "É preciso manter pelo menos um ADMIN ativo.");
        }
    }
    // Loja: muda quando pedida ou quando o perfil passa a acessar todas as lojas (ADMIN/DIRETOR) ou deixa de
    const perfil = data.role || user.role;
    if (body?.store !== undefined || data.role) {
        const nova = lojaDaConta(perfil, body?.store, todasAsLojas(user.role) ? null : user.store);
        if (nova !== (user.store || null)) data.store = nova;
    }
    const antes = publico(user);
    const depois = publico(await repo.updateUser(id, data));
    await repo.audit(atual.id, "users", id, "ALTERAR", antes, depois);
    return depois;
}

async function alterarPerfil(id, role, atual) {
    return editar(id, { role }, atual);
}

async function alterarStatus(id, active, atual) {
    if (typeof active !== "boolean") throw new HttpError(400, "Informe active: true ou false.");
    const user = await buscar(id);
    if (id === atual.id) throw new HttpError(400, "Você não pode desativar a própria conta.");
    if (!active) await garantirOutroAdmin(user, "Este é o único ADMIN ativo. Promova outra conta antes de desativar.");

    const antes = publico(user);
    const depois = publico(await repo.updateUser(id, { active }, { bumpToken: !active }));
    await repo.audit(atual.id, "users", id, "ALTERAR", antes, depois);
    return depois;
}

// Sem senha no corpo: gera uma provisória. Por padrão exige troca no próximo acesso.
async function redefinirSenha(id, body, atual) {
    const user = await buscar(id);
    const informada = String(body?.password || "");
    const password = informada || gerarSenha();
    const erroSenha = problemaSenha(password);
    if (erroSenha) throw new HttpError(400, erroSenha);
    const mustChangePassword = body?.mustChangePassword === undefined ? true : Boolean(body.mustChangePassword);

    await repo.updateUser(id, { passwordHash: await bcrypt.hash(password, 10), mustChangePassword }, { bumpToken: true });
    await repo.audit(atual.id, "users", id, "ALTERAR", null, { senha: "redefinida", mustChangePassword, email: user.email });
    return { ok: true, mustChangePassword, ...(informada ? {} : { senhaProvisoria: password }) };
}

async function excluir(id, atual) {
    const user = await buscar(id);
    if (id === atual.id) throw new HttpError(400, "Você não pode excluir a própria conta.");
    if (user.lastLoginAt) throw new HttpError(400, "Esta conta já foi usada. Desative em vez de excluir, para manter o histórico.");
    await garantirOutroAdmin(user, "É preciso manter pelo menos um ADMIN ativo.");
    const antes = publico(user);
    await repo.deleteUser(id);
    await repo.audit(atual.id, "users", id, "EXCLUIR", antes, null);
}

module.exports = { publico, lerNome, listar, criar, editar, alterarPerfil, alterarStatus, redefinirSenha, excluir };
