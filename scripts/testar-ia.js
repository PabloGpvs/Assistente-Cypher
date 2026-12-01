// Confere se a IA está configurada e respondendo. Uso: npm run testar-ia
require("dotenv").config();

(async () => {
    if (!process.env.ANTHROPIC_API_KEY) {
        console.log("\n✗ ANTHROPIC_API_KEY está vazia no .env.");
        console.log("  1. Crie uma chave em https://console.anthropic.com (menu API Keys).");
        console.log("  2. No .env, deixe a linha assim: ANTHROPIC_API_KEY=sk-ant-...");
        console.log("  3. Rode de novo: npm run testar-ia\n");
        process.exit(1);
    }

    const { chamarIA, MODEL } = require("../src/modules/assistant/assistant.service");
    console.log(`\nTestando a IA (modelo ${MODEL})...`);
    try {
        const inicio = Date.now();
        const r = await chamarIA({
            model: MODEL, max_tokens: 30,
            messages: [{ role: "user", content: "Responda só com: Cypher pronto." }]
        });
        const texto = (r.content || []).filter(b => b.type === "text").map(b => b.text).join(" ").trim();
        console.log(`✓ IA respondendo em ${((Date.now() - inicio) / 1000).toFixed(1)} s: "${texto}"`);
        console.log("  Reinicie o servidor (npm run dev) para o assistente usar a IA.\n");
    } catch (erro) {
        console.log(`✗ ${erro.message}\n`);
        process.exit(1);
    }
})();
