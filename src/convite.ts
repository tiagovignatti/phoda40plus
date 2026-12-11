/* As perguntas que montam a ficha: o convite que aparece depois de uns
   minutos sem ninguém mexer no app, a folha de cada pergunta e a lista do
   que já foi respondido. */
import { TAMANHO_MAXIMO_DA_RESPOSTA, adiada, comFato, fatoAtual, semChave } from './ficha';
import { fecharFolha, folhaAberta, trocarFolha } from './folha';
import { PERGUNTAS, lerResposta, mostrar, perguntaPorId, progresso, proxima, respostaDe, type Pergunta } from './perguntas';
import type { Ficha } from './tipos';
import { SETA, aoEnviar, curta, dia, esc, focar, um } from './util';

/** Sem ninguém mexer por este tempo, o app faz uma pergunta. */
export const OCIO_MS = 3 * 60 * 1000;
/** Depois de um “Agora não”, o app fica este tempo sem convidar. */
const SILENCIO_MS = 60 * 60 * 1000;
/** A pergunta recusada só volta depois deste tempo. */
const ADIADA_MS = 24 * 60 * 60 * 1000;
const CONFERIR_A_CADA_MS = 15 * 1000;

interface Dependencias {
  /** false quando o navegador não deixou guardar os dados. */
  duravel: boolean;
  /** A ficha de quem está com a sessão aberta, ou null se ninguém entrou. */
  ficha(): Ficha | null;
  /** Guarda a ficha. false se o aparelho recusou. */
  guardar(ficha: Ficha): Promise<boolean>;
}

export interface Convite {
  /** Abre a próxima pergunta na folha. */
  perguntar(): void;
  /** Abre a lista do que já foi respondido. */
  verRespostas(): void;
  /** Ao sair da conta: some o convite. */
  esconder(): void;
}

/** De onde a pessoa chegou à pergunta: pela fila ou pela lista de respostas. */
type Caminho = 'fila' | 'lista';

