// Testes da API em modo demonstração (sem banco). Uso: npm test
delete process.env.DATABASE_URL;
delete process.env.ANTHROPIC_API_KEY;
process.env.PHOTOS_DIR = require("fs").mkdtempSync(require("path").join(require("os").tmpdir(), "cypher-fotos-"));

const test = require("node:test");
const assert = require("node:assert");
const app = require("../src/app");

let base;
let server;
let token;

async function api(path, { method = "GET", body, auth = true, loja } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    if (loja) headers["X-Loja"] = loja;
    const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
}

test.before(async () => {
    server = app.listen(0);
    base = `http://localhost:${server.address().port}`;
    // Sistema começa sem contas: o primeiro acesso cria o administrador
    const r = await api("/api/auth/setup", { method: "POST", body: { name: "Administrador", email: "admin@cypher.local", password: "cypher123" }, auth: false });
    token = r.data.token;
    globalThis.tokenAdmin = token;
    await api("/api/admin/users", { method: "POST", body: { name: "Vendedor Teste", email: "vendedor@cypher.local", password: "cypher123", role: "VENDEDOR" } });
});
test.after(() => server.close());

test("login com senha errada é recusado", async () => {
    const r = await api("/api/auth/login", { method: "POST", body: { email: "admin@cypher.local", password: "x" }, auth: false });
    assert.strictEqual(r.status, 401);
});

test("catálogo exige login", async () => {
    const r = await api("/api/models", { auth: false });
    assert.strictEqual(r.status, 401);
});

test("lista modelos da marca própria primeiro", async () => {
    const r = await api("/api/models");
    assert.ok(r.data.length > 0);
    assert.strictEqual(r.data[0].brand.own, true);
});

test("ficha do modelo traz fonte e status em cada item", async () => {
    const r = await api("/api/models/leap-c10");
    const spec = r.data.versions[0].specs[0];
    assert.ok(spec.status);
    assert.ok(spec.source?.name);
});

test("comparador marca melhor valor", async () => {
    const { data: s } = await api("/api/compare/suggest/leap-c10");
    const r = await api(`/api/compare?versions=${s.versions.join(",")}`);
    assert.strictEqual(r.status, 200);
    const bateria = r.data.groups.flatMap(g => g.rows).find(x => x.key === "bateria_kwh");
    assert.ok(bateria.cells.some(c => c?.best));
});

test("assistente sem chave responde sozinho, com fonte", async () => {
    const r = await api("/api/assistant", { method: "POST", body: { question: "a bateria dura quanto?" } });
    assert.ok(["auto", "base"].includes(r.data.mode));
    assert.ok(r.data.sources.length > 0);
});

test("respostas automáticas: ficha, comparação, continuação e pergunta sem resposta", async () => {
    const pergunta = (question, history) => api("/api/assistant", { method: "POST", body: { question, history } });
    const auto = (await pergunta("qual a autonomia do C10?")).data;
    assert.strictEqual(auto.mode, "auto");
    assert.match(auto.answer, /338 km/);
    assert.match(auto.answer, /950 km/);
    assert.ok(auto.sources.every(f => f.url));
    const comp = (await pergunta("B10 x Song Pro")).data;
    assert.match(comp.answer, /B10 Ultra-Híbrido/);
    assert.match(comp.answer, /Song Pro GS Flex/);
    const seguinte = (await pergunta("e a garantia?", [{ role: "user", content: "autonomia do c10" }])).data;
    assert.match(seguinte.answer, /C10/);
    assert.match(seguinte.answer, /6 anos/);
    assert.strictEqual((await pergunta("qual a cor favorita do vendedor")).data.mode, "base");
});

test("vendedor não altera preço; admin altera e gera histórico", async () => {
    const adminToken = token;
    token = (await api("/api/auth/login", { method: "POST", body: { email: "vendedor@cypher.local", password: "cypher123" }, auth: false })).data.token;
    assert.strictEqual((await api("/api/admin/versions/1", { method: "PUT", body: { price: 1 } })).status, 403);

    token = adminToken;
    const r = await api("/api/admin/versions/1", { method: "PUT", body: { price: 117990 } });
    assert.strictEqual(r.data.price, 117990);
    const audit = await api("/api/admin/audit");
    assert.strictEqual(audit.data[0].action, "ALTERAR");
});

test("admin cria conta, novo usuário entra e a criação vai para o histórico", async () => {
    const criado = await api("/api/admin/users", { method: "POST", body: { name: "Conta Teste", email: "conta.teste@cypher.local", password: "senha1234", role: "GERENTE" } });
    assert.strictEqual(criado.status, 201);
    assert.strictEqual(criado.data.role, "GERENTE");

    const duplicado = await api("/api/admin/users", { method: "POST", body: { name: "Outra", email: "conta.teste@cypher.local", password: "senha1234" } });
    assert.strictEqual(duplicado.status, 409);

    const login = await api("/api/auth/login", { method: "POST", body: { email: "conta.teste@cypher.local", password: "senha1234" }, auth: false });
    assert.strictEqual(login.status, 200);

    const historico = await api("/api/admin/audit");
    assert.ok(historico.data.some(a => a.entity === "users" && a.entityId === criado.data.id && a.action === "CRIAR"));
});

// Contas
async function entrar(email, password) {
    const r = await api("/api/auth/login", { method: "POST", body: { email, password }, auth: false });
    return r;
}
async function como(tk, path, opts = {}) {
    const salvo = token; token = tk;
    try { return await api(path, opts); } finally { token = salvo; }
}

test("conta sem senha recebe senha provisória e precisa trocar no primeiro acesso", async () => {
    const r = await api("/api/admin/users", { method: "POST", body: { name: "Ana Provisória", email: "ana@cypher.local", role: "VENDEDOR" } });
    assert.strictEqual(r.status, 201);
    assert.ok(r.data.senhaProvisoria);
    assert.strictEqual(r.data.mustChangePassword, true);

    const login = await entrar("ana@cypher.local", r.data.senhaProvisoria);
    assert.strictEqual(login.status, 200);
    assert.strictEqual(login.data.user.mustChangePassword, true);

    const bloqueado = await como(login.data.token, "/api/models");
    assert.strictEqual(bloqueado.status, 403);
    assert.strictEqual(bloqueado.data.code, "TROCA_SENHA");

    const fraca = await como(login.data.token, "/api/auth/password", { method: "POST", body: { currentPassword: r.data.senhaProvisoria, newPassword: "abcdefgh" } });
    assert.strictEqual(fraca.status, 400);

    const trocou = await como(login.data.token, "/api/auth/password", { method: "POST", body: { currentPassword: r.data.senhaProvisoria, newPassword: "MinhaSenha9" } });
    assert.strictEqual(trocou.status, 200);
    assert.strictEqual(trocou.data.user.mustChangePassword, false);

    const tokenAntigo = await como(login.data.token, "/api/auth/me");
    assert.strictEqual(tokenAntigo.status, 401, "token anterior à troca deve cair");
    const liberado = await como(trocou.data.token, "/api/models");
    assert.strictEqual(liberado.status, 200);
});

test("admin edita, desativa, reativa e redefine senha; sessões caem na hora", async () => {
    const c = await api("/api/admin/users", { method: "POST", body: { name: "Bruno", email: "bruno@cypher.local", password: "Bruno12345", role: "VENDEDOR" } });
    const id = c.data.id;
    const sessao = (await entrar("bruno@cypher.local", "Bruno12345")).data.token;

    const ed = await api(`/api/admin/users/${id}`, { method: "PUT", body: { name: "Bruno Lima", email: "bruno.lima@cypher.local", role: "GERENTE" } });
    assert.strictEqual(ed.status, 200);
    assert.strictEqual(ed.data.email, "bruno.lima@cypher.local");
    assert.strictEqual(ed.data.role, "GERENTE");

    const emailRepetido = await api(`/api/admin/users/${id}`, { method: "PUT", body: { email: "admin@cypher.local" } });
    assert.strictEqual(emailRepetido.status, 409);

    assert.strictEqual((await api(`/api/admin/users/${id}/status`, { method: "PATCH", body: { active: false } })).status, 200);
    assert.strictEqual((await como(sessao, "/api/models")).status, 401, "sessão de conta desativada cai");
    assert.strictEqual((await entrar("bruno.lima@cypher.local", "Bruno12345")).status, 403);

    assert.strictEqual((await api(`/api/admin/users/${id}/status`, { method: "PATCH", body: { active: true } })).status, 200);
    assert.strictEqual((await entrar("bruno.lima@cypher.local", "Bruno12345")).status, 200);

    const rs = await api(`/api/admin/users/${id}/password`, { method: "POST", body: {} });
    assert.ok(rs.data.senhaProvisoria);
    assert.strictEqual((await entrar("bruno.lima@cypher.local", "Bruno12345")).status, 401);
    const nova = await entrar("bruno.lima@cypher.local", rs.data.senhaProvisoria);
    assert.strictEqual(nova.data.user.mustChangePassword, true);

    const excluir = await api(`/api/admin/users/${id}`, { method: "DELETE" });
    assert.strictEqual(excluir.status, 400, "conta já usada não é excluída");
});

test("conta nunca usada pode ser excluída", async () => {
    const c = await api("/api/admin/users", { method: "POST", body: { name: "Erro Digitação", email: "erro@cypher.local", role: "VENDEDOR" } });
    assert.strictEqual((await api(`/api/admin/users/${c.data.id}`, { method: "DELETE" })).status, 204);
    const lista = await api("/api/admin/users");
    assert.ok(!lista.data.some(u => u.id === c.data.id));
    assert.ok(lista.data.every(u => !("passwordHash" in u) && !("tokenVersion" in u)));
});

