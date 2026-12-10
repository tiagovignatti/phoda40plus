/* O documento de cada usuário: criar, validar, migrar e virar arquivo de
   backup. Nada aqui toca na tela nem no armazenamento. */
import type { Backup, RefPlano, Usuario } from './tipos';

export const VERSAO_DO_DOCUMENTO = 1;
export const TAMANHO_MAXIMO_DO_NOME = 40;
const TAMANHO_MAXIMO_DO_ARQUIVO = 1_000_000;

/** Dados que não têm o formato esperado. A mensagem pode ir para a tela. */
export class ErroDeFormato extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroDeFormato';
  }
}

export function novoId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Tira espaços sobrando e caracteres de controle. */
export function limparNome(bruto: string): string {
  return bruto.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

function mesmoNome(a: string, b: string): boolean {
  return a.toLocaleLowerCase('pt-BR') === b.toLocaleLowerCase('pt-BR');
}

/** O problema de um nome já limpo, em palavras para a tela, ou null se ele serve. */
export function problemaNoNome(nome: string, outrosNomes: readonly string[]): string | null {
  if (!nome) return 'Escreva um nome.';
  if (Array.from(nome).length > TAMANHO_MAXIMO_DO_NOME) return 'Use até ' + TAMANHO_MAXIMO_DO_NOME + ' caracteres.';
  if (outrosNomes.some((outro) => mesmoNome(outro, nome))) return 'Já existe um usuário com esse nome neste aparelho.';
  return null;
}

/** “Ana” já existe? Vira “Ana 2”, “Ana 3”… */
export function nomeLivre(nome: string, outrosNomes: readonly string[]): string {
  if (!outrosNomes.some((outro) => mesmoNome(outro, nome))) return nome;
  for (let n = 2; ; n++) {
    const sufixo = ' ' + n;
    const candidato = Array.from(nome).slice(0, TAMANHO_MAXIMO_DO_NOME - sufixo.length).join('').trimEnd() + sufixo;
    if (!outrosNomes.some((outro) => mesmoNome(outro, candidato))) return candidato;
  }
}

export function inicial(nome: string): string {
  const primeira = Array.from(nome.trim())[0];
  return primeira ? primeira.toLocaleUpperCase('pt-BR') : '?';
}

export function novoUsuario(nome: string, plano: RefPlano | null, agora: Date): Usuario {
  const quando = agora.toISOString();
  return { versao: 1, id: novoId(), perfil: { nome, criadoEm: quando }, plano, atualizadoEm: quando };
}

function objeto(valor: unknown): Record<string, unknown> | null {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null;
}

function dataISO(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const tempo = Date.parse(valor);
  return Number.isNaN(tempo) ? null : new Date(tempo).toISOString();
}

function refPlano(valor: unknown): RefPlano | null {
  if (valor === null || valor === undefined) return null;
  const d = objeto(valor);
  if (!d || d.origem !== 'embutido' || typeof d.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(d.id)) {
    throw new ErroDeFormato('O plano guardado nesses dados não tem um formato conhecido.');
  }
  return { origem: 'embutido', id: d.id };
}

/** Confere dados vindos do aparelho ou de um arquivo e devolve o documento
    na versão atual, só com os campos conhecidos. Lança ErroDeFormato. */
export function migrar(bruto: unknown): Usuario {
  const d = objeto(bruto);
  const versao = d?.versao;
  if (!d || typeof versao !== 'number' || !Number.isInteger(versao) || versao < 1) {
    throw new ErroDeFormato('Esses dados não são de um usuário do Phoda 40+.');
  }
  if (versao > VERSAO_DO_DOCUMENTO) {
    throw new ErroDeFormato('Esses dados vieram de uma versão mais nova do app. Atualize o app e tente de novo.');
  }
  /* Versão 1 é a atual. Quando o formato mudar, as conversões entram aqui,
     uma por versão, antes da conferência abaixo. */
  const perfil = objeto(d.perfil);
  const nome = typeof perfil?.nome === 'string' ? limparNome(perfil.nome) : '';
  const criadoEm = dataISO(perfil?.criadoEm);
  if (typeof d.id !== 'string' || !/^[a-z0-9]{8,64}$/.test(d.id) || !criadoEm || problemaNoNome(nome, [])) {
    throw new ErroDeFormato('Os dados desse usuário estão incompletos.');
  }
  return {
    versao: 1,
    id: d.id,
    perfil: { nome, criadoEm },
    plano: refPlano(d.plano),
    atualizadoEm: dataISO(d.atualizadoEm) ?? criadoEm,
  };
}

/* ───────── Backup ───────── */

export function paraBackup(usuario: Usuario, agora: Date): string {
  const backup: Backup = { app: 'phoda40plus', tipo: 'usuario', formato: 1, exportadoEm: agora.toISOString(), usuario };
  return JSON.stringify(backup, null, 2) + '\n';
}

/** Lê o texto de um arquivo de backup. Lança ErroDeFormato. */
export function deBackup(texto: string): Usuario {
  let bruto: unknown = null;
  if (texto.length <= TAMANHO_MAXIMO_DO_ARQUIVO) {
    try { bruto = JSON.parse(texto); } catch { /* cai na mensagem abaixo */ }
  }
  const d = objeto(bruto);
  if (!d || d.app !== 'phoda40plus' || d.tipo !== 'usuario' || typeof d.formato !== 'number' || d.formato < 1) {
    throw new ErroDeFormato('Esse arquivo não é um backup do Phoda 40+.');
  }
  if (d.formato > 1) {
    throw new ErroDeFormato('Esse backup veio de uma versão mais nova do app. Atualize o app e tente de novo.');
  }
  return migrar(d.usuario);
}

/** “phoda40plus-ana-maria-2026-12-09.json” */
export function nomeDoArquivoDeBackup(usuario: Usuario, agora: Date): string {
  const nome = usuario.perfil.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const data = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  return ['phoda40plus', nome || 'usuario', data].join('-') + '.json';
}
