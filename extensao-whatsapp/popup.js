// Entrar no Cypher pela extensão. O login fica guardado só neste Chrome (chrome.storage).

const $ = id => document.getElementById(id);
const PERFIS = { ADMIN: "Administrador", DIRETOR: "Diretor", GERENTE: "Gerente", VENDEDOR: "Vendedor" };
const LOJAS = { leapmotor: "Leapmotor", "omoda-jaecoo": "Omoda | Jaecoo" };
const todasAsLojas = role => role === "ADMIN" || role === "DIRETOR";

// Os mesmos temas do site, um por loja. fundo/destaque: as duas cores da bolinha de prévia
const TEMAS = {
    leapmotor: [
        { id: "carbono", nome: "Carbono", fundo: "#0e100f", destaque: "#cdd975" },
        { id: "escuro", nome: "Verde noturno", fundo: "#0f2a1f", destaque: "#cdd975" },
        { id: "claro", nome: "Claro", fundo: "#f5f7f3", destaque: "#14452f" },
        { id: "limao", nome: "Limão", fundo: "#cdd975", destaque: "#14452f" },
        { id: "bronze", nome: "Bronze", fundo: "#14452f", destaque: "#c9b07a" }
    ],
    "omoda-jaecoo": [
        { id: "azul", nome: "Azul-marinho", fundo: "#0e100f", destaque: "#2c5aa8" },
        { id: "grafite", nome: "Grafite", fundo: "#2a2c2b", destaque: "#f4f4f4" },
        { id: "prata", nome: "Prata", fundo: "#f4f6f5", destaque: "#121212" },
        { id: "vermelho", nome: "Vermelho", fundo: "#0d0e0e", destaque: "#d71e28" },
        { id: "menta", nome: "Menta", fundo: "#6acba3", destaque: "#000000" }
    ]
};

function desenharTemas(loja, temas) {
    const lista = TEMAS[loja] || TEMAS.leapmotor;
    const atual = temas[loja] || lista[0].id;
    $("temaLoja").textContent = `· ${LOJAS[loja] || loja}`;
    $("temas").replaceChildren(...lista.map(t => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "radio");
        b.setAttribute("aria-checked", t.id === atual);
        b.className = t.id === atual ? "ativo" : "";
        b.innerHTML = `<i style="background: linear-gradient(135deg, ${t.fundo} 0 55%, ${t.destaque} 55% 100%)"></i>${t.nome}`;
        b.addEventListener("click", async () => {
            const { temas: salvos = {} } = await chrome.storage.local.get("temas");
            await chrome.storage.local.set({ temas: { ...salvos, [loja]: t.id } }); // o painel do WhatsApp muda na hora
            desenharTemas(loja, { ...salvos, [loja]: t.id });
        });
        return b;
    }));
}

function mostrarErro(texto) {
    $("erro").textContent = texto;
    $("erro").hidden = !texto;
}

// O .zip baixado do site traz config.json com o endereço do Cypher
async function enderecoDoPacote() {
    try { return (await (await fetch(chrome.runtime.getURL("config.json"))).json()).servidor || ""; } catch { return ""; }
}

async function desenhar() {
    const c = await chrome.storage.local.get(["servidor", "token", "usuario", "loja", "temas"]);
    $("servidor").value = c.servidor || await enderecoDoPacote();
    const logado = Boolean(c.servidor && c.token && c.usuario);
    $("entrar").hidden = logado;
    $("conectado").hidden = !logado;
    if (!logado) return;
    $("nome").textContent = c.usuario.name;
    $("detalhe").textContent = `${PERFIS[c.usuario.role] || c.usuario.role} · ${LOJAS[c.loja] || c.loja} · ${new URL(c.servidor).host}`;
    $("lojaCampo").hidden = !todasAsLojas(c.usuario.role);
    $("loja").value = c.loja || "leapmotor";
    desenharTemas(c.loja || c.usuario.store || "leapmotor", c.temas || {});
}

$("entrar").addEventListener("submit", async ev => {
    ev.preventDefault();
    mostrarErro("");
    let origem;
    try { origem = new URL($("servidor").value.trim()).origin; } catch { return mostrarErro("Endereço inválido. Ex.: https://assistente-cypher.onrender.com"); }

    // Endereço fora do Render e do localhost: o Chrome pede permissão para a extensão falar com ele
    const permitido = await chrome.permissions.request({ origins: [`${origem}/*`] }).catch(() => false);
    if (!permitido && !(await chrome.permissions.contains({ origins: [`${origem}/*`] }))) {
        return mostrarErro("Sem permissão para acessar esse endereço.");
    }

    const botao = ev.target.querySelector("button");
    botao.disabled = true; botao.textContent = "Entrando…";
    try {
        const r = await fetch(`${origem}/api/auth/login`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: $("email").value.trim(), password: $("senha").value })
        });
        const dados = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(dados.error || "Não consegui entrar.");
        if (dados.user?.mustChangePassword) throw new Error("Troque a senha provisória no site do Cypher primeiro e depois entre aqui.");
        const loja = todasAsLojas(dados.user.role) ? "leapmotor" : (dados.user.store || "leapmotor");
        await chrome.storage.local.set({ servidor: origem, token: dados.token, usuario: dados.user, loja });
        $("senha").value = "";
        desenhar();
    } catch (erro) {
        mostrarErro(erro.message === "Failed to fetch" ? "Não consegui falar com o Cypher. Confira o endereço (no plano grátis o primeiro acesso pode levar uns 40 segundos)." : erro.message);
    } finally {
        botao.disabled = false; botao.textContent = "Entrar";
    }
});

$("loja").addEventListener("change", () => chrome.storage.local.set({ loja: $("loja").value }).then(desenhar));
$("sair").addEventListener("click", () => chrome.storage.local.remove(["token", "usuario", "loja"]).then(desenhar));

desenhar();
