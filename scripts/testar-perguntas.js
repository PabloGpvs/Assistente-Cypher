// Banco de perguntas: passa cada pergunta de tests/banco-perguntas.txt pelo Assistente (resposta pro vendedor)
// e pelo Copiloto (mensagem pro cliente) e compara com a rodada anterior, para ver o que melhorou ou piorou
// depois de mexer nas regras ou na base. Não usa a IA paga.
//
//   npm run testar-perguntas                -> base de exemplo do sistema (sempre igual: bom para comparar)
//   npm run testar-perguntas -- --banco     -> o seu banco (.env), com o que a equipe cadastrou
//   npm run testar-perguntas -- --tudo      -> mostra todas as respostas, não só o que mudou
//
// O resultado fica em tests/banco-perguntas.resultado.json (ou .banco.json com --banco).

const fs = require("fs");
const path = require("path");
const os = require("os");

const args = process.argv.slice(2);
const usarBanco = args.includes("--banco");
const tudo = args.includes("--tudo");
if (usarBanco) require("dotenv").config();
else delete process.env.DATABASE_URL;
delete process.env.ANTHROPIC_API_KEY; // só as respostas grátis
process.env.PHOTOS_DIR ||= fs.mkdtempSync(path.join(os.tmpdir(), "cypher-perguntas-"));

const { comLoja } = require("../src/modules/shared/lojas");
const assistente = require("../src/modules/assistant/assistant.service");

const ARQUIVO = path.join(__dirname, "../tests/banco-perguntas.txt");
const RESULTADO = path.join(__dirname, `../tests/banco-perguntas.resultado${usarBanco ? ".banco" : ""}.json`);

// Frases variadas ("Opa!", "Fala!") saem sempre iguais, para a comparação mostrar só mudança de verdade
function sorteioFixo(semente) {
    let s = semente % 2147483646 || 1;
    Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const hash = t => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const situacao = r => {
    if (!r || !r.answer || r.mode === "sem-resposta") return "sem resposta";
    if (r.mode === "base") return "sem resposta";
    if (r.naoAchou || /^Não achei isso|^\*\*Na base, o preço é por versão/.test(r.answer)) return "não está na base";
    return "respondida";
};
const curto = (t, n = 220) => String(t || "").replace(/\s*\[\d+\]/g, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim().slice(0, n);

async function perguntar(linha) {
    const oj = /^oj:\s*/i.test(linha);
    const question = linha.replace(/^oj:\s*/i, "");
    const loja = oj ? "omoda-jaecoo" : "leapmotor";
    const rodar = async corpo => {
        sorteioFixo(hash(question + corpo.para));
        try { return await comLoja(loja, () => assistente.ask({ question, ...corpo })); }
        catch (erro) { return { mode: "erro", answer: `ERRO: ${erro.message}` }; }
    };
    const v = await rodar({ para: undefined, history: [] });
    const c = await rodar({ para: "cliente", nome: "Let", history: [{ role: "assistant", content: "oi" }] });
    return {
        pergunta: linha,
        vendedor: { situacao: v.mode === "erro" ? "erro" : situacao(v), resposta: curto(v.answer, 600) },
        cliente: { situacao: c.mode === "erro" ? "erro" : situacao(c), resposta: curto(c.answer, 600), aviso: c.aviso || null }
    };
}

(async () => {
    const linhas = fs.readFileSync(ARQUIVO, "utf8").split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith("#"));
    const anterior = fs.existsSync(RESULTADO) ? JSON.parse(fs.readFileSync(RESULTADO, "utf8")) : null;
    const antes = new Map((anterior?.perguntas || []).map(p => [p.pergunta, p]));
    const log = console.log;
    console.log = console.error = () => {}; // silencia avisos internos durante a rodada
    const agora = [];
    for (const l of linhas) agora.push(await perguntar(l));
    console.log = log;

    const ORDEM = { "erro": 0, "sem resposta": 1, "não está na base": 2, "respondida": 3 };
    const conta = lado => agora.reduce((t, p) => ((t[p[lado].situacao] = (t[p[lado].situacao] || 0) + 1), t), {});
    const melhorou = [], piorou = [], mudou = [], novas = [];
    for (const p of agora) {
        const a = antes.get(p.pergunta);
        if (!a) { novas.push(p); continue; }
        for (const lado of ["vendedor", "cliente"]) {
            const [x, y] = [a[lado], p[lado]];
            if (ORDEM[y.situacao] > ORDEM[x.situacao]) melhorou.push({ p, lado, x, y });
            else if (ORDEM[y.situacao] < ORDEM[x.situacao]) piorou.push({ p, lado, x, y });
            else if (x.resposta !== y.resposta) mudou.push({ p, lado, x, y });
        }
    }

    const titulo = t => log(`\n=== ${t} ===`);
    const mostrar = ({ p, lado, x, y }) => {
        log(`\n• ${p.pergunta}  [${lado === "vendedor" ? "Assistente" : "Copiloto"}]`);
        if (x) log(`  antes (${x.situacao}): ${curto(x.resposta)}`);
        log(`  agora (${y.situacao}): ${curto(y.resposta)}`);
    };
    log(`\nBanco de perguntas: ${agora.length} perguntas (${usarBanco ? "seu banco" : "base de exemplo"})`);
    const resumo = lado => Object.entries(conta(lado)).sort((a, b) => ORDEM[b[0]] - ORDEM[a[0]]).map(([k, n]) => `${n} ${k}`).join(", ");
    log(`Assistente (vendedor): ${resumo("vendedor")}`);
    log(`Copiloto (cliente):    ${resumo("cliente")}`);

    if (!anterior) log("\nPrimeira rodada: guardei o resultado para comparar nas próximas.");
    else {
        if (piorou.length) { titulo(`PIOROU (${piorou.length})`); piorou.forEach(mostrar); }
        if (melhorou.length) { titulo(`MELHOROU (${melhorou.length})`); melhorou.forEach(mostrar); }
        if (mudou.length) { titulo(`RESPOSTA MUDOU (${mudou.length})`); mudou.forEach(mostrar); }
        if (novas.length) { titulo(`PERGUNTAS NOVAS (${novas.length})`); novas.forEach(p => ["vendedor", "cliente"].forEach(lado => mostrar({ p, lado, y: p[lado] }))); }
        if (!piorou.length && !melhorou.length && !mudou.length && !novas.length) log("\nNada mudou desde a rodada anterior.");
    }
    if (tudo) { titulo("TODAS AS RESPOSTAS"); agora.forEach(p => ["vendedor", "cliente"].forEach(lado => mostrar({ p, lado, y: p[lado] }))); }
    const semResposta = agora.filter(p => p.cliente.situacao !== "respondida" && p.vendedor.situacao !== "respondida").map(p => p.pergunta);
    if (semResposta.length) log(`\nSem resposta nos dois (cadastre em Cadastros ou ensine uma regra nova):\n${semResposta.map(q => `  - ${q}`).join("\n")}`);

    fs.writeFileSync(RESULTADO, JSON.stringify({ rodada: new Date().toISOString(), perguntas: agora }, null, 2));
    log(`\nResultado guardado em ${path.relative(process.cwd(), RESULTADO)}\n`);
    process.exit(piorou.some(x => x.y.situacao === "erro") ? 1 : 0);
})();
