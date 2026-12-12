// Cypher Copiloto: cartão do carro em imagem (1080 x 1350), o mesmo do site (ficha do modelo),
// desenhado aqui no navegador (canvas), nas cores da loja. Usado pelo botão de imagem do painel.

const CartaoCopiloto = (() => {
    const L = 1080, A = 1350;
    const FONTE = '"Montserrat", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
    // Uma paleta por tema (os mesmos do site e do Copiloto). sobreDestaque: cor legível em cima do destaque;
    // precoFundo/precoTinta: a faixa do preço. O símbolo da Cypher fica sempre roxo.
    const TEMAS = {
        // Leapmotor
        carbono: { fundo1: "#1d211f", fundo2: "#0a0b0b", destaque: "#cdd975", sobreDestaque: "#0a0b0b", tinta: "#ffffff", tinta2: "rgba(255,255,255,.72)", painel: "rgba(255,255,255,.06)", linha: "rgba(205,217,117,.35)", fotoFundo: "#eef2ec", precoFundo: "#cdd975", precoTinta: "#0a0b0b" },
        escuro: { fundo1: "#12472d", fundo2: "#081c12", destaque: "#cdd975", sobreDestaque: "#081c12", tinta: "#ffffff", tinta2: "rgba(255,255,255,.72)", painel: "rgba(255,255,255,.07)", linha: "rgba(205,217,117,.35)", fotoFundo: "#eef2ec", precoFundo: "#cdd975", precoTinta: "#081c12" },
        claro: { logoTinta: "#2b1a63", fundo1: "#ffffff", fundo2: "#e6ede1", destaque: "#14452f", sobreDestaque: "#ffffff", tinta: "#1b2a21", tinta2: "#56635a", painel: "rgba(20,69,47,.06)", linha: "rgba(20,69,47,.2)", fotoFundo: "#f2f5ef", precoFundo: "#cdd975", precoTinta: "#14452f" },
        limao: { logoTinta: "#2b1a63", fundo1: "#dbe495", fundo2: "#b9c95a", destaque: "#14452f", sobreDestaque: "#cdd975", tinta: "#14452f", tinta2: "rgba(20,69,47,.75)", painel: "rgba(255,255,255,.38)", linha: "rgba(20,69,47,.3)", fotoFundo: "#f6f8ea", precoFundo: "#14452f", precoTinta: "#cdd975" },
        bronze: { logoTinta: "#2b1a63", fundo1: "#fbf8f2", fundo2: "#e9dfca", destaque: "#8a733f", sobreDestaque: "#ffffff", tinta: "#1f2a22", tinta2: "#5e5543", painel: "rgba(138,115,63,.08)", linha: "rgba(138,115,63,.3)", fotoFundo: "#ffffff", precoFundo: "#14452f", precoTinta: "#e3cf9f" },
        // Omoda | Jaecoo (Menta: escuro com o menta da marca; Prata: prata escovado; nos dois, o preço na pílula menta do site)
        grafite: { fundo1: "#2b2d2d", fundo2: "#0b0c0c", destaque: "#f4f4f4", sobreDestaque: "#0b0c0c", tinta: "#ffffff", tinta2: "rgba(255,255,255,.7)", painel: "rgba(255,255,255,.07)", linha: "rgba(255,255,255,.22)", fotoFundo: "#eceeee", precoFundo: "#f4f4f4", precoTinta: "#0b0c0c" },
        prata: { logoTinta: "#2b1a63", fundo1: "#fbfcfc", fundo2: "#cfd4d8", destaque: "#121314", sobreDestaque: "#ffffff", tinta: "#121314", tinta2: "#55595b", painel: "rgba(255,255,255,.55)", linha: "rgba(0,0,0,.14)", fotoFundo: "#ffffff", precoFundo: "#34cc9d", precoTinta: "#000000" },
        vermelho: { fundo1: "#b0121c", fundo2: "#0d0607", destaque: "#ffffff", sobreDestaque: "#b0121c", tinta: "#ffffff", tinta2: "rgba(255,255,255,.75)", painel: "rgba(255,255,255,.08)", linha: "rgba(255,255,255,.25)", fotoFundo: "#f4eeee", precoFundo: "#e0262f", precoTinta: "#ffffff" },
        azul: { fundo1: "#2a4f8f", fundo2: "#05080f", destaque: "#8fb0ec", sobreDestaque: "#05080f", tinta: "#ffffff", tinta2: "rgba(255,255,255,.72)", painel: "rgba(255,255,255,.07)", linha: "rgba(143,176,236,.35)", fotoFundo: "#eef1f6", precoFundo: "#2c5aa8", precoTinta: "#ffffff" },
        menta: { logoTinta: "#2b1a63", faixa: true, faixaTinta: "#ffffff", faixaDestaque: "#6acba3", fundo1: "#f7f8f8", fundo2: "#e2e6e4", destaque: "#1f8a63", sobreDestaque: "#ffffff", tinta: "#0d0e0e", tinta2: "#55595b", painel: "rgba(0,0,0,.045)", linha: "rgba(31,138,99,.3)", fotoFundo: "#ffffff", precoFundo: "#34cc9d", precoTinta: "#000000" }
    };
    const NOME_LOJA = { leapmotor: "Leapmotor", "omoda-jaecoo": "Omoda | Jaecoo" };
    const PADRAO = { leapmotor: "escuro", "omoda-jaecoo": "grafite" };
    let T = TEMAS.escuro; // tema do cartão que está sendo desenhado (cor padrão dos textos)

    // Símbolo da Cypher em roxo (o mesmo da simulação e do cartão do site)
    const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4c4ff"/><stop offset="1" stop-color="#8a5cf0"/></linearGradient></defs><polygon points="54.52,21.90 54.52,15.50 32.00,2.50 9.48,15.50 9.48,41.50 32.00,54.50 54.52,41.50 54.52,35.10 46.20,35.10 46.20,36.70 32.00,44.90 17.80,36.70 17.80,20.30 32.00,12.10 46.20,20.30 46.20,21.90" fill="url(#g)"/><g fill="none" stroke="TINTA" stroke-linejoin="round" stroke-linecap="round"><polygon points="32.00,14.60 18.37,38.20 45.63,38.20" stroke-width="2.4"/><path d="M23.6 29 Q32 22.2 40.4 29 Q32 35.8 23.6 29 Z" stroke-width="2.1"/><path d="M21.19 35.4 H42.81" stroke-width="1.8"/></g><circle cx="32" cy="29" r="3.2" fill="TINTA"/><path d="M24.5 53 L24.5 62 L32 57.5 Z M39.5 53 L39.5 62 L32 57.5 Z" fill="TINTA"/><rect x="30" y="55.4" width="4" height="4.2" rx="1" fill="#b79cff"/></svg>`;
    const LOGO = (tinta = "#fff") => LOGO_SVG.replaceAll("TINTA", tinta);

    // Silhueta do carro na cor dele, para quando o modelo ainda não tem foto (igual à do site)
    function silhueta(tipo = "SUV", cor = "#14452f") {
        const corpos = {
            SUV: "M18 78 L30 56 Q40 40 66 36 L150 32 Q182 32 204 50 L232 58 Q262 62 270 72 L272 86 L18 86 Z",
            HATCH: "M28 80 L40 60 Q52 44 80 40 L150 38 Q178 40 196 56 L232 62 Q256 66 262 76 L262 88 L28 88 Z",
            SEDAN: "M14 80 L38 62 Q60 46 92 44 L160 42 Q186 44 206 58 L250 64 Q272 68 276 78 L276 88 L14 88 Z"
        };
        const vidros = {
            SUV: "M70 42 L148 38 Q174 38 194 54 L76 56 Z",
            HATCH: "M84 46 L148 44 Q170 46 186 58 L88 60 Z",
            SEDAN: "M96 50 L158 48 Q180 50 196 60 L98 62 Z"
        };
        const t = corpos[tipo] ? tipo : "SUV";
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 290 110">
            <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".95"/><stop offset="1" stop-color="${cor}" stop-opacity=".45"/></linearGradient></defs>
            <ellipse cx="145" cy="98" rx="128" ry="6" fill="#14452f" opacity=".12"/>
            <path d="${corpos[t]}" fill="url(#g)"/><path d="${vidros[t]}" fill="#0b0d10" opacity=".55"/>
            <circle cx="74" cy="86" r="16" fill="#0b0d10"/><circle cx="74" cy="86" r="8" fill="#2a2f37"/>
            <circle cx="222" cy="86" r="16" fill="#0b0d10"/><circle cx="222" cy="86" r="8" fill="#2a2f37"/></svg>`;
    }

    const svgUrl = svg => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const carregar = src => new Promise(resolve => {
        if (!src) return resolve(null);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
    });
    const moeda = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
    const numero = v => (typeof v === "number" ? v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : String(v ?? ""));

    function retangulo(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }
    function desenharImagem(ctx, img, x, y, w, h, cobrir) {
        if (!img) return;
        const iw = img.naturalWidth || img.width || 290, ih = img.naturalHeight || img.height || 110;
        const esc = cobrir ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih) * 0.86;
        const dw = iw * esc, dh = ih * esc;
        ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }
    function texto(ctx, t, x, y, { tam = 40, peso = 700, cor = T.tinta, alinhar = "left", max } = {}) {
        ctx.font = `${peso} ${tam}px ${FONTE}`;
        ctx.fillStyle = cor;
        ctx.textAlign = alinhar;
        ctx.textBaseline = "alphabetic";
        let s = String(t ?? "");
        if (max) while (s.length > 3 && ctx.measureText(s).width > max) s = s.slice(0, -2).trimEnd() + "…";
        ctx.fillText(s, x, y);
        return ctx.measureText(s).width;
    }

    // modelo: resposta de /api/models/:slug; fotoDataUrl: a foto já baixada (ou null); vendedor: nome de quem usa
    // versao: a citada na conversa (ou null: aí vai a versão de entrada, a do "a partir de")
    // temaId: o tema do painel (escolhido no ícone do Cypher); o cartão sai nas cores dele
    async function desenhar(modelo, fotoDataUrl, loja, vendedor, versao, temaId) {
        const t = { ...(TEMAS[temaId] || TEMAS[PADRAO[loja]] || TEMAS.escuro), nomeLoja: NOME_LOJA[loja] || "Leapmotor" };
        T = t;
        const comPreco = (modelo.versions || []).filter(v => v.price);
        const v = versao || comPreco.sort((a, b) => a.price - b.price)[0] || (modelo.versions || [])[0] || { specs: [], name: "" };
        const s = k => (v.specs || []).find(x => x.key === k);
        const num = (k, rotulo) => s(k) ? { valor: numero(s(k).numeric ?? s(k).value), unidade: s(k).unit, rotulo } : null;
        const numeros = [
            num("autonomia_inmetro", "de autonomia (Inmetro)") || num("autonomia_wltp", "de autonomia (WLTP)") || num("consumo_cidade_kml", "na cidade (Inmetro)"),
            num("potencia_cv", "de potência"),
            num("porta_malas_l", "de porta-malas") || num("bateria_kwh", "de bateria")
        ].filter(x => x && x.valor !== "").slice(0, 3);

        const c = document.createElement("canvas");
        c.width = L; c.height = A;
        const ctx = c.getContext("2d");
        const g = ctx.createLinearGradient(0, 0, L, A);
        g.addColorStop(0, t.fundo1); g.addColorStop(1, t.fundo2);
        ctx.fillStyle = g; ctx.fillRect(0, 0, L, A);

        // Cabeçalho
        // Faixa escura no topo (Menta: a barra quase preta da marca, com um fio menta embaixo)
        if (t.faixa) {
            const gf = ctx.createLinearGradient(0, 0, L, 0);
            gf.addColorStop(0, "#0b0c0c"); gf.addColorStop(.6, "#1d2021"); gf.addColorStop(1, "#123d2e");
            ctx.fillStyle = gf; ctx.fillRect(0, 0, L, 160);
            ctx.fillStyle = t.faixaDestaque; ctx.fillRect(0, 160, L, 4);
        }
        const logo = await carregar(svgUrl(LOGO(t.faixa ? undefined : t.logoTinta)));
        if (logo) ctx.drawImage(logo, 60, 52, 84, 84);
        texto(ctx, "CYPHER", 162, 104, { tam: 40, peso: 800, cor: t.faixa ? t.faixaTinta : undefined });
        texto(ctx, t.nomeLoja.toUpperCase(), 164, 136, { tam: 20, peso: 700, cor: t.faixa ? t.faixaDestaque : t.destaque });

        // Foto
        const fy = 180, fh = 560;
        ctx.save(); retangulo(ctx, 60, fy, L - 120, fh, 36); ctx.clip();
        ctx.fillStyle = t.fotoFundo; ctx.fillRect(60, fy, L - 120, fh);
        const foto = fotoDataUrl ? await carregar(fotoDataUrl) : null;
        desenharImagem(ctx, foto || await carregar(svgUrl(silhueta(modelo.bodyType, modelo.color || "#14452f"))), 60, fy, L - 120, fh, Boolean(foto));
        ctx.restore();

        // Nome
        texto(ctx, String(modelo.brand?.name || "").toUpperCase(), 60, fy + fh + 66, { tam: 24, peso: 800, cor: t.destaque });
        texto(ctx, modelo.name, 60, fy + fh + 136, { tam: 70, peso: 800, max: L - 120 });
        texto(ctx, v.name, 60, fy + fh + 182, { tam: 30, peso: 500, cor: t.tinta2, max: L - 120 });

        // Números
        const ny = fy + fh + 218, nh = 128, gap = 18, nw = (L - 120 - gap * (numeros.length - 1)) / Math.max(numeros.length, 1);
        numeros.forEach((x, i) => {
            const nx = 60 + i * (nw + gap);
            retangulo(ctx, nx, ny, nw, nh, 22); ctx.fillStyle = t.painel; ctx.fill();
            ctx.fillStyle = t.destaque; ctx.fillRect(nx, ny + 24, 5, nh - 48);
            const w = texto(ctx, x.valor, nx + 30, ny + 66, { tam: 48, peso: 800 });
            texto(ctx, ` ${x.unidade || ""}`, nx + 30 + w, ny + 66, { tam: 24, peso: 600, cor: t.tinta2 });
            texto(ctx, x.rotulo, nx + 30, ny + 104, { tam: 21, peso: 500, cor: t.tinta2, max: nw - 50 });
        });

        // Preço
        if (v.price && modelo.soldInBrazil !== false) {
            const py = ny + nh + 34;
            retangulo(ctx, 60, py, L - 120, 104, 26); ctx.fillStyle = t.precoFundo; ctx.fill();
            texto(ctx, v.priceStatus === "OFICIAL" ? "A PARTIR DE" : "A PARTIR DE (A CONFIRMAR)", 96, py + 44, { tam: 20, peso: 800, cor: t.precoTinta });
            texto(ctx, moeda(v.price), L - 96, py + 72, { tam: 58, peso: 800, cor: t.precoTinta, alinhar: "right" });
        }

        // Rodapé
        ctx.fillStyle = t.linha; ctx.fillRect(60, A - 128, L - 120, 2);
        texto(ctx, vendedor ? `Fale com ${String(vendedor).split(" ")[0]}` : "Fale com o seu consultor", 60, A - 74, { tam: 30, peso: 700 });
        texto(ctx, "Imagens ilustrativas. Valores e condições sujeitos a confirmação na loja.", 60, A - 36, { tam: 18, peso: 500, cor: t.tinta2 });

        const blob = await new Promise((ok, falha) => c.toBlob(b => (b ? ok(b) : falha(new Error("Não consegui montar a imagem."))), "image/png"));
        const nome = `${modelo.brand?.name || ""} ${v.name || modelo.name}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "cartao";
        return new File([blob], `${nome}.png`, { type: "image/png" });
    }

    return { desenhar };
})();
