import { expect, test } from '@playwright/test';
import { CODIGO, abrir, abrirPerfil, criarUsuario, emailDe, listaDeUsuarios, sair } from './apoio';

test.describe('entrar com email', () => {
  test('a primeira abertura pede o email, e a conta nova começa sem plano', async ({ page }) => {
    await abrir(page);
    await expect(page.getByRole('heading', { name: 'Prumo' })).toBeVisible();
    await expect(page.getByText('Entre para começar.')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Seções' })).toBeHidden();
    await expect(page.getByText('© 2026 Tiago Vignatti')).toBeVisible();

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
    await page.getByRole('button', { name: 'Criar conta e entrar' }).click();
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

  test('email vazio, email incompleto e nome vazio são recusados', async ({ page }) => {
    await abrir(page);
    await page.getByRole('button', { name: 'Continuar com email' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Escreva seu email.' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeFocused();

    await page.getByLabel('Email').fill('tiago@gmail');
    await page.getByLabel('Email').press('Enter');
    await expect(page.getByRole('alert').filter({ hasText: 'Esse email não parece completo.' })).toBeVisible();

    await page.getByLabel('Email').fill('tiago@gmail.com');
    await page.getByRole('button', { name: 'Continuar com email' }).click();
    await page.getByRole('button', { name: 'Criar conta e entrar' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Escreva um nome.' })).toBeVisible();
    await expect(page.getByLabel('Como quer ser chamado?')).toBeFocused();

    /* Voltar leva ao email, para corrigir um endereço digitado errado. */
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(page.getByLabel('Email')).toBeFocused();
  });

  test('o mesmo email entra na mesma conta, e nomes podem repetir', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Ana', CODIGO, 'ana@exemplo.com');
    await sair(page, 'Ana');

    /* Maiúsculas e espaços não criam outra conta. */
    await page.getByRole('button', { name: 'Entrar com outra conta' }).click();
    await page.getByLabel('Email').fill('  ANA@Exemplo.com ');
    await page.getByRole('button', { name: 'Continuar com email' }).click();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
    await sair(page, 'Ana');
    await expect(listaDeUsuarios(page)).toHaveText(['Ana']);

    await page.getByRole('button', { name: 'Entrar com outra conta' }).click();
    await criarUsuario(page, 'Ana', undefined, 'outra.ana@exemplo.com');
    await sair(page, 'Ana');
    await expect(listaDeUsuarios(page)).toHaveText(['Ana', 'Ana']);
    await expect(page.locator('.usuarios .u-email')).toHaveText(['ana@exemplo.com', 'outra.ana@exemplo.com']);
  });
});

test.describe('várias contas no mesmo aparelho', () => {
  test('a sessão fica lembrada ao recarregar', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Perfil de Tiago' })).toBeVisible();
  });

  test('cada conta tem os seus dados', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await sair(page, 'Tiago');
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago']);

    await page.getByRole('button', { name: 'Entrar com outra conta' }).click();
    await criarUsuario(page, 'Ana');
    await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();

    await sair(page, 'Ana');
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago', 'Ana']);
    await page.getByRole('button', { name: /^Tiago/ }).click();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Perfil de Tiago' })).toBeVisible();
    await sair(page, 'Tiago');
    await page.reload();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    await page.getByRole('button', { name: /^Ana/ }).click();
    await expect(page.getByRole('heading', { name: 'Sem plano' })).toBeVisible();
  });

  test('mudar o nome muda a saudação e fica guardado', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await expect(page.getByText('Bom dia, Tiago')).toBeVisible();

    await abrirPerfil(page, 'Tiago');
    await expect(page.getByRole('dialog').getByText(emailDe('Tiago') + '.')).toBeVisible();
    await page.getByRole('button', { name: 'Mudar nome' }).click();
    await page.getByLabel('Como quer ser chamado?').fill('   ');
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Escreva um nome.' })).toBeVisible();

    await page.getByLabel('Como quer ser chamado?').fill('Tiagão');
    await page.getByLabel('Como quer ser chamado?').press('Enter');
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Tiagão' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Bom dia, Tiagão')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Bom dia, Tiagão')).toBeVisible();
  });

  test('apagar pede confirmação e tira só aquela conta', async ({ page }) => {
    await abrir(page);
    await criarUsuario(page, 'Tiago', CODIGO);
    await sair(page, 'Tiago');
    await page.getByRole('button', { name: 'Entrar com outra conta' }).click();
    await criarUsuario(page, 'Ana');

    await abrirPerfil(page, 'Ana');
    await page.getByRole('button', { name: 'Apagar esta conta' }).click();
    await expect(page.getByRole('heading', { name: 'Apagar Ana?' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Ana' })).toBeVisible();

    await page.getByRole('button', { name: 'Apagar esta conta' }).click();
    await page.getByRole('button', { name: 'Apagar', exact: true }).click();
    await expect(page.getByText('Quem vai treinar?')).toBeVisible();
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago']);

    await page.reload();
    await expect(listaDeUsuarios(page)).toHaveText(['Tiago']);
  });
});

test('os perfis de antes do login por email saem na atualização', async ({ page }) => {
  /* Monta o banco como a versão anterior deixava: um perfil só com nome e a sessão aberta. */
  await page.goto('./manifest.webmanifest');
  await page.evaluate(() => new Promise<void>((ok, falha) => {
    const req = indexedDB.open('phoda40plus', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('usuarios', { keyPath: 'id' });
      req.result.createObjectStore('ajustes');
    };
    req.onsuccess = () => {
      const t = req.result.transaction(['usuarios', 'ajustes'], 'readwrite');
      const quando = '2026-12-01T12:00:00.000Z';
      t.objectStore('usuarios').put({ versao: 1, id: 'a'.repeat(32), perfil: { nome: 'Tiago', criadoEm: quando }, plano: { origem: 'embutido', id: 'tiago' }, atualizadoEm: quando });
      t.objectStore('ajustes').put('a'.repeat(32), 'sessao');
      t.oncomplete = () => { req.result.close(); ok(); };
      t.onerror = () => falha(t.error);
    };
    req.onerror = () => falha(req.error);
  }));

  await abrir(page);
  await expect(page.getByText('Entre para começar.')).toBeVisible();
  const restantes = await page.evaluate(() => new Promise<number>((ok) => {
    const req = indexedDB.open('phoda40plus');
    req.onsuccess = () => {
      const contagem = req.result.transaction('usuarios').objectStore('usuarios').count();
      contagem.onsuccess = () => { ok(contagem.result); req.result.close(); };
    };
  }));
  expect(restantes).toBe(0);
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
  await expect(page.getByText('Entre para começar.')).toBeVisible();
});
