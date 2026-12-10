import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { CODIGO, abrir, abrirPerfil, criarUsuario, listaDeUsuarios, trocarDeUsuario } from './apoio';

test.describe('entrar', () => {
  test('a primeira abertura pede um usuário, que começa sem plano', async ({ page }) => {
    await abrir(page);
    await expect(page.getByRole('heading', { name: 'Phoda 40+' })).toBeVisible();
    await expect(page.getByText('Para começar, crie seu usuário.')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Seções' })).toBeHidden();

    await criarUsuario(page, 'Ana');
    await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();
    await expect(page.getByText('Ana ainda não tem um plano de treinos.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Perfil de Ana' })).toBeVisible();

    await page.getByRole('button', { name: 'Objetivo' }).click();
    await expect(page.getByRole('heading', { name: 'Sem objetivo' })).toBeVisible();
  });

  test('o código liga o plano embutido já na criação', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', ' TIAGO ');
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
    await expect(page.locator('.item')).toHaveCount(8);
    await expect(page.getByRole('button', { name: 'quarta, treino B, hoje' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('um código errado é recusado e diz o que fazer', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', 'nao-existe');
    await expect(page.getByRole('alert').filter({ hasText: 'Esse código não é de nenhum plano.' })).toBeVisible();
    await expect(page.getByLabel('Código de plano')).toBeFocused();

    await page.getByLabel('Código de plano').fill(CODIGO);
    await page.getByRole('button', { name: 'Criar e entrar' }).click();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
  });

  test('quem está sem plano liga o plano depois, pelo código', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Ana');
    await page.getByText('Tenho um código de plano').click();
    await page.getByRole('button', { name: 'Usar este plano' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Escreva o código do plano.' })).toBeVisible();

    await page.getByLabel('Código de plano').fill('errado');
    await page.getByLabel('Código de plano').press('Enter');
    await expect(page.getByRole('alert').filter({ hasText: 'Esse código não é de nenhum plano.' })).toBeVisible();

    await page.getByLabel('Código de plano').fill(CODIGO);
    await page.getByRole('button', { name: 'Usar este plano' }).click();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
  });

  test('nome vazio e nome repetido são recusados', async ({ page }) => {
    await abrir(page);
    await page.getByRole('button', { name: 'Criar e entrar' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Escreva um nome.' })).toBeVisible();
    await expect(page.getByLabel('Nome')).toBeFocused();

    await criarUsuario(page, 'Ana');
    await trocarDeUsuario(page, 'Ana');
    await page.getByRole('button', { name: 'Criar usuário' }).click();
    await criarUsuario(page, '  ana ');
    await expect(page.getByRole('alert').filter({ hasText: 'Já existe um usuário com esse nome neste aparelho.' })).toBeVisible();

    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(listaDeUsuarios(page)).toHaveText(['Ana']);
  });
});

test.describe('vários usuários no mesmo aparelho', () => {
  test('a sessão fica lembrada ao recarregar', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Perfil de Tiago' })).toBeVisible();
  });

  test('cada usuário tem os seus dados', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await trocarDeUsuario(page, 'Tiago');
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago']);

    await page.getByRole('button', { name: 'Criar usuário' }).click();
    await criarUsuario(page, 'Ana');
    await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();

    await trocarDeUsuario(page, 'Ana');
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago', 'Ana']);
    await page.getByRole('button', { name: 'Tiago' }).click();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

    /* Depois de trocar e recarregar, cada um continua com o que era seu. */
    await page.reload();
    await expect(page.getByRole('button', { name: 'Perfil de Tiago' })).toBeVisible();
    await trocarDeUsuario(page, 'Tiago');
    await page.reload();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    await page.getByRole('button', { name: 'Ana' }).click();
    await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();
  });

  test('apagar pede confirmação e tira só aquele usuário', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await trocarDeUsuario(page, 'Tiago');
    await page.getByRole('button', { name: 'Criar usuário' }).click();
    await criarUsuario(page, 'Ana');

    await abrirPerfil(page, 'Ana');
    await page.getByRole('button', { name: 'Apagar este usuário' }).click();
    await expect(page.getByRole('heading', { name: 'Apagar Ana?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Ana' })).toBeVisible();

    await page.getByRole('button', { name: 'Apagar este usuário' }).click();
    await page.getByRole('button', { name: 'Apagar', exact: true }).click();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago']);

    await page.reload();
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago']);
  });
});

test.describe('backup', () => {
  test('exportar, apagar e importar devolve o usuário com o plano', async ({ page }) => {
    /* Sem painel de compartilhar, o backup sai como download. */
    await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); });
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);

    await abrirPerfil(page, 'Tiago');
    const esperaDoDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar backup' }).click();
    const download = await esperaDoDownload;
    expect(download.suggestedFilename()).toBe('phoda40plus-tiago-2026-12-09.json');
    await expect(page.getByRole('status').filter({ hasText: 'Backup exportado: phoda40plus-tiago-2026-12-09.json' })).toBeVisible();
    const texto = await readFile(await download.path(), 'utf8');
    expect(JSON.parse(texto)).toMatchObject({
      app: 'phoda40plus', tipo: 'usuario', formato: 1,
      usuario: { versao: 1, perfil: { nome: 'Tiago' }, plano: { origem: 'embutido', id: 'tiago' } },
    });

    await page.getByRole('button', { name: 'Apagar este usuário' }).click();
    await page.getByRole('button', { name: 'Apagar', exact: true }).click();
    await expect(page.getByText('Para começar, crie seu usuário.')).toBeVisible();

    const arquivo = { name: download.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(texto) };
    await page.locator('input[type="file"]').setInputFiles(arquivo);
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Perfil de Tiago' })).toBeVisible();

    /* O mesmo backup de novo não duplica o usuário. */
    await trocarDeUsuario(page, 'Tiago');
    await page.locator('input[type="file"]').setInputFiles(arquivo);
    await expect(page.getByRole('alert').filter({ hasText: 'O usuário desse backup já está neste aparelho.' })).toBeVisible();
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago']);
  });

  test('um arquivo que não é backup é recusado', async ({ page }) => {
    await abrir(page);
    await page.locator('input[type="file"]').setInputFiles({ name: 'fotos.json', mimeType: 'application/json', buffer: Buffer.from('{"fotos":[]}') });
    await expect(page.getByRole('alert').filter({ hasText: 'Esse arquivo não é um backup do Phoda 40+.' })).toBeVisible();
    await expect(page.getByText('Para começar, crie seu usuário.')).toBeVisible();
  });

  test('num aparelho que compartilha arquivos, o backup vai para o painel de compartilhar', async ({ page }) => {
    await page.addInitScript(() => {
      const janela = window as unknown as { compartilhado?: string };
      const coarse = window.matchMedia.bind(window);
      window.matchMedia = (consulta: string) => (consulta === '(pointer: coarse)' ? { ...coarse(consulta), matches: true } : coarse(consulta));
      Object.defineProperty(Navigator.prototype, 'canShare', { value: (dados: ShareData) => !!dados.files?.length, configurable: true });
      Object.defineProperty(Navigator.prototype, 'share', {
        value: async (dados: ShareData) => { janela.compartilhado = dados.files?.[0]?.name ?? ''; },
        configurable: true,
      });
    });
    await abrir(page);
    await criarUsuario(page, 'Ana Maria');
    await abrirPerfil(page, 'Ana Maria');
    await page.getByRole('button', { name: 'Exportar backup' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Backup exportado: phoda40plus-ana-maria-2026-12-09.json' })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { compartilhado?: string }).compartilhado)).toBe('phoda40plus-ana-maria-2026-12-09.json');
  });
});

test('sem IndexedDB o app funciona e avisa que nada fica guardado', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => { throw new DOMException('recusado', 'SecurityError'); };
  });
  await abrir(page);
  await expect(page.getByText('Este navegador não deixou guardar dados.')).toBeVisible();

  await criarUsuario(page, 'Tiago', CODIGO);
  await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

  await page.reload();
  await expect(page.getByText('Para começar, crie seu usuário.')).toBeVisible();
});