test("proteções: próprio perfil/conta e último admin", async () => {
    const eu = (await api("/api/auth/me")).data;
    assert.strictEqual((await api(`/api/admin/users/${eu.id}/role`, { method: "PATCH", body: { role: "VENDEDOR" } })).status, 400);
    assert.strictEqual((await api(`/api/admin/users/${eu.id}/status`, { method: "PATCH", body: { active: false } })).status, 400);
    assert.strictEqual((await api(`/api/admin/users/${eu.id}`, { method: "DELETE" })).status, 400);

    // Um admin desativado por outro perde a sessão na hora
    const c = await api("/api/admin/users", { method: "POST", body: { name: "Admin Dois", email: "admin2@cypher.local", password: "Admin2senha", role: "ADMIN" } });
    const t2 = (await entrar("admin2@cypher.local", "Admin2senha")).data.token;
    assert.strictEqual((await como(t2, `/api/admin/users/${eu.id}/status`, { method: "PATCH", body: { active: false } })).status, 200);
    const rebaixa = await api(`/api/admin/users/${c.data.id}/role`, { method: "PATCH", body: { role: "VENDEDOR" } });
    assert.strictEqual(rebaixa.status, 401, "admin desativado perdeu a sessão");
    // devolve o acesso ao admin original
    assert.strictEqual((await como(t2, `/api/admin/users/${eu.id}/status`, { method: "PATCH", body: { active: true } })).status, 200);
    token = (await entrar("admin@cypher.local", "cypher123")).data.token;
    // com 2 admins ativos, rebaixar o segundo é permitido
    assert.strictEqual((await api(`/api/admin/users/${c.data.id}/role`, { method: "PATCH", body: { role: "VENDEDOR" } })).status, 200);
});

test("vendedor e gerente não gerenciam contas", async () => {
    const v = (await entrar("vendedor@cypher.local", "cypher123")).data.token;
    assert.strictEqual((await como(v, "/api/admin/users")).status, 403);
    assert.strictEqual((await como(v, "/api/admin/users", { method: "POST", body: { name: "X Y", email: "x@y.com" } })).status, 403);
});

test("usuário altera o próprio nome; senha atual errada é recusada", async () => {
    const v = (await entrar("vendedor@cypher.local", "cypher123")).data.token;
    const r = await como(v, "/api/auth/me", { method: "PUT", body: { name: "Vendedor Renomeado" } });
    assert.strictEqual(r.data.name, "Vendedor Renomeado");
    const errada = await como(v, "/api/auth/password", { method: "POST", body: { currentPassword: "errada", newPassword: "Outra12345" } });
    assert.strictEqual(errada.status, 400);
});

test("histórico mostra quem fez a alteração", async () => {
    const h = await api("/api/admin/audit");
    assert.ok(h.data.some(a => a.entity === "users" && a.userName));
});

test("login bloqueia após muitas tentativas", async () => {
    let ultimo;
    for (let i = 0; i < 11; i++) ultimo = await entrar("tentativas@cypher.local", "errada");
    assert.strictEqual(ultimo.status, 429);
});

test("primeiro acesso: só cria o admin com o sistema vazio; não há cadastro aberto", async () => {
    const status = await api("/api/auth/setup", { auth: false });
    assert.strictEqual(status.data.precisaConfigurar, false);
    const r = await api("/api/auth/setup", { method: "POST", auth: false, body: { name: "Intruso", email: "intruso@cypher.local", password: "Intruso123" } });
    assert.strictEqual(r.status, 403);
    assert.strictEqual((await entrar("intruso@cypher.local", "Intruso123")).status, 401);
    assert.strictEqual((await api("/api/auth/register", { method: "POST", auth: false, body: { name: "Novo", email: "novo@cypher.local", password: "Novo12345" } })).status, 404);
});

test("só ADMIN envia foto; foto aparece como capa no catálogo", async () => {
    const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const slug = (await api("/api/models")).data[0].slug;
    const v = (await entrar("vendedor@cypher.local", "cypher123")).data.token;
    assert.strictEqual((await como(v, "/api/admin/photos", { method: "POST", body: { modelSlug: slug, data: png } })).status, 403);
    const r = await api("/api/admin/photos", { method: "POST", body: { modelSlug: slug, data: png } });
    assert.strictEqual(r.status, 201);
    const modelo = (await api("/api/models")).data.find(m => m.slug === slug);
    assert.ok(modelo.photo);
    assert.strictEqual((await api(`/api/admin/photos/${slug}/${r.data.file}`, { method: "DELETE" })).status, 204);
    assert.strictEqual((await api("/api/admin/photos", { method: "POST", body: { modelSlug: slug, data: "data:text/plain;base64,aGk=" } })).status, 400);
});

test("fotos: cada loja só mexe nas marcas dela e nos concorrentes", async () => {
    const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const naOj = { method: "POST", loja: "omoda-jaecoo" };
    const leap = await api("/api/admin/photos", { ...naOj, body: { modelSlug: "leap-c10", data: png } });
    assert.strictEqual(leap.status, 403, "na loja Omoda | Jaecoo não troca foto da Leapmotor");
    const propria = await api("/api/admin/photos", { ...naOj, body: { modelSlug: "jaecoo-7", data: png } });
    assert.strictEqual(propria.status, 201);
    const rival = await api("/api/admin/photos", { ...naOj, body: { modelSlug: "byd-dolphin", data: png } });
    assert.strictEqual(rival.status, 201, "concorrente pode");
    assert.strictEqual((await api(`/api/admin/photos/jaecoo-7/${propria.data.file}`, { method: "DELETE" })).status, 403, "na Leapmotor não apaga foto da Jaecoo");
    assert.strictEqual((await api(`/api/admin/photos/jaecoo-7/${propria.data.file}`, { method: "DELETE", loja: "omoda-jaecoo" })).status, 204);
    assert.strictEqual((await api(`/api/admin/photos/byd-dolphin/${rival.data.file}`, { method: "DELETE" })).status, 204);
});

// Proposta para o cliente
async function versaoPropria() {
    const precos = (await api("/api/market/prices")).data;
    return { nossa: precos.find(v => v.own && v.price), rival: precos.find(v => !v.own && v.price) };
}

test("vendedor gera proposta com financiamento e comparativo", async () => {
    const { nossa, rival } = await versaoPropria();
    const v = (await entrar("vendedor@cypher.local", "cypher123")).data.token;
    const r = await como(v, "/api/proposals", { method: "POST", body: {
        versionId: nossa.versionId, clientName: "Maria Souza", clientPhone: "(11) 98888-7777",
        financing: { usado: 0, entrada: 50000, taxa: 1.49, prazo: 48 }, competitorVersionId: rival.versionId,
        validityDays: 7, sellerPhone: "11 97777-6666"
    } });
    assert.strictEqual(r.status, 201);
    assert.ok(r.data.url.startsWith("/simulacao.html?c="));
    const p = r.data.proposta;
    assert.strictEqual(p.cliente.telefone, "11988887777");
    assert.strictEqual(p.vendedor.email, "vendedor@cypher.local");
    assert.strictEqual(p.vendedor.telefone, "11977776666");
    assert.strictEqual(p.financiamento.financiado, Math.round(nossa.price - 50000));
    // Tabela Price conferida à mão
    const i = 0.0149, n = 48, pv = nossa.price - 50000;
    assert.ok(Math.abs(p.financiamento.parcela - pv * i / (1 - Math.pow(1 + i, -n))) < 0.01);
    assert.ok(p.comparativo.vantagens.length > 0);
});

test("cliente abre a proposta sem login; link alterado ou vazio é recusado", async () => {
    const { nossa } = await versaoPropria();
    const r = await api("/api/proposals", { method: "POST", body: { versionId: nossa.versionId, clientName: "João", price: 150000 } });
    const token = r.data.token;
    const pub = await api(`/api/public/proposals/${token}`, { auth: false });
    assert.strictEqual(pub.status, 200);
    assert.strictEqual(pub.data.preco.proposta, 150000);
    assert.strictEqual(pub.data.financiamento, null);
    // trocar qualquer caractere do conteúdo invalida a assinatura
    const [h, corpo, ass] = token.split(".");
    const adulterado = [h, corpo.slice(0, -2) + (corpo.endsWith("A") ? "BB" : "AA"), ass].join(".");
    assert.strictEqual((await api(`/api/public/proposals/${adulterado}`, { auth: false })).status, 404);
    // token de login não vale como proposta
    assert.strictEqual((await api(`/api/public/proposals/${globalThis.tokenAdmin || "x.y.z"}`, { auth: false })).status, 404);
});

test("proposta valida os dados", async () => {
    const { nossa, rival } = await versaoPropria();
    assert.strictEqual((await api("/api/proposals", { method: "POST", body: { versionId: nossa.versionId } })).status, 400);
    assert.strictEqual((await api("/api/proposals", { method: "POST", body: { versionId: rival.versionId, clientName: "X" } })).status, 400);
    assert.strictEqual((await api("/api/proposals", { method: "POST", body: { versionId: nossa.versionId, clientName: "X", validityDays: 90 } })).status, 400);
    assert.strictEqual((await api("/api/proposals", { method: "POST", body: { versionId: nossa.versionId, clientName: "X", financing: { taxa: 1, prazo: 0 } } })).status, 400);
    assert.strictEqual((await api("/api/proposals", { method: "POST", auth: false, body: { versionId: nossa.versionId, clientName: "X" } })).status, 401);
});

test("status da IA não expõe a chave", async () => {
    const r = await api("/api/assistant/status");
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.ativa, false);
    assert.deepStrictEqual(Object.keys(r.data).sort(), ["ativa", "modelo"]);
});

// Base de fichas
test("todo item da linha Leapmotor tem fonte com link", async () => {
    const modelos = (await api("/api/models?own=true")).data.filter(m => m.soldInBrazil);
    assert.deepStrictEqual(modelos.map(m => m.slug).sort(), ["leap-b10", "leap-c10"]);
    for (const m of modelos) {
        const ficha = (await api(`/api/models/${m.slug}`)).data;
        assert.strictEqual(ficha.versions.length, 2);
        for (const v of ficha.versions) {
            assert.ok(v.source?.url, `${v.name}: preço sem fonte`);
            for (const s of v.specs) assert.ok(s.source?.url, `${v.name} / ${s.key}: sem fonte com link`);
        }
    }
});

test("filtro Ultra-Híbrido traz B10 e C10; versão com gerador é REEV", async () => {
    const reev = (await api("/api/models?powertrain=REEV")).data.map(m => m.slug).sort();
    assert.deepStrictEqual(reev, ["leap-b10", "leap-c10"]);
    const c10 = (await api("/api/models/leap-c10")).data;
    assert.deepStrictEqual(c10.versions.map(v => v.powertrain), ["BEV", "REEV"]);
    const plugin = (await api("/api/models?powertrain=PHEV")).data.map(m => m.slug).sort();
    assert.deepStrictEqual(plugin, ["byd-song-plus", "byd-song-pro", "gwm-h6-phev", "jaecoo-7", "omoda-7"]);
});

