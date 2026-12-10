"""Monta o site em dist/: código empacotado, ícones e index.html.

Uso:  npm install && pip install -r requirements.txt && python build.py
"""
import json
import pathlib
import shutil
import subprocess

from PIL import Image, ImageDraw

RAIZ = pathlib.Path(__file__).resolve().parent
SRC, DIST = RAIZ / "src", RAIZ / "dist"

# O verde de destaque do tema (--destaque em app.html), um pouco mais claro no alto.
VERDE_ALTO, VERDE_BAIXO, BRANCO = (16, 150, 135), (0, 104, 94), (255, 255, 255)


def pacote():
    """Junta os módulos de src/ num script só, a partir de main.ts."""
    esbuild = RAIZ / "node_modules" / ".bin" / "esbuild"
    versao = json.loads((RAIZ / "package.json").read_text(encoding="utf-8"))["version"]
    resultado = subprocess.run(
        [str(esbuild), str(SRC / "main.ts"), "--bundle", "--format=iife",
         "--target=es2020", "--charset=utf8", "--log-level=warning",
         "--define:__VERSAO__=" + json.dumps(versao)],
        check=True, capture_output=True, encoding="utf-8")
    return resultado.stdout.rstrip()


def icone(lado, escala=1.0, fator=4):
    """Um prumo branco sobre o verde do tema: o fio, o nó e o peso com a ponta."""
    n = lado * fator
    imagem = Image.new("RGB", (n, n), VERDE_BAIXO)
    desenho = ImageDraw.Draw(imagem)
    for y in range(n):
        f = y / (n - 1)
        desenho.line([(0, y), (n, y)], fill=tuple(round(a + (b - a) * f) for a, b in zip(VERDE_ALTO, VERDE_BAIXO)))
    u = n / 1024 * escala
    c = n / 2

    def p(x, y):
        return (c + x * u, c + y * u)

    # O fio, de cima até o nó.
    desenho.rounded_rectangle([*p(-14, -400), *p(14, -214)], radius=14 * u, fill=BRANCO)
    # O nó: um anel.
    desenho.ellipse([*p(-46, -250), *p(46, -158)], outline=BRANCO, width=round(26 * u))
    # O peso: tampa, corpo que alarga e afina até a ponta.
    desenho.rounded_rectangle([*p(-76, -150), *p(76, -104)], radius=16 * u, fill=BRANCO)
    desenho.polygon([p(-140, -92), p(140, -92), p(176, -4), p(0, 392), p(-176, -4)], fill=BRANCO)
    return imagem.resize((lado, lado), Image.LANCZOS)

def montar():
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST / "icons").mkdir(parents=True)

    html = (SRC / "app.html").read_text(encoding="utf-8")
    assert "__APP__" in html
    html = html.replace("__APP__", pacote())
    # O Client ID do Google não é segredo: vai na página. Vazio, o botão não aparece.
    ajustes = json.loads((RAIZ / "package.json").read_text(encoding="utf-8")).get("prumo", {})
    assert "__GOOGLE_CLIENT_ID__" in html
    html = html.replace("__GOOGLE_CLIENT_ID__", ajustes.get("googleClientId", ""))
    (DIST / "index.html").write_text(html, encoding="utf-8")

    for nome in ("sw.js", "manifest.webmanifest"):
        shutil.copy(SRC / nome, DIST / nome)
    (DIST / ".nojekyll").write_text("\n", encoding="utf-8")

    icone(512).save(DIST / "icons" / "icon-512.png")
    icone(192).save(DIST / "icons" / "icon-192.png")
    icone(180).save(DIST / "icons" / "apple-touch-icon.png")
    icone(512, escala=0.72).save(DIST / "icons" / "icon-maskable-512.png")

    print("dist/index.html:", len(html.encode("utf-8")), "bytes")


if __name__ == "__main__":
    montar()
