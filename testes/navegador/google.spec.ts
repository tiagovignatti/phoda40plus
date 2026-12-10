import { expect, test, type Page } from '@playwright/test';
import { QUARTA, abrir, abrirPerfil, criarUsuario, listaDeUsuarios, sair } from './apoio';

/* O service worker atenderia a página sem passar pelas rotas abaixo. */
test.use({ serviceWorkers: 'block' });

const CLIENTE = 'teste-123.apps.googleusercontent.com';

function credencial(dados: Record<string, unknown> = {}): string {
  const corpo = {
    iss: 'https://accounts.google.com', aud: CLIENTE, sub: '1098765432', email: 'tiago@gmail.com', email_verified: true,
    given_name: 'Tiago', name: 'Tiago Vignatti', exp: QUARTA.getTime() / 1000 + 3600, ...dados,
  };
  return [{ alg: 'RS256' }, corpo].map((d) => Buffer.from(JSON.stringify(d)).toString('base64url')).join('.') + '.assinatura';
}

/** Troca o Client ID da página e a biblioteca do Google por uma falsa, cujo
    botão devolve a credencial escolhida pelo teste. */
async function googleFalso(page: Page, clientId = CLIENTE): Promise<void> {
  await page.route((url) => url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'), async (rota) => {
    const resposta = await rota.fetch();
    const html = (await resposta.text()).replace(/(<meta name="google-client-id" content=")[^"]*/, '$1' + clientId);
    await rota.fulfill({ response: resposta, body: html });
  });
  await page.route('https://accounts.google.com/gsi/client', (rota) => rota.fulfill({
    contentType: 'text/javascript',
    body: `(() => {
      const j = window;
      j.gsi = { esquecidas: 0 };
      j.google = { accounts: { id: {
        initialize(o) { j.gsi.opcoes = o; },
        renderButton(alvo, o) {
          j.gsi.largura = o.width;
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = 'Google falso';
          b.onclick = () => j.gsi.opcoes.callback({ credential: j.credencial });
          alvo.append(b);
        },
        disableAutoSelect() { j.gsi.esquecidas += 1; },
      } } };
    })();`,
  }));
}

async function usarCredencial(page: Page, texto: string): Promise<void> {
  await page.evaluate((c) => { (window as unknown as { credencial: string }).credencial = c; }, texto);
}

test('com o Client ID, o botão do Google aparece acima do email', async ({ page }) => {
  await googleFalso(page);
  await abrir(page, QUARTA, './', { google: true });
  await expect(page.getByRole('button', { name: 'Google falso' })).toBeVisible();
  await expect(page.getByText('ou', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { gsi: { opcoes: { client_id: string } } }).gsi.opcoes.client_id)).toBe(CLIENTE);
  /* A tela dos testes tem 390 px; o botão ocupa a largura do conteúdo, menos as margens. */
  expect(await page.evaluate(() => (window as unknown as { gsi: { largura: number } }).gsi.largura)).toBe(350);
});

test('sem o Client ID, ou sem rede para o Google, só aparece o email', async ({ page }) => {
  await googleFalso(page, '');
  await abrir(page, QUARTA, './', { google: true });
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.locator('.com-google')).toBeHidden();

  await page.unrouteAll();
  await page.route('https://accounts.google.com/**', (rota) => rota.abort());
  await page.reload();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.locator('.com-google')).toBeHidden();
});

test('entrar com o Google cria a conta com o primeiro nome, sem plano', async ({ page }) => {
  await googleFalso(page);
  await abrir(page, QUARTA, './', { google: true });
  await usarCredencial(page, credencial());
  await page.getByRole('button', { name: 'Google falso' }).click();

  await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();
  await expect(page.getByText('Bom dia, Tiago')).toBeVisible();
  await abrirPerfil(page, 'Tiago');
  await expect(page.getByRole('dialog').getByText('tiago@gmail.com, conta Google.')).toBeVisible();

  /* Sair avisa o Google para não entrar sozinho na próxima vez. */
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByText('Quem vai treinar?')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { gsi: { esquecidas: number } }).gsi.esquecidas)).toBe(1);
});

test('o Google com o email de uma conta que já existe entra nela e não cria outra', async ({ page }) => {
  await googleFalso(page);
  await abrir(page, QUARTA, './', { google: true });
  await criarUsuario(page, 'Tiaguinho', 'tiago', 'Tiago@Gmail.com');
  await sair(page, 'Tiaguinho');

  await page.getByRole('button', { name: 'Entrar com outra conta' }).click();
  await usarCredencial(page, credencial());
  await page.getByRole('button', { name: 'Google falso' }).click();
  /* Mantém o nome e o plano que a conta já tinha. */
  await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
  await expect(page.getByText('Bom dia, Tiaguinho')).toBeVisible();
  await abrirPerfil(page, 'Tiaguinho');
  await expect(page.getByRole('dialog').getByText('tiago@gmail.com, conta Google.')).toBeVisible();
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(listaDeUsuarios(page)).toHaveText(['Tiaguinho']);
});

test('uma credencial que não é para este app é recusada', async ({ page }) => {
  await googleFalso(page);
  await abrir(page, QUARTA, './', { google: true });
  await usarCredencial(page, credencial({ aud: 'outro.apps.googleusercontent.com' }));
  await page.getByRole('button', { name: 'Google falso' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'O Google não confirmou quem é você. Tente de novo.' })).toBeVisible();
  await expect(page.getByText('Entre para começar.')).toBeVisible();
});