test("T03 fica como referência: aparece no catálogo, mas não gera proposta", async () => {
    const t03 = (await api("/api/models")).data.find(m => m.slug === "leap-t03");
    assert.ok(t03);
    assert.strictEqual(t03.soldInBrazil, false);
    const ficha = (await api("/api/models/leap-t03")).data;
    assert.ok(ficha.versions[0].specs.every(sp => sp.source?.url));
    const r = await api("/api/proposals", { method: "POST", body: { versionId: ficha.versions[0].id, clientName: "Teste", price: 100000 } });
    assert.strictEqual(r.status, 400);
    assert.match(r.data.error, /não é vendido no Brasil/);
});

test("ativar IA pela tela: só ADMIN e só com chave no formato certo", async () => {
    const v = (await entrar("vendedor@cypher.local", "cypher123")).data.token;
    assert.strictEqual((await como(v, "/api/admin/ia", { method: "POST", body: { chave: "sk-ant-x" } })).status, 403);
    const r = await api("/api/admin/ia", { method: "POST", body: { chave: "minha-chave" } });
    assert.strictEqual(r.status, 400);
    assert.match(r.data.error, /sk-ant-/);
    assert.strictEqual((await api("/api/assistant/status")).data.ativa, false);
});

// Contraproposta
test("contraproposta: respostas onde o concorrente ganha, conta do preço e roteiro", async () => {
    const precos = (await api("/api/market/prices")).data;
    const b10 = precos.find(v => /B10 Ultra/.test(v.version));
    const songPro = precos.find(v => /Song Pro/.test(v.version));
    const r = await api(`/api/compare/counter?own=${b10.versionId}&rival=${songPro.versionId}&rivalPrice=170000&discount=5000`);
    assert.strictEqual(r.status, 200);
    assert.ok(r.data.perdas.length > 0);
    assert.ok(r.data.perdas.every(p => p.resposta && p.linhas.length));
    assert.ok(r.data.perdas.some(p => p.tema === "desempenho" && p.linhas.length > 1), "itens de desempenho viram um assunto só");
    assert.strictEqual(r.data.preco.nossoFinal, b10.price - 5000);
    assert.strictEqual(r.data.preco.diferenca, b10.price - 5000 - 170000);
    assert.ok(r.data.conceito, "REEV contra plug-in explica a diferença de conceito");
    assert.ok(r.data.roteiro.length >= 3);

    // Ordem errada, referência e desconto absurdo são recusados
    assert.strictEqual((await api(`/api/compare/counter?own=${songPro.versionId}&rival=${b10.versionId}`)).status, 400);
    const t03 = (await api("/api/models/leap-t03")).data;
    const ref = await api(`/api/compare/counter?own=${t03.versions[0].id}&rival=${songPro.versionId}`);
    assert.strictEqual(ref.status, 400);
    assert.match(ref.data.error, /não é vendido no Brasil/);
    assert.strictEqual((await api(`/api/compare/counter?own=${b10.versionId}&rival=${songPro.versionId}&discount=999999`)).status, 400);
});

test("assistente monta contraproposta sem IA, lendo oferta e desconto da pergunta", async () => {
    const r = await api("/api/assistant", { method: "POST", body: {
        question: "O cliente recebeu proposta de 170 mil no Song Pro e acha melhor que o B10 Ultra-Híbrido. Monte uma contraproposta, posso dar 5 mil de desconto"
    } });
    assert.strictEqual(r.data.mode, "auto");
    assert.match(r.data.answer, /Como rebater: Leapmotor B10 Ultra-Híbrido x BYD Song Pro GS Flex/);
    assert.match(r.data.answer, /R\$\s?170\.000/);
    assert.match(r.data.answer, /R\$\s?5\.000 de desconto/);
    assert.match(r.data.answer, /Roteiro/);
});

test("proposta compara o preço com a oferta que o cliente recebeu", async () => {
    const precos = (await api("/api/market/prices")).data;
    const b10 = precos.find(v => /B10 Ultra/.test(v.version));
    const songPro = precos.find(v => /Song Pro/.test(v.version));
    const gerar = competitorPrice => api("/api/proposals", { method: "POST", body: { versionId: b10.versionId, clientName: "Ana", price: b10.price - 5000, competitorVersionId: songPro.versionId, competitorPrice } });
    assert.ok((await gerar()).data.proposta.comparativo.vantagens.some(v => v.startsWith("Preço")), "contra a tabela do rival, o nosso é mais barato");
    assert.ok(!(await gerar(170000)).data.proposta.comparativo.vantagens.some(v => v.startsWith("Preço")), "contra a oferta de 170 mil, não diz que é mais barato");
    assert.match((await gerar(b10.price + 10010)).data.proposta.comparativo.vantagens[0], /R\$\s?15\.010 a menos/);
});

// Clientes (cadastro leve: nome e WhatsApp)
// Login guardado: o limite de tentativas de login vale por IP
const sessoes = {};
const tokenDe = async (email, password = "cypher123") => (sessoes[email] ||= (await entrar(email, password)).data.token);

test("vendedor cadastra cliente com nome e WhatsApp; telefone repetido é recusado; outro vendedor não vê", async () => {
    const vend = await tokenDe("vendedor@cypher.local");
    const meta = (await como(vend, "/api/crm/meta")).data;
    assert.strictEqual(meta.gestor, false);

    const r = await como(vend, "/api/customers", { method: "POST", body: { name: "Carla Souza", phone: "(11) 98888-1111" } });
    assert.strictEqual(r.status, 201);
    const d = (await como(vend, `/api/customers/${r.data.id}`)).data;
    assert.strictEqual(d.phone, "11988881111");
    assert.deepStrictEqual(d.proposals, []);
    assert.strictEqual(d.opportunities, undefined, "sem funil");
    assert.strictEqual((await como(vend, "/api/customers", { method: "POST", body: { phone: "11911110000" } })).status, 400, "nome obrigatório");

    // Lista com busca por nome e por telefone
    assert.ok((await como(vend, "/api/customers?q=carla")).data.some(c => c.id === r.data.id));
    assert.ok((await como(vend, "/api/customers?q=8888-1111")).data.some(c => c.id === r.data.id));
    assert.strictEqual((await como(vend, "/api/customers?q=zzz")).data.length, 0);

    // Telefone repetido (com +55) é recusado
    const dup = await como(vend, "/api/customers", { method: "POST", body: { name: "Carla", phone: "+55 11 98888-1111" } });
    assert.strictEqual(dup.status, 409);
    assert.strictEqual(dup.data.existente, r.data.id);

    // Edita nome e telefone
    const e = await como(vend, `/api/customers/${r.data.id}`, { method: "PUT", body: { name: "Carla S. Souza", phone: "11988882222" } });
    assert.strictEqual(e.data.name, "Carla S. Souza");
    assert.strictEqual(e.data.phone, "11988882222");

    // Outro vendedor não enxerga; o admin enxerga
    await api("/api/admin/users", { method: "POST", body: { name: "Beto Vendas", email: "beto@cypher.local", password: "senhaforte123", role: "VENDEDOR" } });
    const outro = await entrar("beto@cypher.local", "senhaforte123");
    assert.strictEqual((await como(outro.data.token, `/api/customers/${r.data.id}`)).status, 404);
    assert.strictEqual((await como(outro.data.token, "/api/customers")).data.length, 0);
    const dupOutro = await como(outro.data.token, "/api/customers", { method: "POST", body: { name: "Carla", phone: "11988882222" } });
    assert.strictEqual(dupOutro.status, 409);
    assert.strictEqual(dupOutro.data.existente, undefined, "não revela o id do cliente de outro vendedor");
    assert.strictEqual((await api(`/api/customers/${r.data.id}`)).status, 200);
    assert.ok((await api("/api/customers")).data.some(c => c.id === r.data.id), "gestor vê todos");
});

test("simulação do cliente: vincula, conta a abertura só do cliente, interesse e cancelamento", async () => {
    const vend = await tokenDe("vendedor@cypher.local");
    const c = (await como(vend, "/api/customers", { method: "POST", body: { name: "Diego Lima", phone: "21977776666" } })).data;
    const versao = (await como(vend, "/api/models/leap-b10")).data.versions[0];
    const p = await como(vend, "/api/proposals", { method: "POST", body: { versionId: versao.id, clientName: "Diego Lima", clientPhone: "21977776666", customerId: c.id } });
    assert.strictEqual(p.status, 201);
    assert.strictEqual(p.data.customerId, c.id);

    let d = (await como(vend, `/api/customers/${c.id}`)).data;
    assert.strictEqual(d.proposals.length, 1);
    assert.strictEqual(d.proposals[0].token, undefined, "o token não vai para a tela");
    assert.match(d.proposals[0].url, /^\/simulacao\.html\?c=[\w-]{12}$/, "link curto para o WhatsApp");
    const curto = d.proposals[0].url.split("c=")[1];
    assert.strictEqual((await api(`/api/public/proposals/${curto}`, { auth: false })).data.cliente.nome, "Diego Lima");
    assert.strictEqual((await api("/api/public/proposals/AAAAAAAAAAAA", { auth: false })).status, 404);

    // Vendedor logado abrindo o link não conta; o cliente (sem login) conta
    await como(vend, `/api/public/proposals/${encodeURIComponent(p.data.token)}`);
    await api(`/api/public/proposals/${encodeURIComponent(p.data.token)}`, { auth: false });
    d = (await como(vend, `/api/customers/${c.id}`)).data;
    assert.strictEqual(d.proposals[0].viewCount, 2, "abertura pelo link curto e pelo token contam; a do vendedor não");
    const item = (await como(vend, "/api/customers?q=diego")).data[0];
    assert.strictEqual(item.simulations, 1);
    assert.strictEqual(item.lastSimulation.viewCount, 2);

    // Cliente clica em "Tenho interesse"
    const i = await api(`/api/public/proposals/${encodeURIComponent(p.data.token)}/interesse`, { method: "POST", body: {}, auth: false });
    assert.strictEqual(i.data.situacao, "INTERESSE");
    d = (await como(vend, `/api/customers/${c.id}`)).data;
    assert.strictEqual(d.proposals[0].status, "INTERESSE");

    // Cancelada: o link para de abrir
    await como(vend, `/api/proposals/${d.proposals[0].id}`, { method: "PATCH", body: { status: "CANCELADA" } });
    assert.strictEqual((await api(`/api/public/proposals/${encodeURIComponent(p.data.token)}`, { auth: false })).status, 410);
});

