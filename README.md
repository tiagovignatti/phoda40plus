# Prumo

Web app instalável (PWA) com os treinos da semana e a
linha do tempo do objetivo de cada usuário. Abre no treino do dia, funciona
sem rede e segue a data do aparelho.

Endereço: https://tiagovignatti.github.io/prumo/

Antes da versão 0.4.0 o app se chamava Phoda 40+ e morava em
https://tiagovignatti.github.io/phoda40plus/, que deixou de existir.

Versão 0.6.1. O número fica em `package.json` e aparece na folha de perfil.

## Contas

Ao abrir, o app pede para entrar com o Google ou com um email. Não há senha,
confirmação de email nem servidor: os dados de cada conta ficam só no aparelho,
no IndexedDB do navegador. A sessão fica lembrada até a pessoa tocar em “Sair”,
na folha de perfil (o círculo com a inicial, no topo).

- O email é a chave da conta. Entrar com o Google ou digitando o mesmo email
  leva à mesma conta, em qualquer combinação.
- Email novo: o app pergunta como a pessoa quer ser chamada. Pelo Google, o
  nome vem da conta. Nos dois casos dá para mudar em “Mudar nome”.
- O Google é feito pela biblioteca oficial (Google Identity Services). O Client
  ID fica em `package.json`, na chave `prumo.googleClientId`, e vai para a
  página na montagem. Ele não é segredo. Vazio, ou sem rede para o Google, o
  botão não aparece e o email continua funcionando.
- Sem servidor, o app não confere a assinatura do token do Google: confere só
  para quem ele foi emitido, por quem, se venceu e se o email foi verificado.
  Basta para saber quem está usando o aparelho, não para proteger dados. Quando
  houver sincronização, o servidor confere o token.
- Uma conta nova começa sem plano. O plano de `src/plano.ts` só aparece para
  quem informar o código dele, que é o campo `id` do plano, em “Tenho um código
  de plano”, ao criar a conta ou depois, na aba Treino. Ele não é segredo.
- Não há backup em arquivo: até a sincronização chegar, a conta existe só no
  aparelho em que foi criada.
- A versão 0.5.0 apagou os perfis antigos, que só tinham nome: não havia email
  para ligá-los a uma conta.

No iPhone, o app instalado na Tela de Início e o Safari guardam dados em
lugares separados: crie a conta dentro do app instalado.

## Ficha

Além da conta, cada usuário tem uma ficha: o que ele contou sobre a saúde e a
rotina. Ela fica só no aparelho, separada do documento do usuário, e não vai
junto quando a conta for para um servidor.

- As perguntas ficam em `src/perguntas.ts`, da mais importante para a menos.
  Essa é a ordem em que o app pergunta. Algumas respostas vencem (o peso a
  cada mês, o estresse a cada semana) e a pergunta volta.
- Depois de três minutos sem ninguém mexer no app, ou na volta de um tempo com
  o telefone bloqueado, aparece um convite com a próxima pergunta. “Agora não”
  adia essa pergunta por um dia e deixa o app quieto por uma hora.
- Na folha de perfil, “Completar perfil” abre a próxima pergunta e “Suas
  respostas” mostra o que foi respondido, para mudar ou apagar.
- O resumo, na folha de perfil, é montado das respostas por regras, em
  `src/resumo.ts`: descreve, não avalia nem aconselha. Ele nasce escondido, só
  entra na página quando a pessoa toca em “Mostrar resumo” e some sozinho em
  30 segundos.
- Apagar a conta apaga a ficha.

## Aparência

O app usa o que o aparelho já tem, para parecer um app dele:

- Claro ou escuro, conforme o aparelho.
- As fontes do sistema. No iPhone, San Francisco, com a variante redonda nos
  títulos e nos números. Nenhuma fonte vai junto com o app.
- No iPhone, o tamanho do texto segue Ajustes > Tela e Brilho > Tamanho do
  Texto, até um limite que as telas aguentam. Um teste confere a tela mais
  estreita com o maior tamanho.
- Uma cor de destaque só, `--destaque` em `src/app.html`, para o que é “hoje”,
  para a seleção e para a ação principal. As cores do claro e do escuro ficam
  no começo desse arquivo. O ícone, um prumo, usa o mesmo verde, em `build.py`.

## Como funciona

- `src/plano.ts`: os dados do plano. Treinos, corda em casa e fases do objetivo.
- `src/tipos.ts`: o formato dos dados, do plano e do documento de cada usuário.
- `src/modelo.ts`: cria, valida e migra o documento do usuário. O documento
  tem um número de versão; quando o formato mudar, a conversão do antigo para
  o novo entra em `migrar()`.
- `src/ficha.ts`, `src/perguntas.ts` e `src/resumo.ts`: a ficha do usuário, as
  perguntas que a montam e o resumo dela. `src/convite.ts` é o convite no ócio
  e a folha de cada pergunta.
- `src/armazem.ts`: onde os usuários e as fichas ficam guardados. As telas só conhecem a
  interface `Armazem`; quando os dados forem para um servidor, é esse arquivo
  que muda.
- `src/planos.ts`: os planos que vêm com o app e o código de cada um.
- `src/app.html`: a página e o estilo. `src/main.ts` é a entrada do código:
  `entrada.ts` é a tela de entrada, `treino.ts` desenha as telas de quem
  entrou, `perfil.ts` a folha de perfil, `folha.ts` a folha que sobe do rodapé
  e `atualizacao.ts` o aviso de versão nova.
- `src/sw.js` e `src/manifest.webmanifest`: offline e instalação.
- `build.py`: monta `dist/`. Junta o código num script só com o esbuild e
  desenha os ícones.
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
- `treinos`: blocos e itens, com os minutos `de` e `ate`. O minuto em que cada
  exercício começa aparece à esquerda dele. O bloco com `nucleo: true` aparece
  marcado como “essencial”.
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

Quem instalou o app no endereço antigo precisa instalar de novo, pelo
endereço novo, entrar outra vez e remover o ícone antigo.

## Notas

- O repositório e o site são públicos. A página pede aos buscadores que não a
  indexem (`noindex`), mas quem tiver o endereço consegue abrir.
- Todos os projetos publicados em `tiagovignatti.github.io` são a mesma origem
  para o navegador, então dividem o mesmo armazenamento local. Uma página de
  outro projeto desse endereço consegue ler os dados deste app.
- Mudar o app de domínio muda a origem: os usuários não vão junto. O banco no
  navegador ainda se chama `phoda40plus`, de propósito: trocar esse nome
  deixaria os usuários para trás.
- No iPhone, cada app instalado na Tela de Início guarda os próprios dados.

© 2026 Tiago Vignatti
