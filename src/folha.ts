/* A folha que sobe do rodapé com o detalhe de um item. */
import { um } from './util';

const folha = um<HTMLElement>('.folha');
const fundo = um<HTMLElement>('.fundo');
const conteudo = um<HTMLElement>('.conteudo', folha);

let ultimoFoco: Element | null = null;
let relogioFechar: number | undefined;

function semMovimento(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function focar(el: HTMLElement): void {
  try { el.focus({ preventScroll: true }); } catch { el.focus(); }
}

export function folhaAberta(): boolean {
  return !folha.hidden;
}

export function abrirFolha(html: string): void {
  window.clearTimeout(relogioFechar);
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

export function fecharFolha(): void {
  if (folha.hidden) return;
  folha.style.transition = '';
  folha.style.transform = '';
  folha.classList.remove('on');
  fundo.classList.remove('on');
  document.documentElement.classList.remove('travado');
  const some = (): void => { folha.hidden = true; fundo.hidden = true; };
  window.clearTimeout(relogioFechar);
  if (semMovimento()) some(); else relogioFechar = window.setTimeout(some, 320);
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

document.addEventListener('keydown', (e) => {
  if (folha.hidden) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    fecharFolha();
  } else if (e.key === 'Tab') {
    e.preventDefault();
    focar(um<HTMLElement>('.fechar', folha));
  }
});
