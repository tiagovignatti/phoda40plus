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
      document.querySelectorAll<HTMLElement>('#tela *, .folha, .folha *, .abas *, .convite, .convite *').forEach((el) => {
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

    await page.clock.fastForward('03:30');
    await expect(page.getByRole('complementary', { name: 'Pergunta para o seu perfil' })).toBeVisible();
    expect(await estouros(page), 'convite').toEqual([]);
    await page.getByRole('button', { name: 'Responder' }).click();
    await page.getByRole('textbox', { name: 'Objetivo' }).fill('Voltar a jogar tênis sem dor no joelho direito e correr dez quilômetros na praia');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Em que ano você nasceu?' })).toBeVisible();
    expect(await estouros(page), 'pergunta').toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await abrirPerfil(page, 'Maria Aparecida dos Santos Albuquerque');
    expect(await estouros(page), 'perfil').toEqual([]);
    await page.getByRole('button', { name: 'Mostrar resumo' }).click();
    expect(await estouros(page), 'resumo').toEqual([]);
    await page.getByRole('button', { name: 'Suas respostas' }).click();
    expect(await estouros(page), 'respostas').toEqual([]);
    await page.getByRole('button', { name: 'Voltar ao perfil' }).click();
    await page.getByRole('button', { name: 'Apagar esta conta' }).click();
    expect(await estouros(page), 'confirmação de apagar').toEqual([]);
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    expect(await estouros(page), 'lista de usuários').toEqual([]);
  });
});

const LEMA = 'O treino da semana, com o objetivo à vista.';

test('a entrada apresenta o app, e no telefone quem já tem conta vai direto ao painel', async ({ page }) => {
  await abrir(page);
  await expect(page.getByText(LEMA)).toBeVisible();
  await expect(page.getByText('Objetivo em fases')).toBeVisible();
  await expect(page.locator('.e-pe').getByText(/^Versão \d/)).toBeVisible();
  /* A amostra do app é só desenho: não entra na leitura da tela. */
  await expect(page.locator('.amostra')).toHaveAttribute('aria-hidden', 'true');

  await criarUsuario(page, 'Ana');
  await abrirPerfil(page, 'Ana');
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByText('Quem vai treinar?')).toBeVisible();
  await expect(page.getByText(LEMA)).toBeHidden();
  await expect(page.getByText('© 2026 Tiago Vignatti')).toBeVisible();
});

test.describe('numa janela larga', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false });

  test('a apresentação fica ao lado do painel de entrar, e depois o app volta à coluna', async ({ page }) => {
    await abrir(page);
    const lema = await page.getByText(LEMA).boundingBox();
    const painel = await page.locator('.painel').boundingBox();
    expect(lema && painel && lema.x + lema.width <= painel.x).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

    await criarUsuario(page, 'Ana');
    await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();
    expect(await page.evaluate(() => document.querySelector('#app')?.getBoundingClientRect().width)).toBe(520);

    /* Na janela larga a apresentação continua ao lado da lista de contas. */
    await abrirPerfil(page, 'Ana');
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    await expect(page.getByText(LEMA)).toBeVisible();
  });
});