test("simulação gerada sem cliente cadastra o cliente sozinha (e reaproveita pelo telefone)", async () => {
    const vend = await tokenDe("vendedor@cypher.local");
    const versao = (await como(vend, "/api/models/leap-c10")).data.versions[0];
    const a = await como(vend, "/api/proposals", { method: "POST", body: { versionId: versao.id, clientName: "Elisa Prado", clientPhone: "31966665555" } });
    assert.ok(a.data.customerId && a.data.novoCliente);
    const b = await como(vend, "/api/proposals", { method: "POST", body: { versionId: versao.id, clientName: "Elisa", clientPhone: "(31) 96666-5555" } });
    assert.strictEqual(b.data.customerId, a.data.customerId);
    assert.strictEqual(b.data.novoCliente, false);
    const lista = (await como(vend, "/api/customers?q=elisa")).data;
    assert.strictEqual(lista.length, 1);
    assert.strictEqual(lista[0].simulations, 2);
});

test("assunto da ficha sem citar carro responde para a nossa linha toda", async () => {
    const r = await api("/api/assistant", { method: "POST", body: { question: "Garantia da bateria" } });
    assert.strictEqual(r.data.mode, "auto");
    assert.match(r.data.answer, /B10/);
    assert.match(r.data.answer, /C10/);
    assert.match(r.data.answer, /8 anos/);
    assert.ok(!/T03/.test(r.data.answer), "modelo só de referência fica fora");
});

test("perguntas sem resposta: guarda o que o Cypher não soube, junta repetidas e só o gestor vê", async () => {
    const perguntar = (q, tk) => (tk ? como(tk, "/api/assistant", { method: "POST", body: { question: q } }) : api("/api/assistant", { method: "POST", body: { question: q } }));
    const vend = await tokenDe("vendedor@cypher.local");
    assert.strictEqual((await perguntar("Qual a música favorita do gerente da loja?", vend)).data.mode, "base");
    await perguntar("qual a musica favorita do GERENTE da loja", vend);
    await perguntar("bom dia", vend); // cumprimento não entra
    assert.match((await perguntar("Tem engate de reboque no C10?", vend)).data.answer, /Não achei/); // item fora da ficha também entra
    await perguntar("Autonomia do C10", vend); // respondida não entra
    await new Promise(r => setTimeout(r, 50));
    assert.strictEqual((await como(vend, "/api/perguntas-sem-resposta")).status, 403);
    const lista = (await api("/api/perguntas-sem-resposta")).data;
    const q = lista.find(x => /favorita do gerente/i.test(x.text));
    assert.ok(q, "a pergunta foi guardada");
    assert.strictEqual(q.count, 2, "repetida vira uma linha só");
    assert.ok(!lista.some(x => /bom dia|autonomia do c10/i.test(x.text)));
    assert.ok(lista.some(x => /engate de reboque/i.test(x.text)));
    // Outra loja não vê
    assert.ok(!(await api("/api/perguntas-sem-resposta", { loja: OJ })).data.some(x => x.id === q.id));
    // Ignorar tira da lista de abertas
    await api(`/api/perguntas-sem-resposta/${q.id}`, { method: "PATCH", body: { status: "IGNORADA" } });
    assert.ok(!(await api("/api/perguntas-sem-resposta")).data.some(x => x.id === q.id));
    assert.ok((await api("/api/perguntas-sem-resposta?status=IGNORADA")).data.some(x => x.id === q.id));
    assert.strictEqual((await api(`/api/perguntas-sem-resposta/${q.id}`, { method: "PATCH", body: { status: "X" } })).status, 400);

    // Responder pelo cadastro (dúvida frequente): o Assistente passa a usar a resposta
    const c10 = (await api("/api/models/leap-c10")).data;
    const faq = await api("/api/admin/arguments", { method: "POST", body: {
        modelId: c10.id, store: "leapmotor", type: "FAQ", title: "Tem engate de reboque no C10?", tags: "engate, reboque",
        body: "O C10 não sai de fábrica com engate; a concessionária instala o engate homologado como acessório.", status: "ESTIMADO"
    } });
    assert.strictEqual(faq.status, 201);
    const depois = (await perguntar("Tem engate de reboque no C10?", vend)).data.answer;
    assert.match(depois, /engate homologado/);
});

