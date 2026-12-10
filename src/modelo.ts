/* O documento de cada usuário: criar, validar, migrar e virar arquivo de
   backup. Nada aqui toca na tela nem no armazenamento. */
import type { Backup, Conta, RefPlano, Usuario } from './tipos';

export const VERSAO_DO_DOCUMENTO = 2;
export const TAMANHO_MAXIMO_DO_NOME = 40;
export const TAMANHO_MAXIMO_DO_EMAIL = 254;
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

/** O problema de um nome já limpo, em palavras para a tela, ou null se ele serve. */
export function problemaNoNome(nome: string): string | null {
  if (!nome) return 'Escreva um nome.';
  if (Array.from(nome).length > TAMANHO_MAXIMO_DO_NOME) return 'Use até ' + TAMANHO_MAXIMO_DO_NOME + ' caracteres.';
  return null;
}

/** Sem espaços nas pontas e em minúsculas: “ Tiago@Gmail.com” e “tiago@gmail.com” são a mesma conta. */
export function limparEmail(bruto: string): string {
  return bruto.normalize('NFC').trim().toLowerCase();
}

/** Só confere a forma: sem confirmação, quem digita o email entra. */
export function problemaNoEmail(email: string): string | null {
  if (!email) return 'Escreva seu email.';
  if (email.length > TAMANHO_MAXIMO_DO_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(email)) {
    return 'Esse email não parece completo. Confira e tente de novo.';
  }
  return null;
}

export function inicial(nome: string): string {
  const primeira = Array.from(nome.trim())[0];
  return primeira ? primeira.toLocaleUpperCase('pt-BR') : '?';
}

export function novoUsuario(conta: Conta, nome: string, plano: RefPlano | null, agora: Date): Usuario {
  const quando = agora.toISOString();
  return { versao: 2, id: novoId(), conta, perfil: { nome, criadoEm: quando }, plano, atualizadoEm: quando };
}

/** A mesma conta, com uma mudança e a hora dela. */
export function mudado(usuario: Usuario, mudanca: Partial<Pick<Usuario, 'conta' | 'plano'>> & { nome?: string }, agora: Date): Usuario {
  const { nome, ...resto } = mudanca;
  return {
    ...usuario,
    ...resto,
    perfil: nome === undefined ? usuario.perfil : { ...usuario.perfil, nome },
    atualizadoEm: agora.toISOString(),
  };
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

function conta(valor: unknown): Conta | null {
  const d = objeto(valor);
  const email = typeof d?.email === 'string' ? limparEmail(d.email) : '';
  if (!d || problemaNoEmail(email)) return null;
  if (d.google === undefined) return { email };
  const g = objeto(d.google);
  if (!g || typeof g.sub !== 'string' || !/^[0-9A-Za-z_-]{1,255}$/.test(g.sub)) return null;
  return { email, google: { sub: g.sub } };
}

/** Confere dados vindos do aparelho ou de um arquivo e devolve o documento
    na versão atual, só com os campos conhecidos. Lança ErroDeFormato. */
export function migrar(bruto: unknown): Usuario {
  const d = objeto(bruto);
  const versao = d?.versao;
  if (!d || typeof versao !== 'number' || !Number.isInteger(versao) || versao < 1) {
    throw new ErroDeFormato('Esses dados não são de um usuário do Prumo.');
  }
  if (versao > VERSAO_DO_DOCUMENTO) {
    throw new ErroDeFormato('Esses dados vieram de uma versão mais nova do app. Atualize o app e tente de novo.');
  }
  /* A versão 1 não tinha conta. Não há como inventar um email, então esses
     perfis ficam de fora: quem usava entra de novo e importa o backup. */
  if (versao < 2) throw new ErroDeFormato('Esse perfil é de antes do login por email.');
  const perfil = objeto(d.perfil);
  const nome = typeof perfil?.nome === 'string' ? limparNome(perfil.nome) : '';
  const criadoEm = dataISO(perfil?.criadoEm);
  const aConta = conta(d.conta);
  if (typeof d.id !== 'string' || !/^[a-z0-9]{8,64}$/.test(d.id) || !criadoEm || !aConta || problemaNoNome(nome)) {
    throw new ErroDeFormato('Os dados desse usuário estão incompletos.');
  }
  return {
    versao: 2,
    id: d.id,
    conta: aConta,
    perfil: { nome, criadoEm },
    plano: refPlano(d.plano),
    atualizadoEm: dataISO(d.atualizadoEm) ?? criadoEm,
  };
}

/* ───────── Backup ───────── */

export function paraBackup(usuario: Usuario, agora: Date): string {
  const backup: Backup = { app: 'prumo', tipo: 'usuario', formato: 2, exportadoEm: agora.toISOString(), usuario };
  return JSON.stringify(backup, null, 2) + '\n';
}

/** O que um arquivo de backup traz: a conta inteira (formato 2) ou, de um
    backup de antes do login por email (formato 1), só o plano. */
export type LidoDoBackup =
  | { tipo: 'conta'; usuario: Usuario }
  | { tipo: 'antigo'; plano: RefPlano | null };

/** Lê o texto de um arquivo de backup. Lança ErroDeFormato. */
export function deBackup(texto: string): LidoDoBackup {
  let bruto: unknown = null;
  if (texto.length <= TAMANHO_MAXIMO_DO_ARQUIVO) {
    try { bruto = JSON.parse(texto); } catch { /* cai na mensagem abaixo */ }
  }
  const d = objeto(bruto);
  if (!d || (d.app !== 'prumo' && d.app !== 'phoda40plus') || d.tipo !== 'usuario' || typeof d.formato !== 'number' || d.formato < 1) {
    throw new ErroDeFormato('Esse arquivo não é um backup do Prumo.');
  }
  if (d.formato > 2) {
    throw new ErroDeFormato('Esse backup veio de uma versão mais nova do app. Atualize o app e tente de novo.');
  }
  if (d.formato === 1) {
    const u = objeto(d.usuario);
    if (!u) throw new ErroDeFormato('Esse arquivo não é um backup do Prumo.');
    return { tipo: 'antigo', plano: refPlano(u.plano) };
  }
  return { tipo: 'conta', usuario: migrar(d.usuario) };
}

/** “prumo-ana-maria-2026-12-09.json” */
export function nomeDoArquivoDeBackup(usuario: Usuario, agora: Date): string {
  const nome = usuario.perfil.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const data = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  return ['prumo', nome || 'usuario', data].join('-') + '.json';
}
