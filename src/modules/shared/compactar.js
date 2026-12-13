// Compacta o que o servidor manda (Brotli ou gzip, o que o navegador aceitar), sem pacote extra.
// - Telas, estilos e scripts (public/): compactados uma vez e guardados em memória até o arquivo mudar.
//   O style.css cai de ~317 KB para ~50 KB.
// - Respostas JSON da /api acima de 1,5 KB: compactadas na hora (ficha de um modelo: ~96 KB -> ~12 KB).

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const TEXTO = new Set([".html", ".css", ".js", ".svg", ".json", ".webmanifest", ".txt"]);
const MINIMO = 1500;

function escolher(req) {
    const aceita = String(req.headers["accept-encoding"] || "");
    if (/\bbr\b/.test(aceita)) return "br";
    if (/\bgzip\b/.test(aceita)) return "gzip";
    return null;
}

function compactar(dados, tipo, nivel) {
    return tipo === "br"
        ? zlib.brotliCompressSync(dados, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: nivel === "max" ? 9 : 4, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: dados.length } })
        : zlib.gzipSync(dados, { level: nivel === "max" ? 9 : 6 });
}

// Arquivos estáticos de uma pasta (usar antes do express.static da mesma pasta)
function estaticos(pasta) {
    const raiz = path.resolve(pasta);
    const guardados = new Map(); // caminho -> { chave, corpo }
    return (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const tipo = escolher(req);
        if (!tipo) return next();
        let rota;
        try { rota = decodeURIComponent(req.path); } catch { return next(); }
        if (rota.endsWith("/")) rota += "index.html";
        const ext = path.extname(rota).toLowerCase();
        if (!TEXTO.has(ext)) return next();
        const arquivo = path.join(raiz, rota);
        if (!arquivo.startsWith(raiz + path.sep)) return next();

        fs.stat(arquivo, (erro, info) => {
            if (erro || !info.isFile() || info.size < MINIMO) return next();
            const etag = `W/"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}-${tipo}"`;
            res.set({ "Vary": "Accept-Encoding", "ETag": etag, "Cache-Control": "public, max-age=0", "Last-Modified": info.mtime.toUTCString() });
            res.type(ext);
            if (req.headers["if-none-match"] === etag) return res.status(304).end();

            const chave = `${tipo}:${info.size}:${info.mtimeMs}`;
            const memo = guardados.get(arquivo + tipo);
            let corpo = memo?.chave === chave ? memo.corpo : null;
            if (!corpo) {
                try { corpo = compactar(fs.readFileSync(arquivo), tipo, "max"); } catch { return next(); }
                guardados.set(arquivo + tipo, { chave, corpo });
            }
            res.set({ "Content-Encoding": tipo, "Content-Length": corpo.length });
            res.end(req.method === "HEAD" ? undefined : corpo);
        });
    };
}

// Respostas JSON (res.json) acima de MINIMO bytes
function respostas(req, res, next) {
    const tipo = escolher(req);
    if (!tipo) return next();
    const json = res.json.bind(res);
    res.json = corpo => {
        const texto = Buffer.from(JSON.stringify(corpo) ?? "null");
        if (texto.length < MINIMO || res.get("Content-Encoding")) return json(corpo);
        if (!res.get("Content-Type")) res.set("Content-Type", "application/json; charset=utf-8");
        res.set({ "Content-Encoding": tipo, "Vary": "Accept-Encoding" });
        return res.send(compactar(texto, tipo));
    };
    next();
}

module.exports = { estaticos, respostas };
