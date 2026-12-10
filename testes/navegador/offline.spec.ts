import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { expect, test } from '@playwright/test';
import { CODIGO, QUARTA, abrir, criarUsuario } from './apoio';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

interface Site {
  endereco: string;
  /** Desliga o servidor e derruba as conexões abertas. Pode chamar de novo. */
  parar(): Promise<void>;
}

/** Serve a pasta numa porta livre. O teste desliga este servidor para ficar
    sem rede de verdade. O modo offline do Playwright não serve aqui: no
    WebKit ele derruba a recarga mesmo com a página guardada pelo service worker. */
async function servir(pasta: string): Promise<Site> {
  await readFile(join(pasta, 'index.html')); /* sem o site montado, falha aqui e diz o caminho */
  const servidor = createServer((pedido, resposta) => {
    void (async () => {
      try {
        const caminho = decodeURIComponent(new URL(pedido.url ?? '/', 'http://local').pathname);
        const arquivo = join(pasta, caminho.endsWith('/') ? caminho + 'index.html' : caminho);
        if (!arquivo.startsWith(pasta + sep)) throw new Error('fora da pasta');
        const corpo = await readFile(arquivo);
        resposta.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
        resposta.end(corpo);
      } catch {
        resposta.writeHead(404).end();
      }
    })();
  });
  await new Promise<void>((pronto) => { servidor.listen(0, '127.0.0.1', pronto); });
  const { port } = servidor.address() as AddressInfo;
  let parado: Promise<void> | null = null;
  return {
    endereco: 'http://127.0.0.1:' + port + '/',
    parar: () => (parado ??= new Promise<void>((pronto) => {
      servidor.close(() => { pronto(); });
      servidor.closeAllConnections();
    })),
  };
}

test('sem rede o app abre de novo com o usuário e o plano', async ({ page }, info) => {
  /* dist/ fica ao lado do arquivo de configuração dos testes. */
  const site = await servir(resolve(dirname(info.config.configFile ?? ''), 'dist'));
  try {
    await abrir(page, QUARTA, site.endereco);
    await criarUsuario(page, 'Tiago', CODIGO);
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();

    /* Espera o service worker guardar a página antes de cortar a rede. */
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      while (!(await caches.match('./index.html'))) await new Promise((ok) => setTimeout(ok, 50));
    });
    await site.parar();
    await expect(fetch(site.endereco), 'o servidor ainda responde').rejects.toThrow();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Treino B' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Perfil de Tiago' })).toBeVisible();
  } finally {
    await site.parar();
  }
});