test("explicador rápido: lista de termos e o Assistente responde 'o que é X?'", async () => {
    const termos = (await api("/api/glossario")).data;
    assert.ok(termos.length >= 20 && termos.every(t => t.termo && t.explicacao && t.cliente));
    // Conta própria (o limite de perguntas por minuto é por usuário)
    await api("/api/admin/users", { method: "POST", body: { name: "Teste Glossario", email: "glossario@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = await tokenDe("glossario@cypher.local");
    const perguntar = body => como(tk, "/api/assistant", { method: "POST", body });
    const r = (await perguntar({ question: "O que é REEV?" })).data;
    assert.strictEqual(r.mode, "auto");
    assert.match(r.answer, /REEV/);
    assert.match(r.answer, /Como falar com o cliente:/);
    assert.match((await perguntar({ question: "o que significa wltp" })).data.answer, /europeu/);
    const c = (await perguntar({ question: "o que é esse V2L?", para: "cliente", nome: "Let Souza" })).data;
    assert.strictEqual(c.mode, "cliente");
    assert.match(c.answer, /^Opa, Let!/);
    // Pergunta de ficha continua indo para a ficha
    assert.match((await perguntar({ question: "Autonomia do C10" })).data.answer, /111 km/);
});

test("novidades: o que mudou no Mercado e nas Condições desde a última visita", async () => {
    const vazio = (await api("/api/novidades")).data;
    assert.strictEqual(vazio.total, 0, "sem datas, nada é novo");
    const antigo = (await api("/api/novidades?mercado=2020-01-01&condicoes=2020-01-01")).data;
    assert.ok(antigo.mercado.length > 0 && antigo.condicoes.length > 0);
    assert.ok(antigo.mercado.every(x => x.titulo && x.quando));
    const futuro = new Date(Date.now() + 3 * 86400000).toISOString();
    assert.strictEqual((await api(`/api/novidades?mercado=${futuro}&condicoes=${futuro}`)).data.total, 0);
});

test("funil, agenda e painel de vendas saíram", async () => {
    for (const rota of ["/api/crm/funil", "/api/agenda", "/api/dashboard"]) assert.strictEqual((await api(rota)).status, 404, rota);
});

test("gerente passa o cliente para outro vendedor; vendedor não pode", async () => {
    const vend = await tokenDe("vendedor@cypher.local");
    const c = (await como(vend, "/api/customers", { method: "POST", body: { name: "Gabi Torres" } })).data;
    const meta = (await api("/api/crm/meta")).data;
    const beto = meta.vendedores.find(v => v.name === "Beto Vendas");
    assert.strictEqual((await como(vend, `/api/customers/${c.id}`, { method: "PUT", body: { ownerId: beto.id } })).status, 403);
    assert.strictEqual((await api(`/api/customers/${c.id}`, { method: "PUT", body: { ownerId: beto.id } })).status, 200);
    assert.strictEqual((await como(vend, `/api/customers/${c.id}`)).status, 404);
    const betoTk = await tokenDe("beto@cypher.local", "senhaforte123");
    assert.ok((await como(betoTk, "/api/customers")).data.some(x => x.id === c.id));
});

// Prova do guia de vendas
test("banco de perguntas: 8 por tema, ids únicos e uma resposta certa em cada", () => {
    const { PERGUNTAS } = require("../src/modules/training/perguntas");
    const { TEMAS } = require("../src/modules/training/training.service");
    for (const t of TEMAS.filter(t => t !== "produto")) assert.strictEqual(PERGUNTAS.filter(p => p.tema === t).length, 8, `tema ${t}`);
    assert.strictEqual(new Set(PERGUNTAS.map(p => p.id)).size, PERGUNTAS.length);
    for (const p of PERGUNTAS) {
        assert.ok(p.erradas.length >= 1 && !p.erradas.includes(p.certa), p.id);
        assert.ok(p.explicacao, p.id);
    }
});

test("mini-teste: 5 perguntas sem gabarito, correção na hora, resposta não pode ser trocada", async () => {
    const tk = await tokenDe("vendedor@cypher.local");
    const { PERGUNTAS } = require("../src/modules/training/perguntas");
    const q = (await como(tk, "/api/treino/iniciar", { method: "POST", body: { tema: "testdrive" } })).data;
    assert.strictEqual(q.perguntas.length, 5);
    assert.ok(q.perguntas.every(p => p.tema === "testdrive" && p.certa === undefined && p.explicacao === undefined));

    // Acerta todas (procurando a alternativa certa no banco), menos a primeira
    for (const p of q.perguntas) {
        const certa = p.opcoes.indexOf(PERGUNTAS.find(x => x.texto === p.texto).certa);
        const opcao = p.n === 0 ? (certa + 1) % p.opcoes.length : certa;
        const r = (await como(tk, "/api/treino/responder", { method: "POST", body: { sessao: q.sessao, n: p.n, opcao } })).data;
        assert.strictEqual(r.correta, p.n !== 0);
        assert.ok(r.explicacao);
        if (p.n === 0) {
            const troca = (await como(tk, "/api/treino/responder", { method: "POST", body: { sessao: q.sessao, n: 0, opcao: certa } })).data;
            assert.strictEqual(troca.correta, false, "vale a primeira resposta");
        }
    }
    const f = (await como(tk, "/api/treino/finalizar", { method: "POST", body: { sessao: q.sessao } })).data;
    assert.strictEqual(f.acertos, 4);
    assert.strictEqual(f.aprovado, true);
    assert.strictEqual(f.revisao.filter(x => !x.acertou).length, 1);
    assert.strictEqual((await como(tk, "/api/treino/finalizar", { method: "POST", body: { sessao: q.sessao } })).status, 410, "prova encerrada");

    const pr = (await como(tk, "/api/treino/progresso")).data;
    assert.strictEqual(pr.temas.find(t => t.id === "testdrive").aprovado, true);
    assert.strictEqual(pr.aprovados, 1);
    assert.strictEqual(pr.final.liberada, false);
});

test("prova final: só libera após os 14 mini-testes; 28 perguntas, 2 por tema; 70% dá o selo", async () => {
    const tk = await tokenDe("vendedor@cypher.local");
    const PERGUNTAS = [...require("../src/modules/training/perguntas").PERGUNTAS, ...await require("../src/modules/training/produto").gerar()];
    const { TEMAS } = require("../src/modules/training/training.service");
    assert.strictEqual((await como(tk, "/api/treino/iniciar", { method: "POST", body: { final: true } })).status, 403);

    const fazer = async (body, errar = 0) => {
        const q = (await como(tk, "/api/treino/iniciar", { method: "POST", body })).data;
        for (const p of q.perguntas) {
            const certa = p.opcoes.indexOf(PERGUNTAS.find(x => x.texto === p.texto).certa);
            await como(tk, "/api/treino/responder", { method: "POST", body: { sessao: q.sessao, n: p.n, opcao: p.n < errar ? (certa + 1) % p.opcoes.length : certa } });
        }
        return { q, f: (await como(tk, "/api/treino/finalizar", { method: "POST", body: { sessao: q.sessao } })).data };
    };
    // Reprovar no mini-teste (2 erros) não aprova o tema
    assert.strictEqual((await fazer({ tema: "preparo" }, 2)).f.aprovado, false);
    for (const t of TEMAS) await fazer({ tema: t });

    const { q, f } = await fazer({ final: true }, 9); // 19/28 = 67,9% -> reprovado
    assert.strictEqual(q.perguntas.length, 28);
    for (const t of TEMAS) assert.strictEqual(q.perguntas.filter(p => p.tema === t).length, 2);
    assert.strictEqual(f.aprovado, false);
    const ok = (await fazer({ final: true }, 8)).f; // 20/28 = 71,4%
    assert.strictEqual(ok.aprovado, true);
    assert.strictEqual(ok.novoSelo, true);
    const pr = (await como(tk, "/api/treino/progresso")).data;
    assert.ok(pr.final.aprovado && pr.final.aprovadoEm);
});

test("gerente/admin pode fazer a prova final antes dos mini-testes", async () => {
    const r = await api("/api/treino/iniciar", { method: "POST", body: { final: true } });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.perguntas.length, 28);
});

test("treinamento da equipe: só admin e gerente veem; mostra situação, erros e temas", async () => {
    const vend = await tokenDe("vendedor@cypher.local");
    assert.strictEqual((await como(vend, "/api/treino/equipe")).status, 403);
    const idVend = (await api("/api/admin/users")).data.find(u => u.email === "vendedor@cypher.local").id;
    assert.strictEqual((await como(vend, `/api/treino/equipe/${idVend}`)).status, 403, "vendedor não vê nem o próprio detalhe pela visão do gerente");

    const r = (await api("/api/treino/equipe")).data;
    const v = r.pessoas.find(p => p.id === idVend);
    assert.strictEqual(v.aprovados, 14);
    assert.strictEqual(v.situacao, "CERTIFICADO");
    assert.ok(r.pessoas.some(p => p.situacao === "NAO_COMECOU"), "quem não começou aparece");
    assert.ok(r.maisErradas.length > 0 && r.maisErradas[0].certa && r.maisErradas[0].vezes >= 1);
    assert.strictEqual(r.temas.length, 14);
    assert.ok(r.temas.find(t => t.id === "preparo").reprovadas >= 1);

    const d = (await api(`/api/treino/equipe/${idVend}`)).data;
    assert.strictEqual(d.aprovados, 14);
    assert.ok(d.historico.length >= 15 && d.final.aprovado);
});

// Custo de uso
test("custo de uso: conta do elétrico e do Ultra-Híbrido contra gasolina e etanol", () => {
    const C = require("../src/modules/shared/custo-uso");
    // 1.000 km, 20 kWh/100 km, tudo em casa a R$ 1,00 -> 220 kWh (10% de perdas) = R$ 220; gasolina 10 km/l a R$ 6 = R$ 600
    const r = C.calcular({ kmMes: 1000, consumo: 20, pctCasa: 100, tarifaCasa: 1, precoGasolina: 6, kmlAtual: 10 });
    assert.strictEqual(r.novoMes, 220);
    assert.strictEqual(r.atualMes, 600);
    assert.strictEqual(r.economiaMes, 380);
    assert.strictEqual(r.economiaAno, 4560);
    // Ultra-Híbrido: 50% no gerador a 15 km/l -> 500/15*6 = 200 de gasolina + 110 de energia
    const u = C.calcular({ kmMes: 1000, consumo: 20, reev: true, pctEletrico: 50, kmlGerador: 15, pctCasa: 100, tarifaCasa: 1, precoGasolina: 6, kmlAtual: 10 });
    assert.strictEqual(u.gasolinaGeradorMes, 200);
    assert.strictEqual(u.novoMes, 310);
    // Etanol no carro atual e eletroposto metade das recargas
    const e = C.calcular({ kmMes: 1000, consumo: 20, pctCasa: 50, tarifaCasa: 1, tarifaRua: 2, precoEtanol: 4, combustivel: "ETANOL", kmlAtual: 8 });
    assert.strictEqual(e.novoMes, 330);
    assert.strictEqual(e.atualMes, 500);
});

test("proposta com economia: o servidor recalcula e decide elétrico ou Ultra-Híbrido pela ficha", async () => {
    const precos = (await api("/api/market/prices")).data;
    const uh = precos.find(v => /C10 Ultra/.test(v.version));
    const r = await api("/api/proposals", { method: "POST", body: {
        versionId: uh.versionId, clientName: "Hugo",
        economia: { kmMes: 1500, reev: false, pctEletrico: 80, pctCasa: 90, kmlAtual: 10, combustivel: "GASOLINA" }
    } });
    assert.strictEqual(r.status, 201);
    const eco = r.data.proposta.economia;
    assert.strictEqual(eco.reev, true, "a ficha manda: tem gerador");
    assert.ok(eco.economiaMes > 0 && eco.atualMes > eco.novoMes);
    const aberta = (await api(`/api/public/proposals/${r.data.code}`, { auth: false })).data;
    assert.strictEqual(aberta.economia.economiaMes, eco.economiaMes);
});

test("tema Produto: perguntas geradas da ficha, só da nossa linha vendida no Brasil e com dado oficial", async () => {
    const lista = await require("../src/modules/training/produto").gerar();
    assert.ok(lista.length >= 20);
    assert.ok(lista.every(p => p.tema === "produto" && p.erradas.length >= 1 && !p.erradas.includes(p.certa)));
    assert.ok(!lista.some(p => /T03/.test(p.texto)), "T03 é só referência");
    assert.strictEqual(new Set(lista.map(p => p.id)).size, lista.length, "ids estáveis e únicos");
    const c10 = lista.find(p => p.id === "produto:autonomia_inmetro:leap-c10:C10 Elétrico");
    assert.strictEqual(c10.certa, "338 km");
    const ids = (await require("../src/modules/training/produto").gerar()).map(p => p.id).sort();
    assert.deepStrictEqual(ids, lista.map(p => p.id).sort(), "mesmas perguntas a cada geração");
    const tk = await tokenDe("vendedor@cypher.local");
    const q = (await como(tk, "/api/treino/iniciar", { method: "POST", body: { tema: "produto" } })).data;
    assert.strictEqual(q.perguntas.length, 5);
});

// Lojas (Leapmotor e Omoda | Jaecoo)
const OJ = "omoda-jaecoo";

test("lojas: a marca própria muda com a loja; o ADMIN troca pela aba (X-Loja)", async () => {
    const leap = (await api("/api/models?own=true")).data.map(m => m.slug);
    assert.ok(leap.length && leap.every(s => s.startsWith("leap-")), "sem X-Loja, o ADMIN abre a Leapmotor");
    const oj = (await api("/api/models?own=true", { loja: OJ })).data.map(m => m.slug).sort();
    assert.deepStrictEqual(oj, ["jaecoo-5", "jaecoo-7", "omoda-5", "omoda-7", "omoda-e5"]);
    // Na loja Omoda | Jaecoo, a Leapmotor aparece como concorrente
    const c10 = (await api("/api/models/leap-c10", { loja: OJ })).data;
    assert.strictEqual(c10.brand.own, false);
    // Argumentos: cada loja vê os dela
    const argsOj = (await api("/api/arguments", { loja: OJ })).data;
    assert.ok(argsOj.some(a => /SHS-H/.test(a.title)));
    assert.ok(!argsOj.some(a => /Stellantis/.test(a.title)), "argumento da Leapmotor não aparece na Omoda | Jaecoo");
    assert.ok(!(await api("/api/arguments")).data.some(a => /SHS-H/.test(a.title)));
});

test("lojas: vendedor fica na loja dele, mesmo pedindo outra; clientes não passam de uma loja para a outra", async () => {
    const r = await api("/api/admin/users", { method: "POST", body: { name: "Olga Omoda", email: "olga@cypher.local", password: "senhaforte123", role: "VENDEDOR", store: OJ } });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.store, OJ);
    const olga = (await entrar("olga@cypher.local", "senhaforte123")).data;
    assert.strictEqual(olga.user.store, OJ);

    // Pedir a loja Leapmotor não adianta: continua na dela
    const modelos = (await como(olga.token, "/api/models?own=true", { loja: "leapmotor" })).data.map(m => m.slug);
    assert.ok(modelos.includes("jaecoo-7") && !modelos.includes("leap-c10"));

    // Cliente da Omoda | Jaecoo não aparece na Leapmotor (nem para o ADMIN com a aba da Leapmotor)
    const c = (await como(olga.token, "/api/customers", { method: "POST", body: { name: "Rui Jaecoo", phone: "31955554444" } })).data;
    assert.strictEqual((await api(`/api/customers/${c.id}`)).status, 404);
    assert.strictEqual((await api(`/api/customers/${c.id}`, { loja: OJ })).status, 200);
    assert.ok(!(await api("/api/customers")).data.some(x => x.id === c.id));
    assert.ok((await api("/api/customers", { loja: OJ })).data.some(x => x.id === c.id));
    // Mesmo telefone pode existir nas duas lojas (são clientes de lojas diferentes)
    assert.strictEqual((await api("/api/customers", { method: "POST", body: { name: "Rui na Leap", phone: "31955554444" } })).status, 201);

    // Vendedor da Leapmotor não enxerga o cliente da outra loja
    const vend = await tokenDe("vendedor@cypher.local");
    assert.strictEqual((await como(vend, `/api/customers/${c.id}`)).status, 404);

    // A equipe de cada loja: a Olga só aparece na Omoda | Jaecoo
    const vendedoresLeap = (await api("/api/crm/meta")).data.vendedores.map(v => v.name);
    const vendedoresOj = (await api("/api/crm/meta", { loja: OJ })).data.vendedores.map(v => v.name);
    assert.ok(!vendedoresLeap.includes("Olga Omoda") && vendedoresOj.includes("Olga Omoda"));
    // Gerente não passa cliente para vendedor de outra loja
    const olgaId = (await api("/api/admin/users")).data.find(u => u.email === "olga@cypher.local").id;
    const cLeap = (await api("/api/customers", { method: "POST", body: { name: "Teste Dono", phone: "31911112222" } })).data;
    assert.strictEqual((await api(`/api/customers/${cLeap.id}`, { method: "PUT", body: { ownerId: olgaId } })).status, 400);
});

test("diretor: como gerente, mas troca entre as duas lojas; não mexe em contas", async () => {
    const r = await api("/api/admin/users", { method: "POST", body: { name: "Diana Diretora", email: "diana@cypher.local", password: "senhaforte123", role: "DIRETOR", store: OJ } });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.role, "DIRETOR");
    assert.strictEqual(r.data.store, null, "diretor não tem loja fixa");
    const diana = (await entrar("diana@cypher.local", "senhaforte123")).data.token;

    // Troca de loja pela aba (X-Loja), como o ADMIN
    const leap = (await como(diana, "/api/models?own=true")).data.map(m => m.slug);
    const oj = (await como(diana, "/api/models?own=true", { loja: OJ })).data.map(m => m.slug);
    assert.ok(leap.includes("leap-c10") && !leap.includes("jaecoo-7"));
    assert.ok(oj.includes("jaecoo-7") && !oj.includes("leap-c10"));

    // Faz o que o gerente faz: vê o painel de vendas e a equipe nas duas lojas
    assert.strictEqual((await como(diana, "/api/crm/meta")).data.gestor, true);
    assert.strictEqual((await como(diana, "/api/crm/meta", { loja: OJ })).data.gestor, true);
    assert.ok((await api("/api/crm/meta", { loja: OJ })).data.vendedores.some(v => v.name === "Diana Diretora"));
    assert.ok((await api("/api/crm/meta")).data.vendedores.some(v => v.name === "Diana Diretora"));

    // Mas não cria contas nem troca fotos (só o ADMIN)
    assert.strictEqual((await como(diana, "/api/admin/users")).status, 403);
    assert.strictEqual((await como(diana, "/api/admin/users", { method: "POST", body: { name: "X", email: "x@cypher.local", role: "VENDEDOR" } })).status, 403);

    // Passar de diretor para gerente exige uma loja
    const id = r.data.id;
    const virouGerente = await api(`/api/admin/users/${id}`, { method: "PUT", body: { role: "GERENTE", store: OJ } });
    assert.strictEqual(virouGerente.data.store, OJ);
});

