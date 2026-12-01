// Fotos dos modelos: arquivos em public/uploads/modelos/<slug>/.
// A primeira foto em ordem de nome é a capa (o envio usa a data no nome do arquivo).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");

const PASTA = process.env.PHOTOS_DIR || path.join(__dirname, "../../../public/uploads/modelos");
const TIPOS = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const MAX_BYTES = 5 * 1024 * 1024;
const SLUG = /^[a-z0-9-]+$/;
const ARQUIVO = /^[a-z0-9-]+\.(jpg|png|webp)$/;

function pastaDo(slug) {
    if (!SLUG.test(slug || "")) throw new HttpError(400, "Modelo inválido.");
    return path.join(PASTA, slug);
}

function listar(slug) {
    const dir = pastaDo(slug);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter(f => ARQUIVO.test(f)).sort()
        .map(f => ({ file: f, url: `/uploads/modelos/${slug}/${f}` }));
}

// Mapa slug -> url da capa (para catálogo e comparador)
function capas() {
    const out = {};
    if (!fs.existsSync(PASTA)) return out;
    for (const slug of fs.readdirSync(PASTA)) {
        if (!SLUG.test(slug)) continue;
        const fotos = listar(slug);
        if (fotos.length) out[slug] = fotos[0].url;
    }
    return out;
}

async function enviar(body, user) {
    const slug = String(body?.modelSlug || "");
    const cat = await repo.catalog();
    if (!cat.models.some(m => m.slug === slug)) throw new HttpError(404, "Modelo não encontrado.");

    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(body?.data || ""));
    if (!m) throw new HttpError(400, "Envie uma imagem JPG, PNG ou WEBP.");
    const bytes = Buffer.from(m[2], "base64");
    if (!bytes.length || bytes.length > MAX_BYTES) throw new HttpError(400, "A foto precisa ter até 5 MB.");

    const dir = pastaDo(slug);
    fs.mkdirSync(dir, { recursive: true });
    const nome = `${Date.now()}-${crypto.randomBytes(3).toString("hex")}${TIPOS[m[1]]}`;
    fs.writeFileSync(path.join(dir, nome), bytes);
    await repo.audit(user.id, "fotos", null, "CRIAR", null, { modelo: slug, arquivo: nome });
    return { file: nome, url: `/uploads/modelos/${slug}/${nome}` };
}

// Torna a foto a capa: renomeia com prefixo "0-" (vem antes na ordem); a capa anterior volta ao normal
async function definirCapa(slug, file, user) {
    const dir = pastaDo(slug);
    if (!ARQUIVO.test(file) || !fs.existsSync(path.join(dir, file))) throw new HttpError(404, "Foto não encontrada.");
    for (const f of fs.readdirSync(dir)) {
        if (f.startsWith("0-") && f !== file) fs.renameSync(path.join(dir, f), path.join(dir, f.slice(2)));
    }
    if (!file.startsWith("0-")) fs.renameSync(path.join(dir, file), path.join(dir, `0-${file}`));
    await repo.audit(user.id, "fotos", null, "ALTERAR", null, { modelo: slug, capa: file });
    return listar(slug);
}

async function excluir(slug, file, user) {
    const dir = pastaDo(slug);
    if (!ARQUIVO.test(file) || !fs.existsSync(path.join(dir, file))) throw new HttpError(404, "Foto não encontrada.");
    fs.unlinkSync(path.join(dir, file));
    await repo.audit(user.id, "fotos", null, "EXCLUIR", { modelo: slug, arquivo: file }, null);
}

module.exports = { listar, capas, enviar, definirCapa, excluir };