export function criarConvite(deps: Dependencias): Convite {
  const cartao = um<HTMLElement>('.convite');
  const cartaoTexto = um<HTMLElement>('.cv-texto', cartao);
  const cartaoConta = um<HTMLElement>('.cv-conta', cartao);
  let ultimaVezQueMexeu = Date.now();
  /** A pergunta que está no convite. */
  let convidada: string | null = null;
  let caminho: Caminho = 'fila';

  function conta(ficha: Ficha, agora: Date): string {
    const { feitas, total } = progresso(ficha, agora);
    return feitas + ' de ' + total + ' respondidas';
  }

  function rodape(ficha: Ficha, agora: Date): string {
    return '<p class="miudo">' + conta(ficha, agora) + '.' + (deps.duravel ? ' As respostas ficam só neste aparelho.' : '') + '</p>';
  }

  function folhaDaPergunta(pergunta: Pergunta, ficha: Ficha, agora: Date, guardou = false): string {
    const atual = fatoAtual(ficha, pergunta.id);
    const valida = respostaDe(ficha, pergunta, agora);
    let corpo: string;
    if (pergunta.tipo === 'escolha') {
      corpo = '<ul class="acoes opcoes">' + pergunta.opcoes.map((o) =>
        '<li><button type="button" data-opcao="' + esc(o.valor) + '"' + (valida?.valor === o.valor ? ' aria-pressed="true"' : '') + '>' +
        '<span>' + esc(o.rotulo) + '</span></button></li>').join('') + '</ul>' +
        '<p class="erro" id="resposta-erro" role="alert" hidden></p>';
    } else {
      const numero = pergunta.tipo === 'numero';
      const unidade = numero && pergunta.unidade ? ' (' + (pergunta.metros ? 'm' : pergunta.unidade) + ')' : '';
      const valor = !atual ? '' : numero ? mostrar(pergunta, atual.valor).replace(/ [a-z]+$/, '') : String(atual.valor);
      corpo = '<div class="campo"><label for="resposta">' + esc(pergunta.rotulo + unidade) + '</label>' +
        '<input id="resposta" name="resposta" type="text" value="' + esc(valor) + '"' +
        (numero ? ' inputmode="decimal" maxlength="7" autocomplete="off"'
          : ' maxlength="' + TAMANHO_MAXIMO_DA_RESPOSTA + '" autocomplete="off" autocapitalize="sentences"' +
            (pergunta.exemplo ? ' placeholder="' + esc(pergunta.exemplo) + '"' : '')) +
        ' enterkeyhint="done" aria-describedby="resposta-erro"></div>' +
        '<p class="erro" id="resposta-erro" role="alert" hidden></p>' +
        '<button class="botao" type="button" data-enviar="1">Guardar</button>' +
        (pergunta.tipo === 'texto' && pergunta.nenhum
          ? '<button class="botao suave" type="button" data-rapida="' + esc(pergunta.nenhum) + '">' + esc(pergunta.nenhum) + '</button>' : '');
    }
    return (guardou ? '<p class="guardou" role="status">Guardado. Mais uma?</p>' : '') +
      '<h2 id="folha-titulo">' + esc(pergunta.texto) + '</h2>' +
      '<p class="onde">' + esc(pergunta.porque) + '</p>' +
      '<form class="formulario" data-form="resposta" data-pergunta="' + esc(pergunta.id) + '" novalidate>' + corpo + '</form>' +
      '<div class="fila-botoes">' +
      (caminho === 'lista'
        ? '<button class="botao-texto" type="button" data-pergunta-acao="lista">Voltar</button>' +
          (atual ? '<button class="botao-texto perigo" type="button" data-pergunta-acao="apagar" data-pergunta="' + esc(pergunta.id) + '">Apagar resposta</button>' : '')
        : '<button class="botao-texto" type="button" data-pergunta-acao="depois" data-pergunta="' + esc(pergunta.id) + '">Agora não</button>') +
      '</div>' + rodape(ficha, agora);
  }

  function folhaEmDia(ficha: Ficha, agora: Date): string {
    return '<h2 id="folha-titulo">Perfil em dia</h2>' +
      '<p class="corrido">Não há pergunta esperando resposta. Algumas voltam com o tempo, como o peso e a semana.</p>' +
      '<button class="botao suave" type="button" data-pergunta-acao="lista">Ver respostas</button>' + rodape(ficha, agora);
  }

  function folhaDaLista(ficha: Ficha, agora: Date): string {
    const linhas = PERGUNTAS.flatMap((p) => {
      const fato = fatoAtual(ficha, p.id);
      if (!fato) return [];
      const vencida = !respostaDe(ficha, p, agora);
      return ['<li><button class="resposta" type="button" data-resposta="' + esc(p.id) + '">' +
        '<span class="r-texto"><span class="r-rotulo">' + esc(p.rotulo) + '</span>' +
        '<span class="r-valor">' + esc(mostrar(p, fato.valor)) + '</span>' +
        '<span class="r-data">' + esc((vencida ? 'Vencida, de ' : 'De ') + curta(dia(fato.em))) + '</span></span>' + SETA + '</button></li>'];
    });
    return '<h2 id="folha-titulo">Suas respostas</h2>' +
      (linhas.length
        ? '<p class="onde">Toque numa resposta para mudar ou apagar.</p><ul class="acoes respostas">' + linhas.join('') + '</ul>'
        : '<p class="corrido">Você ainda não respondeu nenhuma pergunta.</p>') +
      '<div class="fila-botoes"><button class="botao-texto" type="button" data-perfil-acao="cancelar">Voltar ao perfil</button></div>' +
      rodape(ficha, agora);
  }

  function esconderCartao(): void {
    cartao.hidden = true;
    convidada = null;
  }

  function abrirPergunta(pergunta: Pergunta, por: Caminho, guardou = false): void {
    const ficha = deps.ficha();
    if (!ficha) return;
    caminho = por;
    esconderCartao();
    trocarFolha(folhaDaPergunta(pergunta, ficha, new Date(), guardou), true);
    const campo = document.querySelector<HTMLElement>('.folha #resposta');
    if (campo && !guardou) focar(campo);
  }

  function abrirProxima(guardou = false): void {
    const ficha = deps.ficha();
    if (!ficha) return;
    const agora = new Date();
    const pergunta = proxima(ficha, agora);
    if (pergunta) abrirPergunta(pergunta, 'fila', guardou);
    else { esconderCartao(); trocarFolha(folhaEmDia(ficha, agora), true); }
  }

  function abrirLista(): void {
    const ficha = deps.ficha();
    if (!ficha) return;
    esconderCartao();
    trocarFolha(folhaDaLista(ficha, new Date()), true);
  }

  function acusar(problema: string): void {
    const erro = document.querySelector<HTMLElement>('.folha #resposta-erro');
    const campo = document.querySelector<HTMLInputElement>('.folha #resposta');
    if (erro) { erro.textContent = problema; erro.hidden = false; }
    if (campo) { campo.setAttribute('aria-invalid', 'true'); focar(campo); }
  }

  async function responder(id: string, bruto: string): Promise<void> {
    const ficha = deps.ficha();
    const pergunta = perguntaPorId(id);
    if (!ficha || !pergunta) return;
    const agora = new Date();
    const lido = lerResposta(pergunta, bruto, agora);
    if ('problema' in lido) { acusar(lido.problema); return; }
    if (!await deps.guardar(comFato(ficha, pergunta.id, lido.valor, agora))) {
      acusar('Não deu para guardar a resposta neste aparelho. Tente de novo.');
      return;
    }
    if (caminho === 'lista') abrirLista(); else abrirProxima(true);
  }

  async function deixarParaDepois(id: string): Promise<void> {
    const ficha = deps.ficha();
    esconderCartao();
    if (!ficha) return;
    const agora = new Date();
    /* Se o aparelho recusar, a pergunta só volta mais cedo. */
    await deps.guardar(adiada(ficha, id, new Date(agora.getTime() + ADIADA_MS), new Date(agora.getTime() + SILENCIO_MS), agora));
  }

  async function apagar(id: string): Promise<void> {
    const ficha = deps.ficha();
    if (!ficha) return;
    if (await deps.guardar(semChave(ficha, id, new Date()))) abrirLista();
    else acusar('Não deu para apagar a resposta neste aparelho. Tente de novo.');
  }

  aoEnviar('resposta', (form) => {
    const campo = form.querySelector<HTMLInputElement>('input[name="resposta"]');
    if (campo) void responder(form.dataset.pergunta ?? '', campo.value);
  });

  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('button') : null;
    if (!b || !deps.ficha()) return;
    const dados = b.dataset;
    const form = b.closest<HTMLFormElement>('form[data-form="resposta"]');
    if (dados.opcao !== undefined && form) {
      void responder(form.dataset.pergunta ?? '', dados.opcao);
    } else if (dados.rapida !== undefined && form) {
      void responder(form.dataset.pergunta ?? '', dados.rapida);
    } else if (dados.resposta) {
      const pergunta = perguntaPorId(dados.resposta);
      if (pergunta) abrirPergunta(pergunta, 'lista');
    } else if (dados.perguntaAcao === 'lista') {
      abrirLista();
    } else if (dados.perguntaAcao === 'apagar') {
      void apagar(dados.pergunta ?? '');
    } else if (dados.perguntaAcao === 'depois') {
      fecharFolha();
      void deixarParaDepois(dados.pergunta ?? '');
    } else if (dados.convite === 'responder') {
      const pergunta = convidada ? perguntaPorId(convidada) : null;
      if (pergunta) abrirPergunta(pergunta, 'fila'); else esconderCartao();
    } else if (dados.convite === 'depois') {
      if (convidada) void deixarParaDepois(convidada);
    }
  });

  /* O ócio: nenhum toque, tecla ou rolagem por alguns minutos. O tempo com
     o telefone bloqueado conta, então o convite também aparece na volta. */
  const mexeu = (): void => { ultimaVezQueMexeu = Date.now(); };
  for (const tipo of ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const) {
    document.addEventListener(tipo, mexeu, { capture: true, passive: true });
  }

  function conferir(): void {
    const ficha = deps.ficha();
    if (!ficha) { if (!cartao.hidden) esconderCartao(); return; }
    if (document.hidden || folhaAberta() || !cartao.hidden) return;
    const agora = new Date();
    if (agora.getTime() - ultimaVezQueMexeu < OCIO_MS) return;
    if (ficha.silencioAte && ficha.silencioAte > agora.toISOString()) return;
    const pergunta = proxima(ficha, agora);
    if (!pergunta) return;
    convidada = pergunta.id;
    cartaoTexto.textContent = pergunta.texto;
    cartaoConta.textContent = 'Para o seu perfil. ' + conta(ficha, agora) + '.';
    cartao.hidden = false;
  }
  window.setInterval(conferir, CONFERIR_A_CADA_MS);
  document.addEventListener('visibilitychange', conferir);

  return {
    perguntar() { abrirProxima(); },
    verRespostas: abrirLista,
    esconder() {
      esconderCartao();
      mexeu();
    },
  };
}