test("lojas: simulação da Omoda | Jaecoo abre com o visual da loja", async () => {
    const precos = (await api("/api/market/prices", { loja: OJ })).data;
    const nossa = precos.find(v => v.own && v.price);
    assert.ok(/^(Omoda|Jaecoo)/.test(nossa.brand));
    const r = await api("/api/proposals", { method: "POST", loja: OJ, body: { versionId: nossa.versionId, clientName: "Paula", price: nossa.price } });
    assert.strictEqual(r.status, 201);
    const publica = await api(`/api/public/proposals/${r.data.code}`, { auth: false });
    assert.strictEqual(publica.data.tema, "oj");
    assert.strictEqual(publica.data.loja, OJ);
    // Na Leapmotor, versão da Omoda não é "nossa marca": não gera simulação
    assert.strictEqual((await api("/api/proposals", { method: "POST", body: { versionId: nossa.versionId, clientName: "X", price: nossa.price } })).status, 400);
});

test("lojas: híbrido pleno na calculadora usa o consumo Inmetro e não tem km no elétrico", () => {
    const CustoUso = require("../src/modules/shared/custo-uso");
    const specs = [
        { key: "bateria_kwh", numeric: 1.83 },
        { key: "motor_combustao", value: "1.5 turbo + elétrico. Híbrido pleno: não carrega na tomada. Tanque de 51 L" },
        { key: "consumo_cidade_kml", numeric: 15.5 }, { key: "consumo_estrada_kml", numeric: 13.7 }
    ];
    const f = CustoUso.sugestaoDaFicha(specs, 1500);
    assert.strictEqual(f.hibridoPleno, true);
    assert.strictEqual(f.pctEletrico, 0);
    assert.strictEqual(f.kmlGerador, 14.7);
});

// Qual combina? e Condições especiais
const ROTINA = { km: "ate50", carga: "casa", estrada: "raro", espaco: "normal" };

test("qual combina: carrega em casa e não viaja indica o 100% elétrico", async () => {
    const r = await api("/api/recomendacao", { method: "POST", body: ROTINA });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.type, "BEV");
    assert.strictEqual(r.data.main.brand, "Leapmotor");
    assert.ok(r.data.reason);
    assert.ok(r.data.otherStore?.item.name, "indica também a outra loja do grupo");
    // Família grande: o maior porta-malas entre os elétricos
    const g = (await api("/api/recomendacao", { method: "POST", body: { ...ROTINA, espaco: "grande" } })).data;
    assert.strictEqual(g.main.slug, "leap-c10");
});

test("qual combina: sem onde carregar nunca indica o 100% elétrico", async () => {
    const sem = { ...ROTINA, carga: "nenhum" };
    const leap = (await api("/api/recomendacao", { method: "POST", body: sem })).data;
    assert.strictEqual(leap.type, "REEV"); // a Leapmotor não tem híbrido comum
    assert.ok([leap.main, ...leap.alternatives].every(v => v.powertrain !== "BEV"));
    const oj = (await api("/api/recomendacao", { method: "POST", body: sem, loja: OJ })).data;
    assert.strictEqual(oj.type, "HEV");
    assert.ok(/^(Omoda|Jaecoo)/.test(oj.main.brand));
    // Viaja toda semana carregando em casa: Ultra-Híbrido
    assert.strictEqual((await api("/api/recomendacao", { method: "POST", body: { ...ROTINA, estrada: "semana" } })).data.type, "REEV");
    // Resposta faltando
    assert.strictEqual((await api("/api/recomendacao", { method: "POST", body: { km: "ate50" } })).status, 400);
});

test("qual combina: perfil salvo no cadastro do cliente", async () => {
    const c = (await api("/api/customers", { method: "POST", body: { name: "Rotina Teste", phone: "11977770001" } })).data;
    const r = await api(`/api/customers/${c.id}/perfil`, { method: "PUT", body: ROTINA });
    assert.strictEqual(r.status, 200);
    const d = (await api(`/api/customers/${c.id}`)).data;
    assert.strictEqual(d.usageProfile.type, "BEV");
    assert.ok(d.usageProfile.suggestion.name.startsWith("Leapmotor"));
    assert.strictEqual((await api("/api/customers?q=rotina")).data[0].suggestion, d.usageProfile.suggestion.name);
    // Versão fora das indicadas é recusada
    assert.strictEqual((await api(`/api/customers/${c.id}/perfil`, { method: "PUT", body: { ...ROTINA, versionId: 999 } })).status, 400);
    // Outro vendedor não mexe no cliente
    const v = (await entrar("vendedor@cypher.local", "cypher123")).data.token;
    assert.strictEqual((await como(v, `/api/customers/${c.id}/perfil`, { method: "PUT", body: ROTINA })).status, 404);
});

test("condições especiais: exemplos da Leapmotor, separados por loja", async () => {
    const r = await api("/api/condicoes");
    assert.strictEqual(r.status, 200);
    assert.ok(r.data.condicoes.length >= 3);
    const pcd = r.data.condicoes.find(c => c.audience === "PCD");
    assert.strictEqual(pcd.vehicle, "Leapmotor B10 Elétrico");
    assert.strictEqual(pcd.confirmed, false);
    assert.ok(pcd.versionId && typeof pcd.listPrice === "number"); // preço de tabela ao lado (um teste acima mudou o preço do B10)
    assert.strictEqual(pcd.discount, pcd.listPrice > pcd.price ? pcd.listPrice - pcd.price : null);
    assert.strictEqual((await api("/api/condicoes", { loja: OJ })).data.condicoes.length, 0);
});

test("condições especiais: gerente cadastra, vendedor só consulta", async () => {
    const nova = { audience: "EMPRESA", modelSlug: "leap-c10", versionName: "C10 Elétrico", price: "199.990", financing: "Taxa reduzida para CNPJ", confirmed: true };
    const r = await api("/api/condicoes", { method: "POST", body: nova });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.price, 199990);
    assert.strictEqual(r.data.store, "leapmotor");
    const e = await api(`/api/condicoes/${r.data.id}`, { method: "PUT", body: { price: 195000, validUntil: "2020-01-01" } });
    assert.strictEqual(e.data.price, 195000);
    assert.strictEqual(e.data.expired, true);
    // Validações
    assert.strictEqual((await api("/api/condicoes", { method: "POST", body: { ...nova, audience: "X" } })).status, 400);
    assert.strictEqual((await api("/api/condicoes", { method: "POST", body: { ...nova, modelSlug: "omoda-e5" } })).status, 400); // modelo da outra loja
    assert.strictEqual((await api("/api/condicoes", { method: "POST", body: { ...nova, versionName: "Não existe" } })).status, 400);
    assert.strictEqual((await api("/api/condicoes", { method: "POST", body: { ...nova, price: "", financing: "" } })).status, 400);
    assert.strictEqual((await api("/api/condicoes", { method: "POST", body: { ...nova, audience: "OUTRO" } })).status, 400); // sem nome
    // Vendedor consulta, mas não cadastra nem exclui
    const v = (await entrar("vendedor@cypher.local", "cypher123")).data.token;
    assert.strictEqual((await como(v, "/api/condicoes")).status, 200);
    assert.strictEqual((await como(v, "/api/condicoes", { method: "POST", body: nova })).status, 403);
    assert.strictEqual((await como(v, `/api/condicoes/${r.data.id}`, { method: "DELETE" })).status, 403);
    // Outra loja não enxerga
    assert.strictEqual((await api(`/api/condicoes/${r.data.id}`, { method: "PUT", loja: OJ, body: { price: 1 } })).status, 404);
    assert.strictEqual((await api(`/api/condicoes/${r.data.id}`, { method: "DELETE" })).status, 204);
    assert.ok((await api("/api/admin/audit")).data.some(a => a.entity === "condicoes" && a.action === "EXCLUIR"));
});

