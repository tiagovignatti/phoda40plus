/* Os planos que vêm com o app. Um usuário novo começa sem plano; quem tem o
   código de um plano embutido liga esse plano ao seu usuário. O código não é
   segredo (está no código da página): só evita que o plano de uma pessoa
   apareça para todo mundo. */
import { PLANO } from './plano';
import type { Plano, Usuario } from './tipos';

const EMBUTIDOS: readonly Plano[] = [PLANO];

export function normalizarCodigo(bruto: string): string {
  return bruto.trim().toLowerCase();
}

export function planoPorCodigo(codigo: string): Plano | null {
  const id = normalizarCodigo(codigo);
  return EMBUTIDOS.find((p) => p.id === id) ?? null;
}

/** O plano de um usuário, ou null se ele não tem plano ou se o plano saiu do app. */
export function planoDe(usuario: Usuario): Plano | null {
  return usuario.plano ? planoPorCodigo(usuario.plano.id) : null;
}
