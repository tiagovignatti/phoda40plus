/* A ficha de um usuário: o que ele contou sobre si. Criar, validar e mudar.
   Nada aqui toca na tela nem no armazenamento. */
import { ErroDeFormato, dataISO, objeto } from './modelo';
import type { DataISO, Fato, Ficha } from './tipos';

export const TAMANHO_MAXIMO_DA_RESPOSTA = 120;
/* Peso e humor da semana se repetem: guarda a história, mas não para sempre. */
const FATOS_POR_CHAVE = 60;

/** O dia do aparelho, sem hora: “2026-12-09”. */
export function diaLocal(d: Date): DataISO {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export function novaFicha(id: string, agora: Date): Ficha {
  return { versao: 1, id, fatos: [], adiadas: {}, silencioAte: null, atualizadoEm: agora.toISOString() };
}

function fato(bruto: unknown): Fato | null {
  const d = objeto(bruto);
  const registradoEm = dataISO(d?.registradoEm);
  if (!d || !registradoEm || typeof d.chave !== 'string' || !/^[a-z0-9-]{1,40}$/.test(d.chave)) return null;
  if (typeof d.em !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.em) || d.origem !== 'resposta') return null;
  const valor = d.valor;
  const serve = typeof valor === 'number' ? Number.isFinite(valor)
    : typeof valor === 'string' && valor.length > 0 && valor.length <= TAMANHO_MAXIMO_DA_RESPOSTA;
  if (!serve) return null;
  return { chave: d.chave, valor: valor as string | number, em: d.em, origem: 'resposta', registradoEm };
}

/** Confere uma ficha vinda do aparelho e devolve só os campos conhecidos.
    Um fato estragado fica de fora; uma ficha que não é ficha lança ErroDeFormato. */
export function migrarFicha(bruto: unknown): Ficha {
  const d = objeto(bruto);
  if (!d || d.versao !== 1 || typeof d.id !== 'string' || !/^[a-z0-9]{8,64}$/.test(d.id) || !Array.isArray(d.fatos)) {
    throw new ErroDeFormato('Esses dados não são uma ficha do Prumo.');
  }
  const adiadas: Record<string, string> = {};
  for (const [id, ate] of Object.entries(objeto(d.adiadas) ?? {})) {
    const quando = dataISO(ate);
    if (quando && /^[a-z0-9-]{1,40}$/.test(id)) adiadas[id] = quando;
  }
  return {
    versao: 1,
    id: d.id,
    fatos: d.fatos.map(fato).filter((f): f is Fato => f !== null),
    adiadas,
    silencioAte: dataISO(d.silencioAte),
    atualizadoEm: dataISO(d.atualizadoEm) ?? new Date(0).toISOString(),
  };
}

/** A resposta mais nova para essa pergunta. */
export function fatoAtual(ficha: Ficha, chave: string): Fato | null {
  for (let i = ficha.fatos.length - 1; i >= 0; i--) {
    const f = ficha.fatos[i];
    if (f && f.chave === chave) return f;
  }
  return null;
}

/** A ficha com uma resposta nova. Quem respondeu não tem mais a pergunta adiada. */
export function comFato(ficha: Ficha, chave: string, valor: string | number, agora: Date): Ficha {
  const novo: Fato = { chave, valor, em: diaLocal(agora), origem: 'resposta', registradoEm: agora.toISOString() };
  const daChave = ficha.fatos.filter((f) => f.chave === chave);
  const sobrando = new Set(daChave.slice(0, Math.max(0, daChave.length + 1 - FATOS_POR_CHAVE)));
  const { [chave]: _, ...adiadas } = ficha.adiadas;
  return { ...ficha, fatos: [...ficha.fatos.filter((f) => !sobrando.has(f)), novo], adiadas, atualizadoEm: agora.toISOString() };
}

/** A ficha sem nenhuma resposta para essa pergunta. */
export function semChave(ficha: Ficha, chave: string, agora: Date): Ficha {
  return { ...ficha, fatos: ficha.fatos.filter((f) => f.chave !== chave), atualizadoEm: agora.toISOString() };
}

/** Deixa uma pergunta para depois e pede silêncio por um tempo. */
export function adiada(ficha: Ficha, chave: string, perguntaAte: Date, silencioAte: Date, agora: Date): Ficha {
  return {
    ...ficha,
    adiadas: { ...ficha.adiadas, [chave]: perguntaAte.toISOString() },
    silencioAte: silencioAte.toISOString(),
    atualizadoEm: agora.toISOString(),
  };
}
