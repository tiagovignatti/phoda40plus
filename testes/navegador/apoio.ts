import { expect, type Page } from '@playwright/test';

/** Uma quarta-feira, 9h em Brasília: dia de Treino B no plano embutido. */
export const QUARTA = new Date('2026-12-09T12:00:00Z');
export const CODIGO = 'tiago';

/** Abre o app com o relógio do navegador acertado para "quando". O tempo
    segue correndo a partir dali, então dois usuários nunca nascem no mesmo instante.
    "endereco" troca o servidor dos testes por outro. */
export async function abrir(page: Page, quando: Date = QUARTA, endereco = './'): Promise<void> {
  await page.clock.install({ time: quando });
  await page.goto(endereco);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** Preenche o formulário de criar usuário, que precisa estar na tela. */
export async function criarUsuario(page: Page, nome: string, codigo?: string): Promise<void> {
  await page.getByLabel('Nome').fill(nome);
  if (codigo !== undefined) {
    await page.getByText('Tenho um código de plano').click();
    await page.getByLabel('Código de plano').fill(codigo);
  }
  await page.getByRole('button', { name: 'Criar e entrar' }).click();
}

export async function abrirPerfil(page: Page, nome: string): Promise<void> {
  await page.getByRole('button', { name: 'Perfil de ' + nome }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: nome })).toBeVisible();
}

/** Do app para a tela de entrada, pela folha de perfil. */
export async function trocarDeUsuario(page: Page, nome: string): Promise<void> {
  await abrirPerfil(page, nome);
  await page.getByRole('button', { name: 'Trocar de usuário' }).click();
  await expect(page.getByText('Quem vai treinar?')).toBeVisible();
}

export function listaDeUsuarios(page: Page) {
  return page.locator('.usuarios .u-nome');
}
