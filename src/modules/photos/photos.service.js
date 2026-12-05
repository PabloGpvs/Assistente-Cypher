// Fotos dos modelos. A primeira foto em ordem de nome é a capa (o envio usa a data no nome
// do arquivo; a capa ganha "0-" na frente).
//
// - Com banco: as fotos ficam no banco (tabela ModelPhoto), porque o servidor na nuvem apaga
//   os arquivos enviados a cada reinício. Um índice (sem os bytes) fica em memória para o
//   catálogo montar as capas sem consultar o banco. As fotos que já estavam em
//   public/uploads/modelos/ entram no banco sozinhas na primeira vez.
// - Modo demonstração: arquivos em public/uploads/modelos/<slug>/ (ou PHOTOS_DIR).
// Nos dois casos a URL é a mesma: /uploads/modelos/<slug>/<arquivo>.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const repo = require("../../database/repository");
const { usaBanco } = require("../../database/config");
const HttpError = require("../shared/http-error");
const { lojaAtual, dadosDaLoja } = require("../shared/lojas");

const PASTA = process.env.PHOTOS_DIR || path.join(__dirname, "../../../public/uploads/modelos");
const TIPOS = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const MIME = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const MAX_BYTES = 5 * 1024 * 1024;
const SLUG = /^[a-z0-9-]+$/;
const ARQUIVO = /^[a-z0-9-]+\.(jpg|png|webp)$/;

const NO_BANCO = usaBanco();
const prisma = NO_BANCO ? require("../../database/prisma") : null;

const url = (slug, file) => `/uploads/modelos/${slug}/${file}`;

// Cada loja só mexe nas fotos dos modelos das marcas dela e dos concorrentes (marcas sem loja).
// Ex.: na loja Omoda | Jaecoo não dá para trocar as fotos da Leapmotor.
async function exigirLoja(slug) {
    const base = await repo.catalogoBase();
    const modelo = base.models.find(m => m.slug === slug);
    if (!modelo) throw new HttpError(404, "Modelo não encontrado.");
    const dona = base.brands.find(b => b.id === modelo.brandId)?.store || null;
    const loja = lojaAtual();
    if (dona && loja && dona !== loja) {
        throw new HttpError(403, `Este modelo é da loja ${dadosDaLoja(dona)?.nome || dona}. Troque para ela para mexer nas fotos.`);
    }
}

function validarSlug(slug) {
    if (!SLUG.test(slug || "")) throw new HttpError(400, "Modelo inválido.");
    return slug;
}

// Índice em memória (banco): slug -> nomes dos arquivos em ordem
let indice = null;
let carregando = null;

async function carregarIndice() {
    const linhas = await prisma.modelPhoto.findMany({ select: { modelSlug: true, file: true }, orderBy: { file: "asc" } });
    const novo = new Map();
    for (const l of linhas) {
        if (!novo.has(l.modelSlug)) novo.set(l.modelSlug, []);
        novo.get(l.modelSlug).push(l.file);
    }
    for (const lista of novo.values()) lista.sort();
    indice = novo;
}

// Chamado ao iniciar o servidor: importa as fotos da pasta (se o banco ainda não tem
// nenhuma) e carrega o índice.
function iniciar() {
    if (!NO_BANCO) return Promise.resolve();
    carregando = carregando || (async () => {
        if (!(await prisma.modelPhoto.count()) && fs.existsSync(PASTA)) {
            let n = 0;
            for (const slug of fs.readdirSync(PASTA).filter(s => SLUG.test(s))) {
                for (const file of fs.readdirSync(path.join(PASTA, slug)).filter(f => ARQUIVO.test(f))) {
                    await prisma.modelPhoto.create({ data: {
                        modelSlug: slug, file, mime: MIME[path.extname(file)], data: fs.readFileSync(path.join(PASTA, slug, file))
                    } });
                    n++;
                }
            }
            if (n) console.log(`Fotos dos modelos: ${n} foto(s) da pasta public/uploads guardadas no banco.`);
        }
        await carregarIndice();
    })().catch(erro => {
        carregando = null;
        console.error("Não consegui carregar as fotos dos modelos:", erro.message);
    });
    return carregando;
}

