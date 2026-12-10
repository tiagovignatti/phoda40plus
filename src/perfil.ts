/* A folha de perfil de quem entrou: plano, backup, trocar de usuário e apagar. */
import { fecharFolha, trocarFolha, abrirFolha } from './folha';
import { nomeDoArquivoDeBackup, paraBackup } from './modelo';
import type { Plano, Usuario } from './tipos';
import { esc, longa } from './util';

interface Dependencias {
  /** false quando o navegador não deixou guardar os dados. */
  duravel: boolean;
  /** Quem está com a sessão aberta e o plano dele, se tiver. */
  atual(): { usuario: Usuario; plano: Plano | null } | null;
  aoTrocarDeUsuario(): Promise<void>;
  aoApagar(usuario: Usuario): Promise<void>;
}

/** Entrega o arquivo ao aparelho: pelo painel de compartilhar, quando a tela
    é de toque e o painel aceita arquivos, ou como download. Devolve false se
    a pessoa desistiu. */
async function entregar(arquivo: File): Promise<boolean> {
  /* Só o arquivo: com título junto, alguns aparelhos salvam também um texto solto. */
  const dados: ShareData = { files: [arquivo] };
  const toque = window.matchMedia('(pointer: coarse)').matches;
  if (toque && typeof navigator.share === 'function' && navigator.canShare?.(dados)) {
    try {
      await navigator.share(dados);
      return true;
    } catch (motivo) {
      if (motivo instanceof DOMException && motivo.name === 'AbortError') return false;
      /* Qualquer outra falha: tenta o download. */
    }
  }
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = arquivo.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

export function criarPerfil(deps: Dependencias): { abrir(): void } {
  function folhaDoPerfil(usuario: Usuario, plano: Plano | null): string {
    const criado = new Date(usuario.perfil.criadoEm);
    const sobreOPlano = plano ? 'Plano: ' + plano.nome + '.'
      : usuario.plano ? 'O plano deste usuário não vem mais com o app.' : 'Sem plano ainda.';
    return '<h2 class="num" id="folha-titulo">' + esc(usuario.perfil.nome) + '</h2>' +
      '<p class="onde">Neste aparelho desde ' + esc(longa(criado) + ' de ' + criado.getFullYear()) + '.</p>' +
      '<p class="onde">' + esc(sobreOPlano) + '</p>' +
      '<ul class="acoes">' +
      '<li><button type="button" data-perfil-acao="exportar"><span>Exportar backup</span>' +
      '<small>Um arquivo com os dados deste usuário, para guardar ou levar a outro aparelho.</small></button></li>' +
      '<li><button type="button" data-perfil-acao="trocar"><span>Trocar de usuário</span></button></li>' +
      '<li><button type="button" data-perfil-acao="apagar"><span>Apagar este usuário</span></button></li>' +
      '</ul><p class="estado" role="status"></p>' +
      '<p class="miudo">Phoda 40+ ' + esc(__VERSAO__) + '.' + (deps.duravel ? ' Os dados ficam só neste aparelho.' : '') + '</p>';
  }

  function folhaDeApagar(usuario: Usuario): string {
    return '<h2 class="num" id="folha-titulo">Apagar ' + esc(usuario.perfil.nome) + '?</h2>' +
      '<p class="corrido">Os dados deste usuário saem deste aparelho e não dá para desfazer. Para guardar uma cópia, exporte o backup antes.</p>' +
      '<div class="dupla"><button class="botao" type="button" data-perfil-acao="confirmar">Apagar</button>' +
      '<button class="botao contorno" type="button" data-perfil-acao="cancelar">Cancelar</button></div>';
  }

  function abrir(): void {
    const atual = deps.atual();
    if (atual) abrirFolha(folhaDoPerfil(atual.usuario, atual.plano));
  }

  async function exportar(usuario: Usuario): Promise<void> {
    const agora = new Date();
    const arquivo = new File([paraBackup(usuario, agora)], nomeDoArquivoDeBackup(usuario, agora), { type: 'application/json' });
    const entregue = await entregar(arquivo);
    const estado = document.querySelector<HTMLElement>('.folha .estado');
    if (entregue && estado) estado.textContent = 'Backup exportado: ' + arquivo.name;
  }

  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('button[data-perfil-acao]') : null;
    const atual = deps.atual();
    if (!b || !atual) return;
    switch (b.dataset.perfilAcao) {
      case 'exportar':
        void exportar(atual.usuario);
        break;
      case 'trocar':
        fecharFolha();
        void deps.aoTrocarDeUsuario();
        break;
      case 'apagar':
        trocarFolha(folhaDeApagar(atual.usuario));
        break;
      case 'cancelar':
        trocarFolha(folhaDoPerfil(atual.usuario, atual.plano));
        break;
      case 'confirmar':
        b.setAttribute('disabled', '');
        fecharFolha();
        void deps.aoApagar(atual.usuario);
        break;
    }
  });

  return { abrir };
}