test("copiloto: mensagem pro cliente no tom informal, sem marcadores, só com o que foi perguntado", async () => {
    const r = await api("/api/assistant", { method: "POST", body: { question: "qual a autonomia do B10?", para: "cliente", nome: "Let Souza" } });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.mode, "cliente");
    assert.match(r.data.answer, /Let/);
    assert.match(r.data.answer, /288 km/);
    assert.doesNotMatch(r.data.answer, /test drive|\?$/); // só responde o que foi perguntado
    assert.doesNotMatch(r.data.answer, /•|\*\*|\[\d\]/);
    assert.ok(r.data.sources.length > 0);
    // Vendedor já falou na conversa: não cumprimenta de novo
    const c = await api("/api/assistant", { method: "POST", body: { question: "e o preço?", para: "cliente", nome: "Let", history: [{ role: "user", content: "autonomia do B10?" }, { role: "assistant", content: "288 km" }] } });
    assert.match(c.data.answer, /^O B10/);
    assert.match(c.data.answer, /R\$ [\d.]+/);
    // Só "valeu": fecha com simpatia
    const v = await api("/api/assistant", { method: "POST", body: { question: "valeu!", para: "cliente", nome: "Let" } });
    assert.match(v.data.answer, /Let/);
    // Objeção cadastrada: só a parte que responde o cliente, sem as orientações ao vendedor
    const o = await api("/api/assistant", { method: "POST", body: { question: "pode lavar o carro?", para: "cliente" } });
    assert.strictEqual(o.data.mode, "cliente");
    assert.doesNotMatch(o.data.answer, /Mostre|Explique|Não prometa/);
    // Sem resposta certa: não chuta
    const n = await api("/api/assistant", { method: "POST", body: { question: "vocês aceitam meu carro na troca?", para: "cliente" } });
    assert.strictEqual(n.data.mode, "sem-resposta");
});