function arquivosDaPasta(slug) {
    const dir = path.join(PASTA, slug);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter(f => ARQUIVO.test(f)).sort();
}

function arquivos(slug) {
    if (NO_BANCO) return [...(indice?.get(slug) || [])];
    return arquivosDaPasta(slug);
}

function listar(slug) {
    validarSlug(slug);
    return arquivos(slug).map(f => ({ file: f, url: url(slug, f) }));
}

// Mapa slug -> url da capa (para catálogo e comparador)
function capas() {
    const out = {};
    const slugs = NO_BANCO ? [...(indice?.keys() || [])] : (fs.existsSync(PASTA) ? fs.readdirSync(PASTA) : []);
    for (const slug of slugs) {
        if (!SLUG.test(slug)) continue;
        const lista = arquivos(slug);
        if (lista.length) out[slug] = url(slug, lista[0]);
    }
    return out;
}

// Bytes da foto (só no modo banco; no modo demonstração o express.static serve o arquivo)
async function abrir(slug, file) {
    if (!NO_BANCO || !SLUG.test(slug || "") || !ARQUIVO.test(file || "")) return null;
    return prisma.modelPhoto.findUnique({ where: { modelSlug_file: { modelSlug: slug, file } }, select: { mime: true, data: true } });
}

async function enviar(body, user) {
    const slug = String(body?.modelSlug || "");
    validarSlug(slug);
    await exigirLoja(slug);

    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(body?.data || ""));
    if (!m) throw new HttpError(400, "Envie uma imagem JPG, PNG ou WEBP.");
    const bytes = Buffer.from(m[2], "base64");
    if (!bytes.length || bytes.length > MAX_BYTES) throw new HttpError(400, "A foto precisa ter até 5 MB.");

    validarSlug(slug);
    const nome = `${Date.now()}-${crypto.randomBytes(3).toString("hex")}${TIPOS[m[1]]}`;
    if (NO_BANCO) {
        await iniciar();
        await prisma.modelPhoto.create({ data: { modelSlug: slug, file: nome, mime: m[1], data: bytes } });
        await carregarIndice();
    } else {
        const dir = path.join(PASTA, slug);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, nome), bytes);
    }
    await repo.audit(user.id, "fotos", null, "CRIAR", null, { modelo: slug, arquivo: nome });
    return { file: nome, url: url(slug, nome) };
}

function exigirFoto(slug, file) {
    validarSlug(slug);
    if (!ARQUIVO.test(file || "") || !arquivos(slug).includes(file)) throw new HttpError(404, "Foto não encontrada.");
}

// Renomeia uma foto (no banco ou na pasta)
async function renomear(slug, de, para) {
    if (NO_BANCO) {
        await prisma.modelPhoto.update({ where: { modelSlug_file: { modelSlug: slug, file: de } }, data: { file: para } });
    } else {
        const dir = path.join(PASTA, slug);
        fs.renameSync(path.join(dir, de), path.join(dir, para));
    }
}

// Torna a foto a capa: renomeia com prefixo "0-" (vem antes na ordem); a capa anterior volta ao normal
async function definirCapa(slug, file, user) {
    if (NO_BANCO) await iniciar();
    exigirFoto(slug, file);
    await exigirLoja(slug);
    for (const f of arquivos(slug)) {
        if (f.startsWith("0-") && f !== file) await renomear(slug, f, f.slice(2));
    }
    if (!file.startsWith("0-")) await renomear(slug, file, `0-${file}`);
    if (NO_BANCO) await carregarIndice();
    await repo.audit(user.id, "fotos", null, "ALTERAR", null, { modelo: slug, capa: file });
    return listar(slug);
}

async function excluir(slug, file, user) {
    if (NO_BANCO) await iniciar();
    exigirFoto(slug, file);
    await exigirLoja(slug);
    if (NO_BANCO) {
        await prisma.modelPhoto.delete({ where: { modelSlug_file: { modelSlug: slug, file } } });
        await carregarIndice();
    } else {
        fs.unlinkSync(path.join(PASTA, slug, file));
    }
    await repo.audit(user.id, "fotos", null, "EXCLUIR", { modelo: slug, arquivo: file }, null);
}

module.exports = { iniciar, listar, capas, abrir, enviar, definirCapa, excluir };
