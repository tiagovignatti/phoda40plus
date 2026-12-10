/* Pequenas ferramentas de texto, data e DOM usadas pelas telas. */
import type { DataISO, DiaDaSemana } from './tipos';

export function um<T extends Element>(seletor: string, raiz: ParentNode = document): T {
  const el = raiz.querySelector<T>(seletor);
  if (!el) throw new Error('Elemento ausente: ' + seletor);
  return el;
}

/** Põe o foco num elemento sem rolar a página até ele. */
export function focar(el: HTMLElement): void {
  try { el.focus({ preventScroll: true }); } catch { el.focus(); }
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export function esc(s: string | number): string {
  return String(s).replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);
}

export function maiuscula(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A seta à direita das linhas que abrem alguma coisa. */
export const SETA = '<svg class="seta" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6"/></svg>';

/** “Bom dia”, “Boa tarde” ou “Boa noite”, pela hora do aparelho. */
export function saudacao(d: Date): string {
  const h = d.getHours();
  return h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite';
}

/** “3 min” vira número em destaque com a unidade pequena ao lado. */
export function doseHTML(d: string): string {
  const i = d.indexOf(' ');
  return i < 0 ? esc(d) : esc(d.slice(0, i)) + '<i>' + esc(d.slice(i + 1)) + '</i>';
}

export const DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;
export const DOW_L = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const;
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** A semana na tela começa na segunda. */
export const ORDEM: readonly DiaDaSemana[] = [1, 2, 3, 4, 5, 6, 0];
const DIA_MS = 864e5;

export function diaDaSemana(d: Date): DiaDaSemana {
  return d.getDay() as DiaDaSemana;
}

export function meiaNoite(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function dia(iso: DataISO): Date {
  const [ano, mes, diaDoMes] = iso.split('-').map(Number);
  return new Date(ano ?? 0, (mes ?? 1) - 1, diaDoMes ?? 1);
}

/** Dias inteiros de b até a. */
export function dif(a: Date, b: Date): number {
  return Math.round((meiaNoite(a).getTime() - meiaNoite(b).getTime()) / DIA_MS);
}

export function mais(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function mesCurto(d: Date): string {
  return MES[d.getMonth()] ?? '';
}

/** “7 dez” */
export function curta(d: Date): string {
  return d.getDate() + ' ' + mesCurto(d);
}

/** “7 de dezembro” */
export function longa(d: Date): string {
  return d.getDate() + ' de ' + (MES_L[d.getMonth()] ?? '');
}

/** Liga os formulários com data-form="nome" a uma função: no botão marcado
    com data-enviar e na tecla Enter dos campos. Não depende do envio nativo
    do navegador, que um quadro isolado (a prévia da página dentro de outro
    app, por exemplo) pode bloquear. */
export function aoEnviar(nome: string, tratar: (form: HTMLFormElement) => void): void {
  const formDe = (alvo: EventTarget | null): HTMLFormElement | null =>
    (alvo instanceof Element ? alvo.closest<HTMLFormElement>('form[data-form="' + nome + '"]') : null);
  document.addEventListener('submit', (e) => { if (formDe(e.target)) e.preventDefault(); });
  document.addEventListener('click', (e) => {
    const botao = e.target instanceof Element ? e.target.closest('button[data-enviar]') : null;
    const form = formDe(botao);
    if (form) tratar(form);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !(e.target instanceof HTMLInputElement)) return;
    const form = formDe(e.target);
    if (!form) return;
    e.preventDefault();
    tratar(form);
  });
}
