/* A folha que sobe do rodapé: detalhe de um item do treino, de uma fase ou do perfil. */
import { focar, um } from './util';

const folha = um<HTMLElement>('.folha');
const fundo = um<HTMLElement>('.fundo');
const conteudo = um<HTMLElement>('.conteudo', folha);

let ultimoFoco: Element | null = null;
let relogioFechar: number | undefined;

function semMovimento(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function folhaAberta(): boolean {
  return !folha.hidden;
}

/** "cheia": no telefone, a folha cobre a tela toda (as perguntas do perfil). */
export function abrirFolha(html: string, cheia = false): void {
  window.clearTimeout(relogioFechar);
  folha.classList.toggle('cheia', cheia);
  conteudo.innerHTML = html;
  ultimoFoco = document.activeElement;
  folha.hidden = false;
  fundo.hidden = false;
  folha.style.transform = '';
  folha.style.transition = '';
  folha.scrollTop = 0;
  document.documentElement.classList.add('travado');
  void folha.offsetHeight;
  folha.classList.add('on');
  fundo.classList.add('on');
  focar(folha);
}

/** Troca o conteúdo de uma folha já aberta, por exemplo para pedir uma confirmação. */
export function trocarFolha(html: string, cheia = false): void {
  if (folha.hidden) { abrirFolha(html, cheia); return; }
  folha.classList.toggle('cheia', cheia);
  conteudo.innerHTML = html;
  folha.scrollTop = 0;
  focar(folha);
}

export function fecharFolha(): void {
  if (folha.hidden) return;
  folha.style.transition = '';
  folha.style.transform = '';
  folha.classList.remove('on');
  fundo.classList.remove('on');
  document.documentElement.classList.remove('travado');
  const some = (): void => { folha.hidden = true; fundo.hidden = true; };
  window.clearTimeout(relogioFechar);
  if (semMovimento()) some(); else relogioFechar = window.setTimeout(some, 440);
  if (ultimoFoco instanceof HTMLElement && document.contains(ultimoFoco)) focar(ultimoFoco);
}

/* Arrastar a folha para baixo fecha, como numa folha nativa. */
let y0: number | null = null;
let dy = 0;
let arrastando = false;

folha.addEventListener('touchstart', (e) => {
  const toque = e.touches[0];
  y0 = toque && folha.scrollTop <= 0 ? toque.clientY : null;
  dy = 0;
  arrastando = false;
}, { passive: true });

folha.addEventListener('touchmove', (e) => {
  const toque = e.touches[0];
  if (y0 === null || !toque) return;
  dy = toque.clientY - y0;
  if (!arrastando) {
    if (dy > 6 && folha.scrollTop <= 0) {
      arrastando = true;
      folha.style.transition = 'none';
    } else {
      if (dy < -6) y0 = null;
      return;
    }
  }
  e.preventDefault();
  folha.style.transform = 'translateY(' + Math.max(0, dy) + 'px)';
}, { passive: false });

folha.addEventListener('touchend', () => {
  if (arrastando) {
    folha.style.transition = '';
    if (dy > 110) fecharFolha(); else folha.style.transform = '';
  }
  arrastando = false;
  y0 = null;
});

fundo.addEventListener('click', fecharFolha);
um<HTMLElement>('.fechar', folha).addEventListener('click', fecharFolha);

/** O que recebe foco dentro da folha, na ordem da tela. */
function focaveis(): HTMLElement[] {
  return Array.from(folha.querySelectorAll<HTMLElement>('button, a[href], input:not([tabindex="-1"]), select, textarea, summary'))
    .filter((el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0);
}

document.addEventListener('keydown', (e) => {
  if (folha.hidden) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    fecharFolha();
  } else if (e.key === 'Tab') {
    /* O foco dá a volta dentro da folha, sem escapar para a página atrás dela. */
    const lista = focaveis();
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    if (!primeiro || !ultimo) { e.preventDefault(); return; }
    const atual = document.activeElement;
    const fora = !(atual instanceof HTMLElement) || !lista.includes(atual);
    if (e.shiftKey && (fora || atual === primeiro)) { e.preventDefault(); focar(ultimo); }
    else if (!e.shiftKey && (fora || atual === ultimo)) { e.preventDefault(); focar(primeiro); }
  }
});