test("cortesia: retribui agradecimento, cumprimento e votos, e acompanha o tom formal", async () => {
    await api("/api/admin/users", { method: "POST", body: { name: "Cortesia", email: "cortesia@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = await tokenDe("cortesia@cypher.local");
    const conversa = [{ role: "user", content: "preço do B10?" }, { role: "assistant", content: "182 mil" }];
    const cli = async (question, extra = {}) => (await como(tk, "/api/assistant", { method: "POST", body: { question, para: "cliente", nome: "Let", ...extra } })).data;
    const vend = async question => (await como(tk, "/api/assistant", { method: "POST", body: { question } })).data;

    // Cliente: só cortesia vira resposta pronta, no mesmo assunto
    let r = await cli("Muito obrigado pela atenção, vou pensar e te retorno", { history: conversa });
    assert.strictEqual(r.mode, "cliente");
    assert.match(r.answer, /agrade[cç]o/i);
    assert.match(r.answer, /aguardo/);
    r = await cli("Bom dia, tudo bem?");
    assert.match(r.answer, /^Bom dia, Let!/);
    assert.match(r.answer, /e (com )?voc[eê]\?/i);
    assert.match((await cli("bom fim de semana pra você!", { history: conversa })).answer, /Bom fim de semana pra você também/);
    assert.match((await cli("tchau, até amanhã", { history: conversa })).answer, /Até amanhã/);
    assert.match((await cli("Obrigado, boa noite!", { history: conversa })).answer, /Boa noite/);
    assert.match((await cli("você foi muito atencioso, obrigada", { history: conversa })).answer, /que bom/i);
    // Cortesia + pergunta: retribui e responde
    r = await cli("obrigado! e quanto custa o B10?", { history: conversa });
    assert.match(r.answer, /^(Imagina|Por nada|Eu que agradeço|Tamo junto)/);
    assert.match(r.answer, /R\$ [\d.]+/);
    r = await cli("desculpa a demora! qual a garantia do C10?", { history: conversa });
    assert.match(r.answer, /sem problema/);
    assert.match(r.answer, /garantia/);
    // Formal: espelha o "boa tarde" e tira a gíria
    r = await cli("Boa tarde, gostaria de saber quanto custa o B10, por gentileza.", { nome: "Maria" });
    assert.match(r.answer, /^Boa tarde, Maria!/);
    assert.doesNotMatch(r.answer, /\b(pra|tá|tô|Opa|Bora)\b/);
    r = await cli("Agradeço a atenção.", { history: conversa });
    assert.match(r.answer, /à disposição/);
    assert.doesNotMatch(r.answer, /Tamo junto|me chama/);

    // Vendedor: agradeceu ou cumprimentou o assistente
    r = await vend("obrigado!");
    assert.strictEqual(r.mode, "auto");
    assert.match(r.answer, /De nada|Por nada|Imagina|Tamo junto/);
    assert.match((await vend("bom dia, tudo bem?")).answer, /^Bom dia! Tudo certo/);
    r = await vend("valeu! e o preço do C10?");
    assert.match(r.answer, /^(Por nada|Imagina|De nada)!/);
    assert.match(r.answer, /R\$ [\d.]+/);
});

test("cores e preço na mesma pergunta: responde os dois e avisa quando não há preço por cor", async () => {
    await api("/api/admin/users", { method: "POST", body: { name: "Cores e preço", email: "corespreco@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = await tokenDe("corespreco@cypher.local");
    const vend = async question => (await como(tk, "/api/assistant", { method: "POST", body: { question } })).data;
    let r = await vend("quantas cores tem o c10 e quanto custa cada?");
    assert.match(r.answer, /Verde Boreal/);
    assert.match(r.answer, /R\$\s214\.990/);
    assert.ok(r.answer.indexOf("Verde Boreal") < r.answer.search(/R\$\s214\.990/)); // na ordem da pergunta
    assert.match(r.answer, /Preço por cor: a base não tem/);
    r = await vend("quanto custa o C10 e quais cores tem?");
    assert.ok(r.answer.search(/R\$\s214\.990/) < r.answer.indexOf("Verde Boreal"));
    assert.doesNotMatch(r.answer, /Preço por cor/); // não perguntou preço de cada cor
    // Cliente: cores (sem as internas, que ninguém pediu) e preço; o aviso vai só para o vendedor
    const c = (await como(tk, "/api/assistant", { method: "POST", body: { question: "quantas cores tem o c10 e quanto custa cada?", para: "cliente", history: [{ role: "assistant", content: "oi" }] } })).data;
    assert.match(c.answer, /5 cores/);
    assert.match(c.answer, /R\$\s214\.990/);
    assert.doesNotMatch(c.answer, /por dentro/);
    assert.match(c.aviso, /preço por cor/);
});

test("perguntas comuns de cliente: versões, Ultra-Híbrido, cor, assunto certo da base e 'não achei' em vez de chute", async () => {
    await api("/api/admin/users", { method: "POST", body: { name: "Banco de perguntas", email: "banco@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = await tokenDe("banco@cypher.local");
    const vend = async question => (await como(tk, "/api/assistant", { method: "POST", body: { question } })).data;
    const cli = async question => (await como(tk, "/api/assistant", { method: "POST", body: { question, para: "cliente", history: [{ role: "assistant", content: "oi" }] } })).data;

    // Preço por cor sem citar carro
    let r = await vend("as cores mudam o valor do carro?");
    assert.match(r.answer, /preço é por versão/);
    // "Quantos km faz com uma carga" é autonomia (não custo de recarga nem capacidade de carga)
    r = await cli("quantos km o b10 faz com uma carga?");
    assert.match(r.answer, /288 km/);
    assert.doesNotMatch(r.answer, /R\$|kg/);
    assert.match((await vend("quanto tempo demora pra carregar o c10?")).answer, /30% a 80%/);
    // Diferença entre as versões do mesmo carro, na ordem da pergunta
    r = await vend("qual a diferença entre o c10 elétrico e o ultra híbrido?");
    assert.match(r.answer, /C10 Elétrico x C10 Ultra-Híbrido/);
    r = await cli("qual a diferença entre o c10 elétrico e o ultra híbrido?");
    assert.match(r.answer, /100% na bateria/);
    assert.doesNotMatch(r.answer, /entre-eixos/);
    // Ultra-Híbrido
    assert.match((await cli("o c10 ultra híbrido precisa de tomada?")).answer, /Não precisa|Precisa não/);
    assert.match((await vend("o que acontece se a bateria do híbrido acabar?")).answer, /Continua andando/);
    // "Preciso esperar a bateria acabar?" vale para qualquer elétrico (não é a do híbrido)
    assert.match((await cli("preciso esperar a bateria acabar pra carregar?")).answer, /efeito memória/);
    // Cor específica
    assert.match((await cli("tem o c10 na cor verde?")).answer, /Tem sim! O C10 vem no Verde Boreal/);
    assert.match((await vend("tem b10 roxo?")).answer, /Roxo Aurora \(só na versão Elétrico\)/);
    // Argumento do mesmo assunto, mesmo com "carro elétrico" na pergunta
    assert.match((await vend("pode lavar carro elétrico?")).answer, /Pode lavar/);
    assert.match((await cli("pode passar em alagamento com carro elétrico?")).answer, /trecho raso/);
    // O motor que move as rodas não é o aro
    assert.doesNotMatch((await cli("o motor a gasolina do c10 move as rodas?")).answer, /aro/);
    // Sem a informação: diz que não achou, não manda o resumo do carro nem argumento de outro assunto
    r = await vend("a revisão do b10 é cara?");
    assert.match(r.answer, /^Não achei isso na ficha/);
    assert.strictEqual((await cli("cabe cadeirinha no b10?")).mode, "sem-resposta");
    assert.strictEqual((await vend("carro elétrico precisa respeitar rodízio em sp?")).mode, "base");
});

test("copiloto entende abreviação, nome escrito diferente e duas perguntas na mesma mensagem", async () => {
    const pergunta = async question => (await api("/api/assistant", { method: "POST", body: { question, para: "cliente", history: [{ role: "assistant", content: "Oi!" }] } })).data;
    const duas = await pergunta("Quantos cavalos e qual a autonomia do Jaecoo 5");
    assert.match(duas.answer, /224 cv/);
    assert.match(duas.answer, /km\/l/);
    assert.match((await pergunta("qnto custa o jaeco 5")).answer, /Jaecoo 5 começa em R\$/);
    assert.match((await pergunta("o b 10 eletrico anda qnts km")).answer, /288 km/);
    assert.match((await pergunta("quanto de porta mala tem o omda 5")).answer, /Omoda 5 tem porta-malas/);
    assert.match((await pergunta("c10 ou b10 qual o mais espaçoso")).answer, /porta-malas/);
    assert.match((await pergunta("o C10 é 4x4?")).answer, /não é 4x4/);
    // O Assistente também responde direto (antes devolvia o resumo do carro)
    const vend4x4 = (await api("/api/assistant", { method: "POST", body: { question: "o C10 é 4x4?" } })).data.answer;
    assert.match(vend4x4, /não é 4x4: tem tração traseira/);
});

test("campo novo na ficha (nome livre) e itens novos: o Assistente e o Copiloto acham pelo nome", async () => {
    const c10 = (await api("/api/models/leap-c10")).data;
    const v = c10.versions[0];
    assert.strictEqual((await api("/api/admin/specs", { method: "POST", body: { versionId: v.id, key: "extra:  garantia  de pintura ", value: "5 anos contra corrosão", status: "OFICIAL" } })).status, 201);
    assert.strictEqual((await api("/api/admin/specs", { method: "POST", body: { versionId: v.id, key: "lugares", value: "5", numeric: 5, status: "OFICIAL" } })).status, 201);
    assert.strictEqual((await api("/api/admin/specs", { method: "POST", body: { versionId: v.id, key: "inventado", value: "x" } })).status, 400);
    const ficha = (await api("/api/models/leap-c10")).data.versions[0].specs;
    assert.ok(ficha.some(s => s.key === "extra:Garantia de pintura" && s.label === "Garantia de pintura"));
    // Conta própria para as perguntas (o limite de perguntas por minuto é por usuário)
    await api("/api/admin/users", { method: "POST", body: { name: "Teste Ficha", email: "ficha@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = (await api("/api/auth/login", { method: "POST", body: { email: "ficha@cypher.local", password: "cypher123" }, auth: false })).data.token;
    const cli = q => como(tk, "/api/assistant", { method: "POST", body: { question: q, para: "cliente", history: [{ role: "assistant", content: "oi" }] } });
    const pintura = (await cli("o C10 Elétrico tem garantia de pintura?")).data.answer;
    assert.match(pintura, /garantia de pintura: 5 anos/);
    assert.doesNotMatch(pintura, /bateria/);
    assert.match((await cli("quantos lugares tem o C10 Elétrico?")).data.answer, /5 lugares/);
    assert.match((await como(tk, "/api/assistant", { method: "POST", body: { question: "garantia de pintura do C10 Elétrico" } })).data.answer, /garantia de pintura: 5 anos/i);
});

test("acabamento: cores, cor interna, pneus e o que muda de uma versão para outra", async () => {
    await api("/api/admin/users", { method: "POST", body: { name: "Teste Cores", email: "cores@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = (await api("/api/auth/login", { method: "POST", body: { email: "cores@cypher.local", password: "cypher123" }, auth: false })).data.token;
    const cli = async q => (await como(tk, "/api/assistant", { method: "POST", body: { question: q, para: "cliente", history: [{ role: "assistant", content: "oi" }] } })).data.answer;
    assert.match(await cli("quais as cores do jaecoo 5?"), /4 cores: Branco Arctic/);
    assert.match(await cli("qual a cor interna do b10 ultra hibrido?"), /cinza-claro/);
    // "E5" sozinho já é o Omoda E5; sem versão, diz o pneu de cada uma
    const pneu = await cli("qual o pneu do e5?");
    assert.match(pneu, /215\/60 R17 na versão Elite; na versão Prestige, 215\/55 R18/);
    // Com a versão na pergunta, responde só dela
    const som = await cli("como é o som do omoda 7 prestige?");
    assert.match(som, /12 alto-falantes/);
    assert.doesNotMatch(som, /8 alto-falantes/);
    const vend = (await como(tk, "/api/assistant", { method: "POST", body: { question: "qual o pneu do e5 prestige?" } })).data.answer;
    assert.match(vend, /215\/55 R18/);
    assert.doesNotMatch(vend, /215\/60/);
});

test("busca na ficha: 'tem X?', perguntas sobre a loja toda, nome grudado e comparação de um assunto só", async () => {
    await api("/api/admin/users", { method: "POST", body: { name: "Teste Busca", email: "busca@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = (await api("/api/auth/login", { method: "POST", body: { email: "busca@cypher.local", password: "cypher123" }, auth: false })).data.token;
    const cli = async q => (await como(tk, "/api/assistant", { method: "POST", body: { question: q, para: "cliente", history: [{ role: "assistant", content: "oi" }] } })).data;
    const vend = async q => (await como(tk, "/api/assistant", { method: "POST", body: { question: q } })).data.answer;

    // "jaecoo7" grudado e autonomia com elétrico e total separados
    const aut = (await cli("qual carro tem mais altonomia c10 ou jaecoo7")).answer;
    assert.match(aut, /Só no elétrico, o C10 roda mais/);
    assert.match(aut, /Jaecoo 7.* vai mais longe: até 1\.200 km/);
    const autVend = await vend("qual carro tem mais autonomia c10 ou jaecoo 7");
    assert.match(autVend, /\*\*No total, com o motor a gasolina\*\*/);
    assert.doesNotMatch(autVend, /Onde o/); // não é a comparação geral

    // "Tem X?" acha o item dentro dos itens de série / ADAS / conectividade
    assert.match((await cli("o B10 tem câmera 360?")).answer, /Tem sim! O B10 vem com câmera 360/);
    assert.match((await cli("C10 tem porta-malas elétrico?")).answer, /tampa traseira motorizada/);
    // Não está na ficha: o Copiloto não chuta e o Assistente avisa (nada de responder sobre recarga da bateria)
    assert.strictEqual((await cli("C10 tem carregador por indução?")).mode, "sem-resposta");
    const inducao = await vend("C10 tem carregador por indução?");
    assert.match(inducao, /Não achei isso na ficha/);
    assert.doesNotMatch(inducao, /recarga rápida/);

    // Loja toda, sem citar carro (só os modelos da loja, concorrente não entra)
    const loja = await vend("qual carro tem mais autonomia?");
    assert.match(loja, /Mais autonomia na loja/);
    assert.match(loja, /C10 Elétrico/);
    assert.doesNotMatch(loja, /BYD|Jaecoo/);
    assert.match((await cli("qual o mais barato da loja?")).answer, /O mais em conta é o B10/);
    assert.match(await vend("qual tem banco ventilado?"), /Na ficha da loja, têm isso:[\s\S]*C10/);

    // Comparação de um assunto só
    const malas = await vend("qual tem mais porta-malas, B10 ou C10?");
    assert.match(malas, /porta-malas: \d+ L contra \d+ L/);
    assert.doesNotMatch(malas, /Onde o/);
});

test("preço por cor cadastrado na ficha: o Assistente e o Copiloto usam, sem o aviso de que falta", async () => {
    const b10 = (await api("/api/models/leap-b10")).data;
    for (const v of b10.versions) {
        assert.strictEqual((await api("/api/admin/specs", { method: "POST", body: { versionId: v.id, key: "preco_cores", value: "Sólidas sem custo; metálicas + R$ 2.500", status: "OFICIAL" } })).status, 201);
    }
    await api("/api/admin/users", { method: "POST", body: { name: "Preço por cor", email: "precocor@cypher.local", password: "cypher123", role: "VENDEDOR" } });
    const tk = await tokenDe("precocor@cypher.local");
    const vend = (await como(tk, "/api/assistant", { method: "POST", body: { question: "quantas cores tem o b10 e quanto custa cada?" } })).data;
    assert.match(vend.answer, /metálicas \+ R\$ 2\.500/);
    assert.doesNotMatch(vend.answer, /a base não tem diferença de preço por cor/);
    const cli = (await como(tk, "/api/assistant", { method: "POST", body: { question: "quantas cores tem o b10 e quanto custa cada?", para: "cliente", history: [{ role: "assistant", content: "oi" }] } })).data;
    assert.match(cli.answer, /pintura: sólidas sem custo; metálicas \+ R\$ 2\.500/);
    assert.ok(!cli.aviso || !/preço por cor/.test(cli.aviso));
});

test("Copiloto com mensagens seguidas juntas e tomada/bateria conforme a motorização (nas duas lojas)", async () => {
    await api("/api/admin/users", { method: "POST", body: { name: "Diretor Copiloto", email: "diretorcopiloto@cypher.local", password: "cypher123", role: "DIRETOR" } });
    const tk = await tokenDe("diretorcopiloto@cypher.local");
    const cli = async (question, loja) => (await como(tk, "/api/assistant", { method: "POST", loja, body: { question, para: "cliente", nome: "Let", history: [{ role: "assistant", content: "oi" }] } })).data.answer;
    // "oi" / "quanto tá o B10?" / "e a autonomia" juntas: responde preço e autonomia
    let r = await cli("oi. quanto tá o B10? e a autonomia");
    assert.match(r, /R\$\s[\d.]+/);
    assert.match(r, /288 km/);
    // Cor + preço
    r = await cli("bom dia. tem o c10 verde? quanto custa?");
    assert.match(r, /Verde Boreal\. Ele começa em R\$/);
    // Plug-in, híbrido pleno e elétrico (Omoda | Jaecoo), com o nome da marca na frente
    assert.match(await cli("o jaecoo 7 precisa de tomada?", "omoda-jaecoo"), /híbrido plug-in, então roda normal só com gasolina/);
    assert.match(await cli("o omoda 5 precisa carregar na tomada?", "omoda-jaecoo"), /híbrido pleno/);
    assert.match(await cli("o que acontece se a bateria do omoda e5 acabar?", "omoda-jaecoo"), /100% elétrico, aí precisa recarregar/);
    assert.match(await cli("tem jaecoo 5 azul?", "omoda-jaecoo"), /^Tem sim! O Jaecoo 5 vem no Azul Gaia\.$/);
});

test("Omoda | Jaecoo: estrada de terra, pós-venda, garantia da marca, câmera 360 e nomes com a marca", async () => {
    await api("/api/admin/users", { method: "POST", body: { name: "Diretor OJ", email: "diretoroj@cypher.local", password: "cypher123", role: "DIRETOR" } });
    const tk = await tokenDe("diretoroj@cypher.local");
    const perguntar = async (question, para) => (await como(tk, "/api/assistant", { method: "POST", loja: "omoda-jaecoo", body: { question, para, history: [{ role: "assistant", content: "oi" }] } })).data.answer;
    assert.match(await perguntar("o jaecoo 7 aguenta estrada de terra?", "cliente"), /altura do solo/);
    assert.match(await perguntar("omoda é chinesa? tem pós-venda?"), /pós-venda/i);
    assert.match(await perguntar("qual a garantia da omoda?", "cliente"), /^Os carros da Omoda têm \d+ anos de garantia, e a bateria tem \d+ anos\.$/);
    assert.match(await perguntar("o omoda e5 tem câmera 360?", "cliente"), /câmera 540°\.$/);
    assert.match(await perguntar("jaecoo 5 ou omoda 5, qual vale mais a pena?"), /o Jaecoo 5 SHS-H \w+ ganha em/);
});
