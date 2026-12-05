# Gera o tom claro da loja Omoda | Jaecoo a partir das regras do tom escuro (html.loja-oj).
# Inverte a luminosidade das cores neutras (grafite vira prata, branco vira quase preto) e mantém
# as cores da marca (verde-menta; o ciano escurece um pouco para ler bem no claro).
# Sombras ficam como estão. Uso: python3 tools/gerar_oj_claro.py public/css/style.css
import re, sys

INICIO = "/* >>> tom claro Omoda | Jaecoo (gerado por tools/gerar_oj_claro.py; não editar à mão) */"
FIM = "/* <<< fim do tom claro Omoda | Jaecoo */"

caminho = sys.argv[1]
css = open(caminho, encoding="utf-8").read()
antes, depois = css, ""
if INICIO in css:  # regenera no mesmo lugar (os ajustes à mão logo depois continuam valendo por cima)
    antes, depois = css[:css.index(INICIO)], css[css.index(FIM) + len(FIM):]
css = antes

def regras(texto, media=None):
    i, n = 0, len(texto)
    while i < n:
        j = texto.find("{", i)
        if j < 0: break
        sel = re.sub(r"/\*.*?\*/", "", texto[i:j], flags=re.S).strip()
        depth, k = 1, j + 1
        while depth and k < n:
            if texto[k] == "{": depth += 1
            elif texto[k] == "}": depth -= 1
            k += 1
        corpo = texto[j + 1:k - 1]
        if sel.startswith("@media") or sel.startswith("@supports"):
            yield from regras(corpo, sel)
        elif not sel.startswith("@"):
            yield media, sel, corpo
        i = k

def inverte(v):
    # Canal neutro. Fundos escuros (grafite) viram claros quase brancos; textos claros viram
    # escuros com o mesmo contraste (branco vira quase preto, cinza-claro vira cinza-médio).
    if v < 96:
        return round(255 * (1 - v / 255) ** 0.3)
    return max(18, 255 - v)

ESPECIAIS = {"00ccd4": (0, 131, 138)}  # ciano dos links: mais fechado no fundo claro

def cor(r, g, b, a=None):
    chave = "%02x%02x%02x" % (r, g, b)
    if chave in ESPECIAIS:
        r, g, b = ESPECIAIS[chave]
    elif max(r, g, b) - min(r, g, b) <= 28:  # neutro
        if a is not None:
            r, g, b = 255 - r, 255 - g, 255 - b
        else:  # inverte a luminosidade média e mantém a leve diferença entre os canais
            media = (r + g + b) / 3
            d = inverte(media) - media
            r, g, b = (max(0, min(255, round(c + d))) for c in (r, g, b))
    if a is not None:
        return f"rgba({r}, {g}, {b}, {a})"
    return "#%02x%02x%02x" % (r, g, b)

def troca_cores(valor):
    def hexa(m):
        h = m.group(1)
        if len(h) == 3: h = "".join(c * 2 for c in h)
        return cor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
    def rgb(m):
        partes = [p.strip() for p in m.group(2).split(",")]
        r, g, b = (int(float(p)) for p in partes[:3])
        return cor(r, g, b, partes[3] if len(partes) > 3 else None)
    valor = re.sub(r"#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b", hexa, valor)
    valor = re.sub(r"rgba?\(\s*([^)]*?)\)", lambda m: rgb(re.match(r"(rgba?)\((.*)\)", m.group(0))), valor)
    valor = re.sub(r"\bwhite\b", "#121212", valor)
    return valor

PULAR = ("box-shadow", "text-shadow", "filter", "transition", "animation")

def declaracoes(corpo):
    saida = []
    for d in re.split(r";(?![^(]*\))", corpo):
        if ":" not in d: continue
        prop, val = d.split(":", 1)
        prop = prop.strip()
        if not prop or prop.startswith(PULAR): continue
        novo = troca_cores(val.strip())
        if novo != val.strip():
            saida.append(f"{prop}: {novo}")
    return saida

saida = []
for media, sel, corpo in regras(css):
    if "html.loja-oj" not in sel or "oj-claro" in sel: continue
    partes = [p.strip() for p in re.split(r",(?![^(]*\))", sel) if "html.loja-oj" in p]
    decl = declaracoes(corpo)
    if not decl: continue
    novo_sel = ", ".join(p.replace("html.loja-oj", "html.loja-oj.oj-claro") for p in partes)
    saida.append((media, f"{novo_sel} {{ {'; '.join(decl)}; }}"))

linhas, media_atual = [INICIO], None
for media, regra in saida:
    if media != media_atual:
        if media_atual: linhas.append("}")
        if media: linhas.append(f"{media} {{")
        media_atual = media
    linhas.append(("    " if media else "") + re.sub(r"\s+", " ", regra))
if media_atual: linhas.append("}")
linhas.append(FIM)

open(caminho, "w", encoding="utf-8").write(antes.rstrip() + "\n\n" + "\n".join(linhas) + ("\n" + depois.lstrip("\n") if depois.strip() else "\n"))
print(f"{len(saida)} regras do tom claro geradas")
