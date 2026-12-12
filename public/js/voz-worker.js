// Reconhecimento de voz no próprio computador (plano B da busca por voz), num worker para não travar a tela.
// Usa o Whisper (OpenAI, código aberto) pelo Transformers.js: roda no navegador, sem servidor e sem custo.
// Na primeira vez baixa o modelo (~80 MB); depois o navegador guarda e funciona na hora.
import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js";

env.allowLocalModels = false;
const MODELO = "Xenova/whisper-base";
let ouvinte = null;

function carregar() {
    ouvinte ||= pipeline("automatic-speech-recognition", MODELO, {
        dtype: "q8",
        device: "wasm",
        progress_callback: p => {
            if (p.status === "progress" && p.total) self.postMessage({ tipo: "progresso", arquivo: p.file, carregado: p.loaded, total: p.total });
        }
    }).catch(erro => { ouvinte = null; throw erro; });
    return ouvinte;
}

self.onmessage = async ({ data }) => {
    try {
        if (data.tipo === "carregar") {
            await carregar();
            self.postMessage({ tipo: "pronto" });
        } else if (data.tipo === "transcrever") {
            const asr = await carregar();
            const r = await asr(data.audio, { language: "portuguese", task: "transcribe", chunk_length_s: 30 });
            self.postMessage({ tipo: "texto", id: data.id, texto: String(r?.text || "").trim() });
        }
    } catch (erro) {
        self.postMessage({ tipo: "erro", id: data.id, mensagem: erro?.message || String(erro) });
    }
};
