# Gera as regras do visual Omoda | Jaecoo a partir das regras do modo escuro (html.escuro).
import re, sys
css = open(sys.argv[1], encoding="utf-8").read()

def regras(texto, media=None):
    i, n = 0, len(texto)
    while i < n:
        j = texto.find("{", i)
        if j < 0: break
        sel = texto[i:j].strip()
        # comentário antes do seletor
        sel = re.sub(r"/\*.*?\*/", "", sel, flags=re.S).strip()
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

CORES = [
    (r"#cdd975", "#f4f4f4"), (r"#bccb5c", "#dcdcdc"), (r"#0f2a1f", "#1f2120"), (r"#0b2218", "#181a19"),
    (r"#1d4634", "#343635"), (r"#173b2b", "#2a2c2b"), (r"#133426", "#252726"), (r"#102e21", "#1a1c1b"),
    (r"#14452f", "#2a2b2b"), (r"#c9b27a", "#a7abae"), (r"#dfe9b4", "#ffffff"), (r"#eef2e4", "#f2f2f2"),
    (r"#b9c7b5", "#c3c5c6"), (r"#8ea08f", "#8e9295"), (r"#7f927f", "#7c7f81"), (r"#0f3724", "#1b1c1c"),
    (r"#1c5a3e", "#353636"), (r"#9c8350", "#8e9295"),
    (r"rgba\(\s*205,\s*217,\s*117,", "rgba(255, 255, 255,"), (r"rgba\(\s*230,\s*240,\s*210,", "rgba(255, 255, 255,"),
    (r"rgba\(\s*20,\s*69,\s*47,", "rgba(255, 255, 255,"),
]
def troca(t):
    for a, b in CORES: t = re.sub(a, b, t, flags=re.I)
    return t

saida = []
for media, sel, corpo in regras(css):
    if "html.escuro" not in sel: continue
    partes = [p.strip() for p in re.split(r",(?![^(]*\))", sel) if "html.escuro" in p]
    novo_sel = ", ".join(partes).replace("html.escuro", "html.loja-oj")
    regra = f"{troca(novo_sel)} {{{troca(corpo)}}}"
    saida.append((media, regra))

linhas, media_atual = [], None
for media, regra in saida:
    if media != media_atual:
        if media_atual: linhas.append("}")
        if media: linhas.append(f"{media} {{")
        media_atual = media
    linhas.append(("    " if media else "") + re.sub(r"\s+", " ", regra))
if media_atual: linhas.append("}")
print("\n".join(linhas))
