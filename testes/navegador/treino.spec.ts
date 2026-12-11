import { expect, test } from '@playwright/test';
import { CODIGO, abrir, abrirPerfil, criarUsuario } from './apoio';

test.beforeEach(async ({ page }) => {
  await abrir(page);
  await criarUsuario(page, 'Tiago', CODIGO);
  await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
});

test('um exercício abre o detalhe, e Escape devolve o foco', async ({ page }) => {
  const item = page.getByRole('button', { name: /Remada curvada/ });
  await item.click();
  const folha = page.getByRole('dialog');
  await expect(folha.getByRole('heading', { name: 'Remada curvada' })).toBeVisible();
  await expect(folha.getByText('Treino B, do minuto 9 ao 21')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(folha).toBeHidden();
  await expect(item).toBeFocused();
});

test('a faixa da semana troca de dia', async ({ page }) => {
  await page.getByRole('button', { name: 'quinta, futevôlei' }).click();
  await expect(page.getByRole('heading', { name: 'Futevôlei' })).toBeVisible();
  await expect(page.getByText('hoje', { exact: true })).toBeHidden();

  await page.getByRole('button', { name: 'sábado, descanso' }).click();
  await expect(page.getByRole('heading', { name: 'Descanso' })).toBeVisible();
  await page.getByRole('button', { name: /A seguir, segunda/ }).click();
  await expect(page.getByRole('heading', { name: 'Treino A' })).toBeVisible();
});

test('o objetivo mostra as fases em curso e o detalhe de cada uma', async ({ page }) => {
  await page.getByRole('button', { name: 'Objetivo' }).click();
  await expect(page.getByRole('heading', { name: 'Iniciando no futevôlei' })).toBeVisible();
  await page.getByRole('button', { name: /Elasticidade/ }).click();
  await expect(page.getByRole('dialog').getByText('Escada da corda')).toBeVisible();
});

test('o foco dá a volta dentro da folha de perfil', async ({ page }) => {
  await abrirPerfil(page, 'Tiago');
  const folha = page.getByRole('dialog');
  const botoes = ['Fechar', 'Mostrar resumo', 'Completar perfil', 'Suas respostas', 'Mudar nome', 'Sair', 'Apagar esta conta', 'Fechar'];
  for (const nome of botoes) {
    await page.keyboard.press('Tab');
    await expect(folha.getByRole('button', { name: nome })).toBeFocused();
  }
  await page.keyboard.press('Shift+Tab');
  await expect(folha.getByRole('button', { name: 'Apagar esta conta' })).toBeFocused();
});
