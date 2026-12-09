# Phoda 40+

App Treino Phoda 40+: web app instalável (PWA) com os treinos da semana e a
linha do tempo do objetivo. Abre no treino do dia, funciona sem rede e segue a
data do aparelho.

Endereço: https://tiagovignatti.github.io/phoda40plus/

## Como funciona

- `src/plano.ts`: os dados. Treinos, corda em casa e fases do objetivo.
- `src/tipos.ts`: o formato desses dados.
- `src/app.html`: a página e o estilo. `src/main.ts` é a entrada do código,
  em TypeScript: `treino.ts` desenha as telas, `folha.ts` cuida da folha de
  detalhe e `atualizacao.ts` do aviso de versão nova.
- `src/sw.js` e `src/manifest.webmanifest`: offline e instalação.
- `build.py`: monta `dist/`. Junta o código num script só com o esbuild e
  embute as fontes e os ícones.
- `.github/workflows/publicar.yml`: a cada push no `main`, confere os tipos,
  monta o site e envia para o ramo `gh-pages`, que é o que o GitHub Pages
  serve. Em pull request faz tudo menos publicar.

## Editar o plano

Edite `src/plano.ts` e faça push no `main`. Em cerca de um minuto o site está
atualizado; na próxima abertura o app mostra “Tem versão nova do plano”.
Um campo com nome errado ou faltando faz a action falhar na conferência de
tipos, e o site fica como estava.

- `semana`: qual sessão cai em cada dia (0 = domingo … 6 = sábado).
- `treinos`: blocos e itens, com os minutos `de` e `ate`. A altura de cada linha
  na tela vem daí: 1 minuto = 20 px.
- `emCasa`: a sessão de corda em casa e os dias em que ela aparece.
- `escada`: os degraus da corda e a data prevista de cada um.
- `objetivos`: as fases, com `inicio` e `fim` em `AAAA-MM-DD`. Fase com
  `aberta: true` aparece como “a definir”.

## Rodar na sua máquina

    npm install
    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
    npm run verificar
    npm run montar
    python3 -m http.server --directory dist 8000

## Instalar no iPhone

Abra o endereço no Safari, toque em Compartilhar e depois em Adicionar à Tela
de Início. Abra uma vez com rede; daí em diante funciona offline.

## Notas

- O repositório e o site são públicos. A página pede aos buscadores que não a
  indexem (`noindex`), mas quem tiver o endereço consegue abrir.
- Fontes Big Shoulders e Libre Franklin, licença SIL Open Font License 1.1,
  instaladas pelo npm (`@fontsource-variable`).
