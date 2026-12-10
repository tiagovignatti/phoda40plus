import { expect, type Page } from '@playwright/test';

/** Uma quarta-feira, 9h em Brasília: dia de Treino B no plano embutido. */
export const QUARTA = new Date('2026-12-09T12:00:00Z');
export const CODIGO = 'tiago';

/** Abre o app com o relógio do navegador acertado para "quando". O tempo
    segue correndo a partir dali, então dois usuários nunca nascem no mesmo instante.
    "endereco" troca o servidor dos testes por outro. */
export async function abrir(page: Page, quando: Date = QUARTA, endereco = './', opcoes: { google?: boolean } = {}): Promise<void> {
  /* Os testes não falam com o Google de verdade: sem a biblioteca, o botão
     dele não aparece. Os testes do Google instalam uma biblioteca falsa. */
  if (!opcoes.google) await page.route('https://accounts.google.com/**', (rota) => rota.abort());
  await page.clock.install({ time: quando });
  await page.goto(endereco);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** “Ana Maria” vira ana.maria@exemplo.com. */
export function emailDe(nome: string): string {
  return nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '.') + '@exemplo.com';
}

/** Cria uma conta pelo email. A tela de entrar com email precisa estar aberta. */
export async function criarUsuario(page: Page, nome: string, codigo?: string, email = emailDe(nome)): Promise<void> {
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Continuar com email' }).click();
  await expect(page.getByText('Entrando como ' + email + '.')).toBeVisible();
  await page.getByLabel('Como quer ser chamado?').fill(nome);
  if (codigo !== undefined) {
    await page.getByText('Tenho um código de plano').click();
    await page.getByLabel('Código de plano').fill(codigo);
  }
  await page.getByRole('button', { name: 'Criar conta e entrar' }).click();
}

export async function abrirPerfil(page: Page, nome: string): Promise<void> {
  await page.getByRole('button', { name: 'Perfil de ' + nome }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: nome })).toBeVisible();
}

/** Do app para a lista de contas, pela folha de perfil. */
export async function sair(page: Page, nome: string): Promise<void> {
  await abrirPerfil(page, nome);
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByText('Quem vai treinar?')).toBeVisible();
}

export function listaDeUsuarios(page: Page) {
  return page.locator('.usuarios .u-nome');
}
