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

async function api(path, { method = "GET", body, auth = true } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: r.status === 204 ? null : await r.json() };
}

test.before(async () => {
    server = app.listen(0);
    base = `http://localhost:${server.address().port}`;
    const r = await api("/api/auth/login", { method: "POST", body: { email: "admin@cypher.local", password: "cypher123" }, auth: false });
    token = r.data.token;
    globalThis.tokenAdmin = token;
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

// ------------------------------------------------------------ contas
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

test("cadastro pela tela de login cria VENDEDOR já logado", async () => {
    const r = await api("/api/auth/register", { method: "POST", auth: false, body: { name: "Novo Vendedor", email: "novo@cypher.local", password: "Novo12345", role: "ADMIN" } });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.user.role, "VENDEDOR");
    assert.ok(r.data.token);
    const dup = await api("/api/auth/register", { method: "POST", auth: false, body: { name: "Outro", email: "novo@cypher.local", password: "Novo12345" } });
    assert.strictEqual(dup.status, 409);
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

// ---------- Proposta para o cliente ----------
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
    assert.ok(r.data.url.startsWith("/proposta.html?t="));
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

// ---------- Base de fichas ----------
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
    assert.deepStrictEqual(plugin, ["byd-song-plus", "byd-song-pro"]);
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

// ---------- Contraproposta ----------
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
    assert.match(r.data.answer, /Contraproposta: Leapmotor B10 Ultra-Híbrido x BYD Song Pro GS Flex/);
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
    assert.match((await gerar(190000)).data.proposta.comparativo.vantagens[0], /R\$\s?15\.010 a menos/);
});
