/* A folha de perfil de quem entrou: o resumo da ficha, as respostas, conta,
   nome, plano, sair e apagar. */
import { fecharFolha, trocarFolha, abrirFolha } from './folha';
import { TAMANHO_MAXIMO_DO_NOME, limparNome, problemaNoNome } from './modelo';
import { progresso } from './perguntas';
import { resumir } from './resumo';
import type { Ficha, Plano, Usuario } from './tipos';
import { aoEnviar, esc, focar, longa, um } from './util';

interface Dependencias {
  /** false quando o navegador não deixou guardar os dados. */
  duravel: boolean;
  /** Quem está com a sessão aberta, o plano dele, se tiver, e a ficha. */
  /** A ficha vem null enquanto o aparelho não a entregou. */
  atual(): { usuario: Usuario; plano: Plano | null; ficha: Ficha | null } | null;
  /** Abre a próxima pergunta da ficha. */
  aoPerguntar(): void;
  aoVerRespostas(): void;
  aoSair(): Promise<void>;
  aoApagar(usuario: Usuario): Promise<void>;
  /** Devolve o problema, em palavras para a tela, ou null se deu certo. */
  aoMudarNome(nome: string): Promise<string | null>;
}

const LAPIS = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M10.5 2.5l3 3L5.5 13.5H2.5v-3z"/><path d="M9 4l3 3"/></svg>';

/** O resumo fica à vista por este tempo e some sozinho. */
const RESUMO_A_VISTA_MS = 30 * 1000;

