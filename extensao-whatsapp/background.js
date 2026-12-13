// Cypher Copiloto: fala com o servidor do Cypher (com o login guardado na extensão).
// O painel no WhatsApp Web pede por mensagem; a chamada sai daqui, e não da página do WhatsApp.

function erro(mensagem, status) {
    const e = new Error(mensagem);
    e.status = status;
    return e;
}

async function chamar(caminho, { method = "GET", body } = {}) {
    const { servidor, token, loja } = await chrome.storage.local.get(["servidor", "token", "loja"]);
    if (!servidor || !token) throw erro("Entre no Cypher: clique no ícone do Cypher na barra do Chrome.", 401);
    let resposta;
    try {
        resposta = await fetch(servidor.replace(/\/+$/, "") + caminho, {
            method,
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(loja ? { "X-Loja": loja } : {}) },
            body: body ? JSON.stringify(body) : undefined
        });
    } catch {
        throw erro("Não consegui falar com o Cypher. Confira a internet e o endereço do Cypher na extensão.", 0);
    }
    const dados = await resposta.json().catch(() => ({}));
    if (resposta.status === 401) {
        await chrome.storage.local.remove(["token"]);
        throw erro("Sua sessão expirou. Entre de novo pelo ícone do Cypher.", 401);
    }
    if (!resposta.ok) throw erro(dados.error || "O Cypher não conseguiu responder.", resposta.status);
    return dados;
}

// Versão nova do Copiloto: pergunta ao servidor no máximo a cada 6 horas.
// A extensão é instalada por pasta (sem a loja do Chrome), então não se atualiza sozinha.
const SEIS_HORAS = 6 * 60 * 60 * 1000;
const maisNova = (a, b) => {
    const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
    }
    return false;
};
async function versaoNova() {
    const { servidor, versaoServidor } = await chrome.storage.local.get(["servidor", "versaoServidor"]);
    if (!servidor) return null;
    const base = servidor.replace(/\/+$/, "");
    let info = versaoServidor;
    if (!info || info.servidor !== base || Date.now() - info.em > SEIS_HORAS) {
        const r = await fetch(base + "/api/copiloto/versao", { cache: "no-store" });
        if (!r.ok) return null;
        const d = await r.json();
        info = { servidor: base, em: Date.now(), versao: d.versao, baixar: base + d.baixar, comoAtualizar: base + d.comoAtualizar };
        await chrome.storage.local.set({ versaoServidor: info });
    }
    const instalada = chrome.runtime.getManifest().version;
    return maisNova(info.versao, instalada) ? { ...info, instalada } : null;
}

chrome.runtime.onMessage.addListener((msg, _remetente, responder) => {
    if (msg?.tipo === "api") {
        chamar(msg.caminho, msg.opcoes)
            .then(dados => responder({ ok: true, dados }))
            .catch(e => responder({ ok: false, erro: e.message, status: e.status }));
        return true; // resposta assíncrona
    }
    if (msg?.tipo === "imagem") {
        // Foto do modelo para o cartão: baixa aqui e devolve como data URL
        chrome.storage.local.get(["servidor"]).then(async ({ servidor }) => {
            try {
                const url = /^https?:/i.test(msg.caminho) ? msg.caminho : (servidor || "").replace(/\/+$/, "") + msg.caminho;
                const r = await fetch(url);
                if (!r.ok) throw new Error();
                const tipo = r.headers.get("content-type") || "image/jpeg";
                const bytes = new Uint8Array(await r.arrayBuffer());
                let bin = "";
                for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
                responder({ ok: true, dataUrl: `data:${tipo};base64,${btoa(bin)}` });
            } catch { responder({ ok: false }); }
        });
        return true;
    }
    if (msg?.tipo === "config") {
        chrome.storage.local.get(["servidor", "token", "usuario", "loja"]).then(c => responder({
            servidor: c.servidor || "", logado: Boolean(c.servidor && c.token), usuario: c.usuario || null, loja: c.loja || null
        }));
        return true;
    }
    if (msg?.tipo === "acordar") {
        // Só um "oi" para o servidor não dormir (rota pública, sem login e sem dados)
        chrome.storage.local.get(["servidor"]).then(({ servidor }) => {
            if (servidor) fetch(servidor.replace(/\/+$/, "") + "/api/health", { cache: "no-store" }).catch(() => {});
        });
        return false;
    }
    if (msg?.tipo === "versaoNova") {
        versaoNova().then(responder).catch(() => responder(null));
        return true;
    }
    if (msg?.tipo === "abrirEntrar") chrome.runtime.openOptionsPage();
    return false;
});
