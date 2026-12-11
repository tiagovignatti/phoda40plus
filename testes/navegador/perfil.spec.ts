import { expect, test, type Page } from '@playwright/test';
import { CODIGO, abrir, abrirPerfil, criarUsuario } from './apoio';

const convite = (page: Page) => page.getByRole('complementary', { name: 'Pergunta para o seu perfil' });
const campo = (page: Page, nome: string) => page.getByRole('textbox', { name: nome });

async function responder(page: Page, nome: string, valor: string): Promise<void> {
  await campo(page, nome).fill(valor);
  await page.getByRole('button', { name: 'Guardar' }).click();
}

test.describe('perguntas no ócio', () => {
  test('depois de uns minutos sem ninguém mexer, o app faz a pergunta mais importante', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
    await page.clock.fastForward('02:30');
    await expect(convite(page)).toBeHidden();

    await page.clock.fastForward('01:00');
    await expect(convite(page)).toBeVisible();
    await expect(convite(page).getByText('Qual é o seu principal objetivo com os treinos?')).toBeVisible();
    await expect(convite(page).getByText('0 de 15 respondidas')).toBeVisible();

    /* Uma resposta leva à pergunta seguinte, na mesma folha. */
    await convite(page).getByRole('button', { name: 'Responder' }).click();
    const folha = page.getByRole('dialog');
    await expect(folha.getByRole('heading', { name: 'Qual é o seu principal objetivo com os treinos?' })).toBeVisible();
    await expect(convite(page)).toBeHidden();
    /* No telefone, a pergunta cobre a tela toda. */
    await expect.poll(() => page.locator('.folha').boundingBox()).toMatchObject({ y: 0, height: 844 });
    await responder(page, 'Objetivo', 'Voltar a jogar tênis');
    await expect(folha.getByText('Guardado. Mais uma?')).toBeVisible();
    await expect(folha.getByRole('heading', { name: 'Em que ano você nasceu?' })).toBeVisible();
    await expect(folha.getByText('1 de 15 respondidas.')).toBeVisible();

    await campo(page, 'Ano de nascimento').fill('2090');
    await page.keyboard.press('Enter');
    await expect(folha.getByRole('alert')).toHaveText('Escreva um número entre 1900 e 2026.');
    await campo(page, 'Ano de nascimento').fill('1983');
    await page.keyboard.press('Enter');
    await expect(folha.getByRole('heading', { name: 'Qual é o seu sexo biológico?' })).toBeVisible();
    await folha.getByRole('button', { name: 'Masculino' }).click();
    await expect(folha.getByRole('heading', { name: 'Qual é a sua altura?' })).toBeVisible();
  });

  test('“Agora não” adia a pergunta e deixa o app quieto por uma hora', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Ana');
    /* O relógio só anda depois de a conta entrar: antes disso não há a quem perguntar. */
    await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();
    await page.clock.fastForward('03:30');
    await expect(convite(page).getByText('Qual é o seu principal objetivo com os treinos?')).toBeVisible();
    await convite(page).getByRole('button', { name: 'Agora não' }).click();
    await expect(convite(page)).toBeHidden();

    await page.clock.fastForward('30:00');
    await expect(convite(page)).toBeHidden();
    await page.clock.fastForward('31:00');
    await expect(convite(page).getByText('Em que ano você nasceu?')).toBeVisible();

    /* A recusa fica guardada: recarregar não traz a mesma pergunta de volta. */
    await page.reload();
    await abrirPerfil(page, 'Ana');
    await page.getByRole('button', { name: 'Completar perfil' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Em que ano você nasceu?' })).toBeVisible();
  });

  test('o convite não aparece na tela de entrada, nem por cima de uma folha aberta', async ({ page }) => {
    await abrir(page);
    await page.clock.fastForward('05:00');
    await expect(convite(page)).toBeHidden();

    await criarUsuario(page, 'Ana');
    await abrirPerfil(page, 'Ana');
    await page.clock.fastForward('05:00');
    await expect(convite(page)).toBeHidden();
    /* Fechar a folha é mexer no app: o tempo de ócio recomeça. */
    await page.keyboard.press('Escape');
    await page.clock.fastForward('01:00');
    await expect(convite(page)).toBeHidden();
    await page.clock.fastForward('03:00');
    await expect(convite(page)).toBeVisible();

    await abrirPerfil(page, 'Ana');
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    await expect(convite(page)).toBeHidden();
  });
});

