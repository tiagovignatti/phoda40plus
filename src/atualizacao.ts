/* Offline e aviso de versão nova. Fora de http(s), ou num quadro isolado,
   o app simplesmente segue sem o service worker. */
import { um } from './util';

export function registrarAtualizacoes(): void {
  try {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    const sw = navigator.serviceWorker;
    const aviso = um<HTMLElement>('.aviso');
    sw.addEventListener('message', (e) => {
      const dados: unknown = e.data;
      if (typeof dados === 'object' && dados !== null && 'tipo' in dados && dados.tipo === 'versao-nova') aviso.hidden = false;
    });
    um<HTMLElement>('button', aviso).addEventListener('click', () => location.reload());
    const perguntar = (): void => { sw.controller?.postMessage({ tipo: 'ha-novidade' }); };
    window.addEventListener('load', () => {
      sw.register('./sw.js').catch(() => { /* segue sem offline */ });
      perguntar();
      window.setTimeout(perguntar, 4000);
    });
  } catch { /* segue sem offline */ }
}
