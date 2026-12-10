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
    """Um halter branco sobre o verde do tema, o mesmo desenho da aba Treino."""
    n = lado * fator
    imagem = Image.new("RGB", (n, n), VERDE_BAIXO)
    desenho = ImageDraw.Draw(imagem)
    for y in range(n):
        f = y / (n - 1)
        desenho.line([(0, y), (n, y)], fill=tuple(round(a + (b - a) * f) for a, b in zip(VERDE_ALTO, VERDE_BAIXO)))
    u = n / 1024 * escala
    centro = n / 2

    def peca(x, largura, alto):
        """Um retângulo de pontas redondas, centrado na altura, com o meio em x."""
        desenho.rounded_rectangle(
            [centro + (x - largura / 2) * u, centro - alto / 2 * u, centro + (x + largura / 2) * u, centro + alto / 2 * u],
            radius=min(largura, alto) / 2 * u, fill=BRANCO)

    peca(0, 440, 68)
    for lado_da_barra in (-1, 1):
        peca(lado_da_barra * 196, 88, 400)
        peca(lado_da_barra * 312, 88, 256)
    return imagem.resize((lado, lado), Image.LANCZOS)


def montar():
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST / "icons").mkdir(parents=True)

    html = (SRC / "app.html").read_text(encoding="utf-8")
    assert "__APP__" in html
    html = html.replace("__APP__", pacote())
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
