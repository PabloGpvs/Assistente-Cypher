// Cartão para o WhatsApp: uma imagem pronta (1080 x 1350) com o carro, o preço e os números principais,
// ou com o comparativo nosso carro x concorrente. Desenhada no próprio navegador (canvas), nas cores da loja.
// No celular abre o "Compartilhar" (dá para escolher o WhatsApp); no computador baixa o arquivo.
// Depende de js/app.js e js/ui.js.

const Cartao = (() => {
    const L = 1080, A = 1350;
    const FONTE = '"Montserrat", "Raleway", "Segoe UI", system-ui, sans-serif';
    const TEMAS = {
        leap: { fundo1: "#12472d", fundo2: "#081c12", destaque: "#cdd975", tinta: "#ffffff", tinta2: "rgba(255,255,255,.72)", painel: "rgba(255,255,255,.07)", linha: "rgba(205,217,117,.35)", fotoFundo: "#eef2ec", nomeLoja: "Leapmotor" },
        oj: { fundo1: "#2b2d2d", fundo2: "#0b0c0c", destaque: "#6acba3", tinta: "#ffffff", tinta2: "rgba(255,255,255,.7)", painel: "rgba(255,255,255,.07)", linha: "rgba(255,255,255,.22)", fotoFundo: "#eceeee", nomeLoja: "Omoda | Jaecoo" }
    };
    const tema = () => (Lojas.atual() === "omoda-jaecoo" ? TEMAS.oj : TEMAS.leap);

    // Símbolo da Cypher em roxo (o mesmo da simulação)
    const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4c4ff"/><stop offset="1" stop-color="#8a5cf0"/></linearGradient></defs><polygon points="54.52,21.90 54.52,15.50 32.00,2.50 9.48,15.50 9.48,41.50 32.00,54.50 54.52,41.50 54.52,35.10 46.20,35.10 46.20,36.70 32.00,44.90 17.80,36.70 17.80,20.30 32.00,12.10 46.20,20.30 46.20,21.90" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-linejoin="round" stroke-linecap="round"><polygon points="32.00,14.60 18.37,38.20 45.63,38.20" stroke-width="2.4"/><path d="M23.6 29 Q32 22.2 40.4 29 Q32 35.8 23.6 29 Z" stroke-width="2.1"/><path d="M21.19 35.4 H42.81" stroke-width="1.8"/></g><circle cx="32" cy="29" r="3.2" fill="#fff"/><path d="M24.5 53 L24.5 62 L32 57.5 Z M39.5 53 L39.5 62 L32 57.5 Z" fill="#fff"/><rect x="30" y="55.4" width="4" height="4.2" rx="1" fill="#b79cff"/></svg>`;

    const carregar = src => new Promise(resolve => {
        if (!src) return resolve(null);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
    });
    const svgUrl = svg => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.includes("xmlns") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
    // Foto de capa do modelo; sem foto, a silhueta do carro na cor dele
    const imagemDo = m => carregar(m.photo || svgUrl(App.silhueta(m.bodyType, m.color || "#14452f")));

    function retangulo(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }
    // Imagem cobrindo a área (foto) ou contida (silhueta)
    function desenharImagem(ctx, img, x, y, w, h, cobrir) {
        if (!img) return;
        const iw = img.naturalWidth || img.width || 290, ih = img.naturalHeight || img.height || 110;
        const esc = cobrir ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih) * 0.86;
        const dw = iw * esc, dh = ih * esc;
        ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }
    function texto(ctx, t, x, y, { tam = 40, peso = 700, cor = "#fff", alinhar = "left", max } = {}) {
        ctx.font = `${peso} ${tam}px ${FONTE}`;
        ctx.fillStyle = cor;
        ctx.textAlign = alinhar;
        ctx.textBaseline = "alphabetic";
        let s = String(t ?? "");
        if (max) while (s.length > 3 && ctx.measureText(s).width > max) s = s.slice(0, -2).trimEnd() + "…";
        ctx.fillText(s, x, y);
        return ctx.measureText(s).width;
    }
    // Quebra em linhas que cabem na largura
    function linhas(ctx, t, max, tam, peso = 500) {
        ctx.font = `${peso} ${tam}px ${FONTE}`;
        const saida = [];
        let atual = "";
        for (const p of String(t).split(/\s+/)) {
            const teste = atual ? `${atual} ${p}` : p;
            if (ctx.measureText(teste).width > max && atual) { saida.push(atual); atual = p; } else atual = teste;
        }
        if (atual) saida.push(atual);
        return saida;
    }

    async function base(t) {
        await document.fonts?.ready;
        const c = document.createElement("canvas");
        c.width = L; c.height = A;
        const ctx = c.getContext("2d");
        const g = ctx.createLinearGradient(0, 0, L, A);
        g.addColorStop(0, t.fundo1); g.addColorStop(1, t.fundo2);
        ctx.fillStyle = g; ctx.fillRect(0, 0, L, A);
        // Cabeçalho: símbolo da Cypher, nome e loja
        const logo = await carregar(svgUrl(LOGO));
        if (logo) ctx.drawImage(logo, 60, 52, 84, 84);
        texto(ctx, "CYPHER", 162, 104, { tam: 40, peso: 800 });
        texto(ctx, t.nomeLoja.toUpperCase(), 164, 136, { tam: 20, peso: 700, cor: t.destaque });
        return { c, ctx };
    }

    function rodape(ctx, t) {
        const usuario = App.usuario();
        const zap = (() => { try { return localStorage.getItem("cypher:meuWhatsapp") || ""; } catch { return ""; } })();
        ctx.fillStyle = t.linha; ctx.fillRect(60, A - 128, L - 120, 2);
        texto(ctx, usuario?.name ? `Fale com ${usuario.name.split(" ")[0]}` : "Fale com o seu consultor", 60, A - 74, { tam: 30, peso: 700 });
        if (zap) texto(ctx, `WhatsApp ${zap}`, L - 60, A - 74, { tam: 28, peso: 600, cor: t.destaque, alinhar: "right" });
        texto(ctx, "Imagens ilustrativas. Valores e condições sujeitos a confirmação na loja.", 60, A - 36, { tam: 18, peso: 500, cor: t.tinta2 });
    }

    // dados: { marca, modelo, versao, preco, precoOficial, numeros: [{ valor, unidade, rotulo }], m: { photo, bodyType, color } }
    async function desenharCarro(d) {
        const t = tema();
        const { c, ctx } = await base(t);
        // Foto
        const fy = 180, fh = 560;
        ctx.save(); retangulo(ctx, 60, fy, L - 120, fh, 36); ctx.clip();
        ctx.fillStyle = t.fotoFundo; ctx.fillRect(60, fy, L - 120, fh);
        desenharImagem(ctx, await imagemDo(d.m), 60, fy, L - 120, fh, Boolean(d.m.photo));
        ctx.restore();
        // Nome
        texto(ctx, `${d.marca}`.toUpperCase(), 60, fy + fh + 66, { tam: 24, peso: 800, cor: t.destaque });
        texto(ctx, d.modelo, 60, fy + fh + 136, { tam: 70, peso: 800, max: L - 120 });
        texto(ctx, d.versao, 60, fy + fh + 182, { tam: 30, peso: 500, cor: t.tinta2, max: L - 120 });
        // Números
        const nums = d.numeros.filter(x => x && x.valor != null).slice(0, 3);
        const ny = fy + fh + 218, nh = 128, gap = 18, nw = (L - 120 - gap * (nums.length - 1)) / Math.max(nums.length, 1);
        nums.forEach((x, i) => {
            const nx = 60 + i * (nw + gap);
            retangulo(ctx, nx, ny, nw, nh, 22); ctx.fillStyle = t.painel; ctx.fill();
            ctx.fillStyle = t.destaque; ctx.fillRect(nx, ny + 24, 5, nh - 48);
            const w = texto(ctx, x.valor, nx + 30, ny + 66, { tam: 48, peso: 800 });
            texto(ctx, ` ${x.unidade || ""}`, nx + 30 + w, ny + 66, { tam: 24, peso: 600, cor: t.tinta2 });
            texto(ctx, x.rotulo, nx + 30, ny + 104, { tam: 21, peso: 500, cor: t.tinta2, max: nw - 50 });
        });
        // Preço
        if (d.preco) {
            const py = ny + nh + 34;
            retangulo(ctx, 60, py, L - 120, 104, 26); ctx.fillStyle = t.destaque; ctx.fill();
            texto(ctx, d.precoOficial ? "A PARTIR DE" : "A PARTIR DE (A CONFIRMAR)", 96, py + 44, { tam: 20, peso: 800, cor: t.fundo2 });
            texto(ctx, App.moeda(d.preco), L - 96, py + 72, { tam: 58, peso: 800, cor: t.fundo2, alinhar: "right" });
        }
        rodape(ctx, t);
        return c;
    }

    // Comparativo: cols do /api/compare (o nosso primeiro), vantagens: frases curtas do nosso carro
    async function desenharComparativo(nosso, rival, vantagens) {
        const t = tema();
        const { c, ctx } = await base(t);
        const fy = 180, fh = 330, fw = (L - 120 - 24) / 2;
        for (const [i, col] of [nosso, rival].entries()) {
            const fx = 60 + i * (fw + 24);
            ctx.save(); retangulo(ctx, fx, fy, fw, fh, 30); ctx.clip();
            ctx.fillStyle = t.fotoFundo; ctx.fillRect(fx, fy, fw, fh);
            desenharImagem(ctx, await imagemDo(col), fx, fy, fw, fh, Boolean(col.photo));
            ctx.restore();
            texto(ctx, col.brand.toUpperCase(), fx, fy + fh + 50, { tam: 20, peso: 800, cor: i ? t.tinta2 : t.destaque });
            texto(ctx, col.versionName, fx, fy + fh + 96, { tam: 36, peso: 800, max: fw, cor: i ? t.tinta2 : t.tinta });
            if (col.price) texto(ctx, App.moeda(col.price), fx, fy + fh + 140, { tam: 32, peso: 700, cor: i ? t.tinta2 : t.destaque });
        }
        // "x" no meio
        retangulo(ctx, L / 2 - 34, fy + fh / 2 - 34, 68, 68, 34); ctx.fillStyle = t.destaque; ctx.fill();
        texto(ctx, "x", L / 2, fy + fh / 2 + 14, { tam: 40, peso: 800, cor: t.fundo2, alinhar: "center" });
        // Vantagens do nosso
        let y = fy + fh + 214;
        texto(ctx, `ONDE O ${nosso.versionName.toUpperCase()} LEVA VANTAGEM`, 60, y, { tam: 22, peso: 800, cor: t.destaque, max: L - 120 });
        y += 26;
        for (const v of vantagens.slice(0, 5)) {
            const ls = linhas(ctx, v, L - 200, 28).slice(0, 2);
            const h = 32 + ls.length * 36;
            if (y + h > A - 150) break;
            retangulo(ctx, 60, y, L - 120, h, 18); ctx.fillStyle = t.painel; ctx.fill();
            retangulo(ctx, 84, y + h / 2 - 15, 30, 30, 15); ctx.fillStyle = t.destaque; ctx.fill();
            ctx.strokeStyle = t.fundo2; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
            ctx.beginPath(); ctx.moveTo(92, y + h / 2); ctx.lineTo(97, y + h / 2 + 6); ctx.lineTo(107, y + h / 2 - 6); ctx.stroke();
            ls.forEach((l, i) => texto(ctx, l, 134, y + 46 + i * 36, { tam: 28, peso: 500 }));
            y += h + 12;
        }
        rodape(ctx, t);
        return c;
    }

    // Copiar a imagem (para colar direto na conversa do WhatsApp com Ctrl + V), Compartilhar (celular)
    // ou Baixar. Copiar precisa do endereço https (ou localhost) e de um navegador com área de transferência de imagem.
    const podeCopiar = () => Boolean(window.isSecureContext && navigator.clipboard?.write && window.ClipboardItem);
    const celular = () => matchMedia("(pointer: coarse)").matches;

    async function copiar(blobPromessa) {
        try {
            // A promessa dentro do ClipboardItem mantém o clique válido no Safari
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blobPromessa })]);
        } catch (erro) {
            if (erro?.name === "NotAllowedError") throw erro;
            await navigator.clipboard.write([new ClipboardItem({ "image/png": await blobPromessa })]);
        }
    }

    async function compartilhar(blob, nome, legenda) {
        const arquivo = new File([blob], `${nome}.png`, { type: "image/png" });
        if (!navigator.canShare?.({ files: [arquivo] })) return false;
        try { await navigator.share({ files: [arquivo], text: legenda }); }
        catch (erro) { if (erro.name !== "AbortError") return false; }
        return true;
    }

    function baixar(blob, nome) {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), { href: url, download: `${nome}.png` });
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        UI.sucesso("Imagem baixada. É só anexar na conversa do WhatsApp.");
    }

    // Janela com a prévia e os botões
    async function mostrar(canvas, nome, legenda) {
        const blobPromessa = new Promise((ok, falha) => canvas.toBlob(b => b ? ok(b) : falha(new Error("Não consegui montar a imagem.")), "image/png"));
        const copia = podeCopiar();
        const compartilha = celular() && Boolean(navigator.canShare);
        const principal = compartilha ? "compartilhar" : copia ? "copiar" : "baixar";
        const botao = (acao, rotulo, classe) => `<button type="button" class="btn ${classe}" data-acao="${acao}">${rotulo}</button>`;
        const fundo = document.createElement("div");
        fundo.className = "modal-fundo";
        fundo.innerHTML = `<div class="modal cartao-modal" role="dialog" aria-modal="true" aria-label="Cartão para o WhatsApp">
            <p class="eyebrow">Cartão para o WhatsApp</p>
            <div class="cartao-previa"></div>
            <p class="cartao-dica">${principal === "copiar"
                ? "Clique em <strong>Copiar imagem</strong>, abra a conversa no WhatsApp e cole com <strong>Ctrl + V</strong>."
                : principal === "compartilhar" ? "Toque em <strong>Compartilhar</strong> e escolha o WhatsApp." : "Baixe a imagem e anexe na conversa do WhatsApp."}</p>
            <div class="modal-acoes">
                <button type="button" class="btn btn-ghost" data-fechar>Fechar</button>
                ${principal !== "baixar" ? botao("baixar", "Baixar", "btn-ghost") : ""}
                ${compartilha && copia ? botao("copiar", "Copiar", "") : ""}
                ${botao(principal, { copiar: "Copiar imagem", compartilhar: "Compartilhar", baixar: "Baixar imagem" }[principal], "btn-primario")}
            </div></div>`;
        const img = new Image();
        img.src = canvas.toDataURL("image/png");
        img.alt = "Prévia do cartão";
        fundo.querySelector(".cartao-previa").appendChild(img);
        document.body.appendChild(fundo);
        const fechar = () => fundo.remove();
        fundo.addEventListener("click", async ev => {
            if (ev.target === fundo || ev.target.closest("[data-fechar]")) return fechar();
            const acao = ev.target.closest("[data-acao]")?.dataset.acao;
            if (!acao) return;
            try {
                if (acao === "copiar") {
                    await copiar(blobPromessa);
                    UI.sucesso(celular() ? "Imagem copiada. Na conversa do WhatsApp, segure na caixa de mensagem e toque em Colar."
                        : "Imagem copiada. Abra a conversa no WhatsApp e cole com Ctrl + V.");
                    const b = ev.target.closest("[data-acao]");
                    b.textContent = "Copiada ✓";
                    setTimeout(() => { b.textContent = b.classList.contains("btn-primario") ? "Copiar imagem" : "Copiar"; }, 2500);
                    return;
                }
                const blob = await blobPromessa;
                if (acao === "compartilhar" && await compartilhar(blob, nome, legenda)) return;
                baixar(blob, nome);
            } catch (erro) {
                if (acao === "copiar") {
                    UI.erro("O navegador não deixou copiar a imagem. Use Baixar e anexe na conversa.");
                } else UI.erro(erro);
            }
        });
        // Teclado: Ctrl + C com a janela aberta também copia
        if (copia) fundo.addEventListener("keydown", ev => {
            if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "c") fundo.querySelector('[data-acao="copiar"]')?.click();
        });
        fundo.querySelector(`[data-acao="${principal}"]`)?.focus();
    }

    const arquivo = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();

    async function carro(d) {
        try {
            UI.info("Montando o cartão…");
            const c = await desenharCarro(d);
            await mostrar(c, arquivo(`${d.marca} ${d.versao}`), `${d.marca} ${d.versao}${d.preco ? ` a partir de ${App.moeda(d.preco)}` : ""}`);
        } catch (erro) { UI.erro(erro); }
    }

    async function comparativo(nosso, rival, vantagens) {
        try {
            UI.info("Montando o cartão…");
            const c = await desenharComparativo(nosso, rival, vantagens);
            await mostrar(c, arquivo(`${nosso.versionName} x ${rival.versionName}`), `${nosso.brand} ${nosso.versionName} x ${rival.brand} ${rival.versionName}`);
        } catch (erro) { UI.erro(erro); }
    }

    return { carro, comparativo, desenharCarro, desenharComparativo };
})();
