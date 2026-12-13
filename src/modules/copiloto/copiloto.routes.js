// Download da extensão "Cypher Copiloto para WhatsApp" (pasta extensao-whatsapp) num .zip.
// O zip leva um config.json com o endereço deste servidor: ao entrar pela extensão, o campo
// "Endereço do Cypher" já vem preenchido. Montado na hora, sem dependência (arquivos sem compressão).

const express = require("express");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const PASTA = path.join(__dirname, "../../../extensao-whatsapp");
// Arquivos soltos na raiz do zip: o "Extrair tudo" do Windows já cria a pasta cypher-copiloto
// (com uma pasta dentro do zip, ficava cypher-copiloto\cypher-copiloto e o Chrome não achava o manifest)
const RAIZ_ZIP = "";

// CRC-32 (o mesmo do formato ZIP)
const TABELA = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
function crc32(buf) {
    let c = 0xffffffff;
    for (const b of buf) c = TABELA[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function zip(arquivos) {
    const agora = new Date();
    const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1);
    const data = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
    const locais = [];
    const centrais = [];
    let posicao = 0;
    for (const { nome, dados } of arquivos) {
        const nomeBuf = Buffer.from(nome, "utf8");
        const crc = crc32(dados);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
        local.writeUInt16LE(hora, 10); local.writeUInt16LE(data, 12); local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(dados.length, 18); local.writeUInt32LE(dados.length, 22); local.writeUInt16LE(nomeBuf.length, 26); local.writeUInt16LE(0, 28);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(0, 10); central.writeUInt16LE(hora, 12); central.writeUInt16LE(data, 14); central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(dados.length, 20); central.writeUInt32LE(dados.length, 24); central.writeUInt16LE(nomeBuf.length, 28);
        central.writeUInt32LE(posicao, 42);
        locais.push(local, nomeBuf, dados);
        centrais.push(central, nomeBuf);
        posicao += local.length + nomeBuf.length + dados.length;
    }
    const tamanhoCentral = centrais.reduce((s, b) => s + b.length, 0);
    const fim = Buffer.alloc(22);
    fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(arquivos.length, 8); fim.writeUInt16LE(arquivos.length, 10);
    fim.writeUInt32LE(tamanhoCentral, 12); fim.writeUInt32LE(posicao, 16);
    return Buffer.concat([...locais, ...centrais, fim]);
}

router.get("/downloads/cypher-copiloto.zip", (req, res, next) => {
    try {
        const servidor = `${req.protocol}://${req.get("host")}`;
        const arquivos = fs.readdirSync(PASTA, { withFileTypes: true })
            .filter(d => d.isFile() && d.name !== "config.json")
            .map(d => ({ nome: RAIZ_ZIP + d.name, dados: fs.readFileSync(path.join(PASTA, d.name)) }));
        arquivos.push({ nome: `${RAIZ_ZIP}config.json`, dados: Buffer.from(JSON.stringify({ servidor }, null, 2)) });
        const conteudo = zip(arquivos);
        res.set({ "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="cypher-copiloto.zip"', "Cache-Control": "no-store" });
        res.send(conteudo);
    } catch (erro) { next(erro); }
});

// Versão mais nova do Copiloto (a do manifest da pasta extensao-whatsapp). Pública e sem dados:
// o painel do WhatsApp compara com a versão instalada e avisa quando há uma nova.
let versaoGuardada = null;
router.get("/api/copiloto/versao", (req, res, next) => {
    try {
        versaoGuardada ||= JSON.parse(fs.readFileSync(path.join(PASTA, "manifest.json"), "utf8")).version;
        res.set("Cache-Control", "no-cache");
        res.json({ versao: versaoGuardada, baixar: "/downloads/cypher-copiloto.zip", comoAtualizar: "/instalar-copiloto.html#atualizar" });
    } catch (erro) { next(erro); }
});

module.exports = router;
