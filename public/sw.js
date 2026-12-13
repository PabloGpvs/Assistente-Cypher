// Service worker do app (PWA): deixa o Assistente Cypher instalável no celular e abre as
// telas mesmo com a internet ruim.
// - Telas, estilos e scripts: busca na rede primeiro (sempre a versão nova) e guarda uma cópia;
//   sem rede, ou com a rede demorando mais de 3 s, usa a cópia.
// - Imagens, fotos e fontes: usa a cópia na hora e atualiza em segundo plano.
// - Todas as telas ficam guardadas já na instalação, então qualquer uma abre sem internet.
// - /api: o service worker não guarda nada. Quem guarda o catálogo (nunca dados de clientes)
//   é o próprio app, em App.api (public/js/app.js).
// Ao mudar a lista de ESSENCIAIS, troque a VERSAO. Só os caches "cypher-v*" são trocados:
// o "cypher-dados" (catálogo guardado pelo app) continua.

const VERSAO = "cypher-v11";
const ESSENCIAIS = [
    "/", "/admin.html", "/argumentos.html", "/assistente.html", "/calculadora.html", "/cliente.html",
    "/clientes.html", "/comparador.html", "/condicoes.html", "/guia.html", "/index.html", "/instalar-copiloto.html",
    "/login.html", "/mercado.html", "/minha-conta.html", "/offline.html", "/qual-combina.html", "/simulacao.html",
    "/veiculo.html", "/veiculos.html", "/css/style.css", "/js/abertura.js", "/js/app.js", "/js/cartao.js",
    "/js/componentes.js", "/js/condicoes.js", "/js/contas.js", "/js/crm.js", "/js/guia-dados.js", "/js/prova.js",
    "/js/pwa.js", "/js/resposta-ia.js", "/js/shell.js", "/js/tema.js", "/js/ui.js", "/js/voz-local.js",
    "/js/voz.js", "/js/custo-uso.js", "/img/logo.svg", "/img/favicon.svg", "/img/icon-192.png"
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
            .then(nomes => Promise.all(nomes.filter(n => n.startsWith("cypher-v") && n !== VERSAO).map(n => caches.delete(n))))
            .then(() => self.clients.claim())
    );
});

// Rede primeiro, mas sem deixar a tela presa em internet ruim: se a rede passar de 3 s e houver
// cópia, usa a cópia agora e a resposta da rede atualiza a cópia para a próxima vez.
const PACIENCIA = 3000;
async function redePrimeiro(req) {
    const cache = await caches.open(VERSAO);
    const copia = () => cache.match(req, { ignoreSearch: req.mode === "navigate" });
    const rede = fetch(req).then(resposta => {
        if (resposta.ok) cache.put(req, resposta.clone());
        return resposta;
    });
    const espera = new Promise(resolve => setTimeout(resolve, PACIENCIA, "demorou"));
    try {
        const primeiro = await Promise.race([rede, espera]);
        if (primeiro !== "demorou") return primeiro;
        const guardada = await copia();
        return guardada || await rede;
    } catch {
        const guardada = await copia();
        if (guardada) return guardada;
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
