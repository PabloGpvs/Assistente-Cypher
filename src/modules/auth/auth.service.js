const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { problemaSenha } = require("../shared/password");

const { banco } = require("../../database/config");

const JWT_SECRET = process.env.JWT_SECRET || "cypher-dev-secret-troque-no-env";
if (!process.env.JWT_SECRET && banco()?.remoto) {
    // Na internet, o segredo de desenvolvimento (que está no código público) deixaria qualquer um
    // fabricar um login. Sem JWT_SECRET o servidor não sobe.
    throw new Error("JWT_SECRET não definido. Configure a variável JWT_SECRET no Render (Environment).");
}
if (!process.env.JWT_SECRET && banco()) {
    console.warn("[aviso] JWT_SECRET não definido no .env: usando o segredo de desenvolvimento.");
}

// Hash fixo para comparar mesmo quando o e-mail não existe (tempo de resposta igual)
const HASH_FALSO = bcrypt.hashSync("nao-existe-123", 10);

function publicUser(user) {
    return {
        id: user.id, name: user.name, email: user.email, role: user.role, store: user.store || null,
        mustChangePassword: Boolean(user.mustChangePassword),
        lastLoginAt: user.lastLoginAt ? new Date(user.lastLoginAt).toISOString() : null,
        createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null
    };
}

function emitirToken(user) {
    return jwt.sign({ id: user.id, email: user.email, tv: user.tokenVersion || 0 }, JWT_SECRET, { expiresIn: "12h" });
}

async function login(email, password) {
    const user = await repo.findUserByEmail(String(email || "").trim().toLowerCase());
    const confere = await bcrypt.compare(String(password || ""), user?.passwordHash || HASH_FALSO);

    if (!user || !confere) throw new HttpError(401, "E-mail ou senha incorretos.");
    if (user.active === false) throw new HttpError(403, "Conta desativada. Fale com o administrador da concessionária.");

    const anterior = user.lastLoginAt;
    const atualizado = await repo.updateUser(user.id, { lastLoginAt: new Date().toISOString() });
    return { token: emitirToken(atualizado), user: { ...publicUser(atualizado), previousLoginAt: anterior ? new Date(anterior).toISOString() : null } };
}

async function me(userId) {
    const user = await repo.findUserById(userId);
    if (!user) throw new HttpError(404, "Usuário não encontrado.");
    return publicUser(user);
}

// O próprio usuário altera o nome (e-mail e perfil só o ADMIN muda)
async function atualizarMe(userId, body) {
    const { lerNome } = require("../users/users.service");
    const name = lerNome(body?.name);
    const user = await repo.updateUser(userId, { name });
    return publicUser(user);
}

// Troca da própria senha: confere a atual, derruba as outras sessões e devolve um token novo
async function trocarSenha(userId, atual, nova) {
    const user = await repo.findUserById(userId);
    if (!user) throw new HttpError(404, "Usuário não encontrado.");
    if (!(await bcrypt.compare(String(atual || ""), user.passwordHash))) throw new HttpError(400, "A senha atual está incorreta.");
    const erro = problemaSenha(nova);
    if (erro) throw new HttpError(400, erro);
    if (await bcrypt.compare(String(nova), user.passwordHash)) throw new HttpError(400, "A nova senha precisa ser diferente da atual.");

    const atualizado = await repo.updateUser(userId, { passwordHash: await bcrypt.hash(String(nova), 10), mustChangePassword: false }, { bumpToken: true });
    await repo.audit(userId, "users", userId, "ALTERAR", null, { senha: "trocada pelo próprio usuário" });
    return { token: emitirToken(atualizado), user: publicUser(atualizado) };
}

// Primeiro acesso: enquanto não existe nenhuma conta, a tela de login pede para criar
// o administrador. Depois disso, só o ADMIN cria contas (painel > Contas).
async function precisaConfigurar() {
    return (await repo.countUsers()) === 0;
}

let configurando = null;
async function configurarAdmin(body) {
    if (configurando) await configurando.catch(() => {});
    configurando = (async () => {
        if (!(await precisaConfigurar())) throw new HttpError(403, "O sistema já tem um administrador. Peça a ele para criar o seu acesso.");
        const { criar } = require("../users/users.service");
        const senha = String(body?.password || "");
        if (!senha) throw new HttpError(400, "Crie uma senha.");
        const novo = await criar({ name: body?.name, email: body?.email, password: senha, role: "ADMIN", mustChangePassword: false }, null);
        return login(novo.email, senha);
    })();
    return configurando;
}

module.exports = { JWT_SECRET, login, precisaConfigurar, configurarAdmin, me, atualizarMe, trocarSenha, publicUser };
