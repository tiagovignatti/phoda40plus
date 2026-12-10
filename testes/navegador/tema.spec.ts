import { expect, test, type Page } from '@playwright/test';
import { CODIGO, abrir, abrirPerfil, criarUsuario } from './apoio';

test('a saudação diz a hora do dia e quem entrou', async ({ page }) => {
  await abrir(page);
  await criarUsuario(page, 'Tiago', CODIGO);
  await expect(page.getByText('Bom dia, Tiago')).toBeVisible();
  await expect(page.getByText('Quarta, 9 de dezembro')).toBeVisible();
});

test('o tema é claro ou escuro conforme o aparelho', async ({ page }) => {
  const fundo = (): Promise<string> => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await abrir(page);
  expect(await fundo()).toBe('rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await fundo()).toBe('rgb(0, 0, 0)');
});

test.describe('na tela mais estreita, com a letra no maior tamanho', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  /** O que passa da largura: a página inteira ou algum cartão que corta o conteúdo. */
  async function estouros(page: Page): Promise<string[]> {
    return page.evaluate(() => {
      const achados: string[] = [];
      const raiz = document.documentElement;
      if (raiz.scrollWidth > raiz.clientWidth) achados.push('página: ' + raiz.scrollWidth + ' > ' + raiz.clientWidth);
      document.querySelectorAll<HTMLElement>('#tela *, .folha, .folha *, .abas *').forEach((el) => {
        if (el.classList.contains('sr')) return; /* escondido de propósito, só para leitor de tela */
        if (getComputedStyle(el).overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) {
          achados.push(el.className + ': ' + el.scrollWidth + ' > ' + el.clientWidth);
        }
        const caixa = el.getBoundingClientRect();
        if (caixa.width > 0 && (caixa.right > raiz.clientWidth + 0.5 || caixa.left < -0.5)) {
          achados.push(el.className + ' sai da tela: ' + Math.round(caixa.left) + ' a ' + Math.round(caixa.right));
        }
      });
      return achados;
    });
  }

  test('nada passa da largura', async ({ page }) => {
    /* O app lê o tamanho do texto que o iPhone informa. Aqui ele é forçado
       para o maior valor que o tema aceita. */
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const estilo = document.createElement('style');
        estilo.textContent = 'html{font-size:23px!important}';
        document.head.append(estilo);
      });
    });
    await abrir(page);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('23px');
    expect(await estouros(page), 'criar usuário').toEqual([]);
    await criarUsuario(page, 'Maria Aparecida dos Santos Albuquerque', CODIGO);
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

    for (const dia of ['segunda, treino A', 'terça, descanso', 'quarta, treino B, hoje', 'quinta, futevôlei', 'sexta, treino C', 'sábado, descanso']) {
      await page.getByRole('button', { name: dia }).click();
      expect(await estouros(page), dia).toEqual([]);
    }
    await page.getByRole('button', { name: 'quarta, treino B, hoje' }).click();
    await page.getByRole('button', { name: /Bíceps/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await estouros(page), 'folha de um exercício').toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.getByRole('button', { name: 'Objetivo' }).click();
    await expect(page.getByRole('heading', { name: 'Elasticidade' })).toBeVisible();
    expect(await estouros(page), 'objetivo').toEqual([]);

    await abrirPerfil(page, 'Maria Aparecida dos Santos Albuquerque');
    expect(await estouros(page), 'perfil').toEqual([]);
    await page.getByRole('button', { name: 'Apagar este usuário' }).click();
    expect(await estouros(page), 'confirmação de apagar').toEqual([]);
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await page.getByRole('button', { name: 'Trocar de usuário' }).click();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    expect(await estouros(page), 'lista de usuários').toEqual([]);
  });
});
