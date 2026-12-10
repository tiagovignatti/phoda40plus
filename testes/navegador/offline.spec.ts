import { expect, test } from '@playwright/test';
import { CODIGO, abrir, criarUsuario } from './apoio';

test('sem rede o app abre de novo com o usuário e o plano', async ({ page, context }) => {
  await abrir(page);
  await criarUsuario(page, 'Tiago', CODIGO);
  await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

  /* Espera o service worker guardar a página antes de cortar a rede. */
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    while (!(await caches.match('./index.html'))) await new Promise((ok) => setTimeout(ok, 50));
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Perfil de Tiago' })).toBeVisible();
});
