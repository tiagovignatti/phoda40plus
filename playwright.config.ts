import { defineConfig } from '@playwright/test';

const PORTA = 4173;
const ENDERECO = `http://127.0.0.1:${PORTA}/`;
const NA_ACTION = !!process.env.CI;

/* Os testes de navegador abrem o site montado em dist/ (npm run montar),
   num tamanho de iPhone. Os de lógica rodam direto no Node. */
export default defineConfig({
  testDir: 'testes',
  fullyParallel: true,
  forbidOnly: NA_ACTION,
  retries: NA_ACTION ? 1 : 0,
  reporter: NA_ACTION ? [['list'], ['github']] : 'list',
  use: {
    baseURL: ENDERECO,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'logica', testDir: 'testes/logica' },
    { name: 'chromium', testDir: 'testes/navegador', use: { browserName: 'chromium' } },
    { name: 'webkit', testDir: 'testes/navegador', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: `python3 -m http.server ${PORTA} --bind 127.0.0.1 --directory dist`,
    url: ENDERECO,
    reuseExistingServer: !NA_ACTION,
    /* O servidor do Python registra cada pedido na saída de erro. */
    stderr: 'ignore',
  },
});
