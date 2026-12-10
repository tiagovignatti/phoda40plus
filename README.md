# Phoda 40+

App Treino Phoda 40+: web app instalável (PWA) com os treinos da semana e a
linha do tempo do objetivo de cada usuário. Abre no treino do dia, funciona
sem rede e segue a data do aparelho.

Endereço: https://tiagovignatti.github.io/phoda40plus/

Versão 0.2.0. O número fica em `package.json` e aparece na folha de perfil.

## Usuários

Ao abrir, o app pede para escolher ou criar um usuário. Não há senha nem
servidor: os dados de cada usuário ficam só no aparelho em que foram criados,
no IndexedDB do navegador. A sessão fica lembrada até a pessoa tocar em
“Trocar de usuário”, na folha de perfil (o círculo com a inicial, no topo).

- Um usuário novo começa sem plano. O editor de planos ainda não existe.
- O plano de `src/plano.ts` só aparece para quem informar o código dele, que é
  o campo `id` do plano. O código vai em “Tenho um código de plano”, ao criar o
  usuário ou depois, na aba Treino. Ele não é segredo: o plano viaja dentro da
  página, que é pública. Serve para o plano de uma pessoa não aparecer para
  todo mundo.
- “Exportar backup”, na folha de perfil, gera um arquivo `.json` com os dados
  do usuário. “Importar backup”, na tela de entrada, traz esse usuário para
  outro aparelho ou de volta depois de apagar.

No iPhone, o app instalado na Tela de Início e o Safari guardam dados em
lugares separados: crie o usuário dentro do app instalado.

## Como funciona

- `src/plano.ts`: os dados do plano. Treinos, corda em casa e fases do objetivo.
- `src/tipos.ts`: o formato dos dados, do plano e do documento de cada usuário.
- `src/modelo.ts`: cria, valida e migra o documento do usuário, e o formato do
  backup. O documento tem um número de versão; quando o formato mudar, a
  conversão do antigo para o novo entra em `migrar()`.
- `src/armazem.ts`: onde os usuários ficam guardados. As telas só conhecem a
  interface `Armazem`; quando os dados forem para um servidor, é esse arquivo
  que muda.
- `src/planos.ts`: os planos que vêm com o app e o código de cada um.
- `src/app.html`: a página e o estilo. `src/main.ts` é a entrada do código:
  `entrada.ts` é a tela de entrada, `treino.ts` desenha as telas de quem
  entrou, `perfil.ts` a folha de perfil, `folha.ts` a folha que sobe do rodapé
  e `atualizacao.ts` o aviso de versão nova.
- `src/sw.js` e `src/manifest.webmanifest`: offline e instalação.
- `build.py`: monta `dist/`. Junta o código num script só com o esbuild e
  embute as fontes e os ícones.
- `testes/`: testes automáticos. `logica/` roda no Node; `navegador/` abre o
  site montado, em tamanho de iPhone.
- `.github/workflows/publicar.yml`: a cada push no `main`, confere os tipos,
  monta o site, roda os testes em Chromium e WebKit e envia para o ramo
  `gh-pages`, que é o que o GitHub Pages serve. Em pull request faz tudo menos
  publicar.

## Editar o plano

Edite `src/plano.ts` e faça push no `main`. Em poucos minutos o site está
atualizado; na próxima abertura o app mostra “Tem versão nova do app”.
Um campo com nome errado, um minuto fora de sequência ou uma data inválida faz
a action falhar, e o site fica como estava.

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

Para os testes, uma vez: `npx playwright install chromium webkit`. Depois:

    npm run montar && npm run testar

## Instalar no iPhone

Abra o endereço no Safari, toque em Compartilhar e depois em Adicionar à Tela
de Início. Abra uma vez com rede; daí em diante funciona offline.

## Notas

- O repositório e o site são públicos. A página pede aos buscadores que não a
  indexem (`noindex`), mas quem tiver o endereço consegue abrir.
- Todos os projetos publicados em `tiagovignatti.github.io` são a mesma origem
  para o navegador, então dividem o mesmo armazenamento local. Uma página de
  outro projeto desse endereço consegue ler os dados deste app.
- Mudar o app de endereço muda a origem: os usuários não vão junto. Exporte o
  backup antes e importe no endereço novo.
- Fontes Big Shoulders e Libre Franklin, licença SIL Open Font License 1.1,
  instaladas pelo npm (`@fontsource-variable`).
