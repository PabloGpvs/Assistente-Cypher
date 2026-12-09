// Service worker do app (PWA): deixa o Assistente Cypher instalável no celular e abre as
// telas mesmo com a internet ruim.
// - Telas, estilos e scripts: busca na rede primeiro (sempre a versão nova) e guarda uma cópia;
//   sem rede, usa a cópia.
// - Imagens, fotos e fontes: usa a cópia na hora e atualiza em segundo plano.
// - /api: nunca guarda (dados de clientes e login ficam só no servidor).
// Ao mudar a lista de ESSENCIAIS, troque a VERSAO.

const VERSAO = "cypher-v8";
const ESSENCIAIS = [
    "/", "/login.html", "/offline.html",
    "/css/style.css",
    "/js/app.js", "/js/shell.js", "/js/tema.js", "/js/abertura.js", "/js/ui.js", "/js/componentes.js", "/js/resposta-ia.js", "/js/pwa.js",
    "/img/logo.svg", "/img/favicon.svg", "/img/icon-192.png"
];

self.addEventListener("install", evento => {
    evento.waitUntil(
        caches.open(VERSAO)
            .then(cache => Promise.all(ESSENCIAIS.map(url => cache.add(url).catch(() => {}))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", evento => {
    evento.waitUntil(
        caches.keys()
            .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO).map(n => caches.delete(n))))
            .then(() => self.clients.claim())
    );
});

async function redePrimeiro(req) {
    const cache = await caches.open(VERSAO);
    try {
        const resposta = await fetch(req);
        if (resposta.ok) cache.put(req, resposta.clone());
        return resposta;
    } catch {
        const copia = await cache.match(req, { ignoreSearch: req.mode === "navigate" });
        if (copia) return copia;
        if (req.mode === "navigate") return cache.match("/offline.html");
        return Response.error();
    }
}

async function copiaPrimeiro(req) {
    const cache = await caches.open(VERSAO);
    const copia = await cache.match(req);
    const rede = fetch(req).then(resposta => {
        if (resposta.ok) cache.put(req, resposta.clone());
        return resposta;
    }).catch(() => null);
    return copia || (await rede) || Response.error();
}

self.addEventListener("fetch", evento => {
    const req = evento.request;
    const url = new URL(req.url);
    if (req.method !== "GET" || url.origin !== self.location.origin) return;
    if (url.pathname.startsWith("/api/")) return;
    if (url.pathname.startsWith("/img/") || url.pathname.startsWith("/uploads/") || url.pathname.startsWith("/fonts/")) {
        evento.respondWith(copiaPrimeiro(req));
        return;
    }
    evento.respondWith(redePrimeiro(req));
});