test.describe('resumo e respostas no perfil', () => {
  async function comRespostas(page: Page): Promise<void> {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await abrirPerfil(page, 'Tiago');
    await page.getByRole('button', { name: 'Completar perfil' }).click();
    await responder(page, 'Objetivo', 'Voltar a jogar tênis');
    await responder(page, 'Ano de nascimento', '1983');
    await page.getByRole('button', { name: 'Masculino' }).click();
    await responder(page, 'Altura', '1,78');
    await responder(page, 'Peso', '82,5');
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Quando foi o seu último checkup?' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  }

  test('o resumo nasce escondido, aparece quando a pessoa pede e some sozinho', async ({ page }) => {
    await comRespostas(page);
    await abrirPerfil(page, 'Tiago');
    const folha = page.getByRole('dialog');
    await expect(folha.getByText('5 de 15 perguntas respondidas.')).toBeVisible();
    await expect(folha.getByText('Escondido. Só aparece quando você pede.')).toBeVisible();
    /* Escondido de verdade: o texto nem está na página. */
    expect(await folha.innerText()).not.toContain('1983');

    await folha.getByRole('button', { name: 'Mostrar resumo' }).click();
    await expect(folha.getByText('Objetivo: Voltar a jogar tênis.')).toBeVisible();
    await expect(folha.getByText('Nasceu em 1983, mede 1,78 m e pesa 82,5 kg (IMC 26,0).')).toBeVisible();
    await expect(folha.getByRole('button', { name: 'Esconder resumo' })).toBeFocused();

    await page.clock.fastForward('00:31');
    await expect(folha.getByText('Escondido. Só aparece quando você pede.')).toBeVisible();
    expect(await folha.innerText()).not.toContain('1983');

    await folha.getByRole('button', { name: 'Mostrar resumo' }).click();
    await folha.getByRole('button', { name: 'Esconder resumo' }).click();
    await expect(folha.getByText('Nasceu em 1983')).toBeHidden();
  });

  test('as respostas ficam guardadas, e dá para mudar e apagar cada uma', async ({ page }) => {
    await comRespostas(page);
    await page.reload();
    await abrirPerfil(page, 'Tiago');
    const folha = page.getByRole('dialog');
    await folha.getByRole('button', { name: 'Suas respostas' }).click();
    await expect(folha.getByRole('heading', { name: 'Suas respostas' })).toBeVisible();
    await expect(folha.locator('.r-valor')).toHaveText(['Voltar a jogar tênis', '1983', 'Masculino', '1,78 m', '82,5 kg']);

    await folha.getByRole('button', { name: /Peso/ }).click();
    await expect(campo(page, 'Peso')).toHaveValue('82,5');
    await responder(page, 'Peso', '81');
    await expect(folha.locator('.r-valor')).toHaveText(['Voltar a jogar tênis', '1983', 'Masculino', '1,78 m', '81 kg']);

    await folha.getByRole('button', { name: /Sexo/ }).click();
    await expect(folha.getByRole('button', { name: 'Masculino' })).toHaveAttribute('aria-pressed', 'true');
    await folha.getByRole('button', { name: 'Apagar resposta' }).click();
    await expect(folha.locator('.r-valor')).toHaveText(['Voltar a jogar tênis', '1983', '1,78 m', '81 kg']);

    await folha.getByRole('button', { name: 'Voltar ao perfil' }).click();
    await expect(folha.getByText('4 de 15 perguntas respondidas.')).toBeVisible();
    await folha.getByRole('button', { name: 'Mostrar resumo' }).click();
    await expect(folha.getByText('Nasceu em 1983, mede 1,78 m e pesa 81 kg (IMC 25,6).')).toBeVisible();
  });

  test('cada conta tem a sua ficha, e apagar a conta apaga a ficha', async ({ page }) => {
    await comRespostas(page);
    await abrirPerfil(page, 'Tiago');
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.getByRole('button', { name: 'Entrar com outra conta' }).click();
    await criarUsuario(page, 'Ana');
    await abrirPerfil(page, 'Ana');
    const folha = page.getByRole('dialog');
    await expect(folha.getByText('0 de 15 perguntas respondidas.')).toBeVisible();
    await folha.getByRole('button', { name: 'Mostrar resumo' }).click();
    await expect(folha.getByText('Ainda não há respostas para resumir.')).toBeVisible();
    await folha.getByRole('button', { name: 'Sair' }).click();

    await page.getByRole('button', { name: /Tiago/ }).click();
    await abrirPerfil(page, 'Tiago');
    await expect(folha.getByText('5 de 15 perguntas respondidas.')).toBeVisible();
    await folha.getByRole('button', { name: 'Apagar esta conta' }).click();
    await folha.getByRole('button', { name: 'Apagar', exact: true }).click();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    const fichas = await page.evaluate(() => new Promise<number>((ok) => {
      const req = indexedDB.open('phoda40plus');
      req.onsuccess = () => {
        const contagem = req.result.transaction('fichas').objectStore('fichas').count();
        contagem.onsuccess = () => { ok(contagem.result); req.result.close(); };
      };
    }));
    expect(fichas).toBe(0);
  });
});

test('se o aparelho não entrega a ficha, a pessoa entra assim mesmo', async ({ page }) => {
  await page.addInitScript(() => {
    const ler = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, chave: IDBValidKey | IDBKeyRange) {
      /* Para as fichas, um pedido que nunca responde. */
      return this.name === 'fichas' ? ({} as IDBRequest) : ler.call(this, chave);
    };
  });
  await abrir(page);
  await criarUsuario(page, 'Tiago', CODIGO);
  await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

  /* Sem a ficha, o perfil abre sem o resumo e sem as perguntas, e dá para sair. */
  await abrirPerfil(page, 'Tiago');
  const folha = page.getByRole('dialog');
  await expect(folha.getByRole('button', { name: 'Mudar nome' })).toBeVisible();
  /* O perfil continua uma folha que sobe do rodapé, sem cobrir a tela. */
  expect((await page.locator('.folha').boundingBox())?.y).toBeGreaterThan(0);
  await expect(folha.getByRole('button', { name: 'Mostrar resumo' })).toBeHidden();
  await expect(folha.getByRole('button', { name: 'Completar perfil' })).toBeHidden();
  await folha.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByText('Quem vai treinar?')).toBeVisible();
});