export function criarPerfil(deps: Dependencias): { abrir(): void } {
  let relogioDoResumo: number | undefined;

  /** O resumo nasce escondido: o texto só entra na página quando a pessoa pede. */
  function caixaDoResumo(frases: string[] | null): string {
    return '<section class="resumo-caixa" aria-labelledby="resumo-titulo"><h3 id="resumo-titulo">Resumo</h3>' +
      (frases === null
        ? '<p class="resumo-estado">Escondido. Só aparece quando você pede.</p>' +
          '<button class="botao suave" type="button" data-perfil-acao="resumo" aria-expanded="false">Mostrar resumo</button>'
        : (frases.length
          ? '<div class="resumo-corpo">' + frases.map((f) => '<p>' + esc(f) + '</p>').join('') + '</div>'
          : '<p class="resumo-estado">Ainda não há respostas para resumir.</p>') +
          '<p class="resumo-estado">Some sozinho em 30 segundos.</p>' +
          '<button class="botao suave" type="button" data-perfil-acao="resumo" aria-expanded="true">Esconder resumo</button>') +
      '</section>';
  }

  function trocarResumo(aVista: boolean): void {
    window.clearTimeout(relogioDoResumo);
    const caixa = document.querySelector<HTMLElement>('.folha .resumo-caixa');
    const atual = deps.atual();
    if (!caixa || !atual?.ficha) return;
    caixa.outerHTML = caixaDoResumo(aVista ? resumir(atual.ficha, new Date()) : null);
    const botao = document.querySelector<HTMLElement>('.folha [data-perfil-acao="resumo"]');
    if (botao) focar(botao);
    if (aVista) relogioDoResumo = window.setTimeout(() => trocarResumo(false), RESUMO_A_VISTA_MS);
  }
  /* Quem larga o telefone com o resumo aberto não o encontra aberto na volta. */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && document.querySelector('.folha .resumo-corpo')) trocarResumo(false);
  });

  function folhaDoPerfil(usuario: Usuario, plano: Plano | null, ficha: Ficha | null): string {
    const { feitas, total } = ficha ? progresso(ficha, new Date()) : { feitas: 0, total: 0 };
    const criado = new Date(usuario.perfil.criadoEm);
    const sobreOPlano = plano ? 'Plano: ' + plano.nome + '.'
      : usuario.plano ? 'O plano deste usuário não vem mais com o app.' : 'Sem plano ainda.';
    return '<div class="nome-linha"><h2 id="folha-titulo">' + esc(usuario.perfil.nome) + '</h2>' +
      '<button class="lapis" type="button" data-perfil-acao="nome" aria-label="Mudar nome">' + LAPIS + '</button></div>' +
      '<p class="onde">' + esc(usuario.conta.email) + (usuario.conta.google ? ', conta Google' : '') + '.</p>' +
      '<p class="onde">Neste aparelho desde ' + esc(longa(criado) + ' de ' + criado.getFullYear()) + '.</p>' +
      '<p class="onde">' + esc(sobreOPlano) + '</p>' +
      (ficha ? caixaDoResumo(null) : '') +
      '<ul class="acoes">' +
      (ficha
        ? '<li><button type="button" data-perfil-acao="perguntar"><span>' + (feitas < total ? 'Completar perfil' : 'Perfil em dia') + '</span>' +
          '<small>' + feitas + ' de ' + total + ' perguntas respondidas.</small></button></li>' +
          '<li><button type="button" data-perfil-acao="respostas"><span>Suas respostas</span></button></li>'
        : '') +
      '<li><button type="button" data-perfil-acao="sair"><span>Sair</span></button></li>' +
      '<li><button class="perigo" type="button" data-perfil-acao="apagar"><span>Apagar esta conta</span></button></li>' +
      '</ul>' +
      '<p class="miudo">Prumo ' + esc(__VERSAO__) + '.' + (deps.duravel ? ' Os dados ficam só neste aparelho.' : '') + '</p>';
  }

  function folhaDoNome(usuario: Usuario): string {
    return '<h2 id="folha-titulo">Mudar nome</h2>' +
      '<form class="formulario" data-form="nome" novalidate>' +
      '<div class="campo"><label for="novo-nome">Como quer ser chamado?</label>' +
      '<input id="novo-nome" name="nome" type="text" value="' + esc(usuario.perfil.nome) + '" maxlength="' + TAMANHO_MAXIMO_DO_NOME + '" autocomplete="given-name" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-describedby="nome-erro"></div>' +
      '<p class="erro" id="nome-erro" role="alert" hidden></p>' +
      '<div class="dupla"><button class="botao" type="button" data-enviar="1">Salvar</button>' +
      '<button class="botao suave" type="button" data-perfil-acao="cancelar">Cancelar</button></div></form>';
  }

  function folhaDeApagar(usuario: Usuario): string {
    return '<h2 id="folha-titulo">Apagar ' + esc(usuario.perfil.nome) + '?</h2>' +
      '<p class="corrido">Os dados desta conta saem deste aparelho e não dá para desfazer.</p>' +
      '<div class="dupla"><button class="botao perigo" type="button" data-perfil-acao="confirmar">Apagar</button>' +
      '<button class="botao suave" type="button" data-perfil-acao="cancelar">Cancelar</button></div>';
  }

  function abrir(): void {
    const atual = deps.atual();
    if (atual) abrirFolha(folhaDoPerfil(atual.usuario, atual.plano, atual.ficha));
  }

  async function salvarNome(form: HTMLFormElement): Promise<void> {
    const nome = limparNome(String(new FormData(form).get('nome') ?? ''));
    const erro = um<HTMLElement>('#nome-erro', form);
    const campo = um<HTMLInputElement>('#novo-nome', form);
    const problema = problemaNoNome(nome) ?? await deps.aoMudarNome(nome);
    erro.textContent = problema ?? '';
    erro.hidden = !problema;
    if (problema) { campo.setAttribute('aria-invalid', 'true'); focar(campo); return; }
    const atual = deps.atual();
    if (atual) trocarFolha(folhaDoPerfil(atual.usuario, atual.plano, atual.ficha));
  }

  aoEnviar('nome', (form) => { void salvarNome(form); });

  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('button[data-perfil-acao]') : null;
    const atual = deps.atual();
    if (!b || !atual) return;
    switch (b.dataset.perfilAcao) {
      case 'resumo':
        trocarResumo(b.getAttribute('aria-expanded') !== 'true');
        break;
      case 'perguntar':
        deps.aoPerguntar();
        break;
      case 'respostas':
        deps.aoVerRespostas();
        break;
      case 'nome':
        trocarFolha(folhaDoNome(atual.usuario));
        focar(um<HTMLElement>('#novo-nome'));
        break;
      case 'sair':
        fecharFolha();
        void deps.aoSair();
        break;
      case 'apagar':
        trocarFolha(folhaDeApagar(atual.usuario));
        break;
      case 'cancelar':
        trocarFolha(folhaDoPerfil(atual.usuario, atual.plano, atual.ficha));
        break;
      case 'confirmar':
        b.setAttribute('disabled', '');
        fecharFolha();
        void deps.aoApagar(atual.usuario);
        break;
    }
  });

  return { abrir };
}
