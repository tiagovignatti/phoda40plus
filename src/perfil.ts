/* A folha de perfil de quem entrou: conta, nome, plano, backup, sair e apagar. */
import { fecharFolha, trocarFolha, abrirFolha } from './folha';
import { ErroDeFormato, TAMANHO_MAXIMO_DO_NOME, deBackup, limparNome, nomeDoArquivoDeBackup, paraBackup, problemaNoNome } from './modelo';
import type { Plano, RefPlano, Usuario } from './tipos';
import { aoEnviar, esc, focar, longa, um } from './util';

interface Dependencias {
  /** false quando o navegador não deixou guardar os dados. */
  duravel: boolean;
  /** Quem está com a sessão aberta e o plano dele, se tiver. */
  atual(): { usuario: Usuario; plano: Plano | null } | null;
  aoSair(): Promise<void>;
  aoApagar(usuario: Usuario): Promise<void>;
  /** Devolve o problema, em palavras para a tela, ou null se deu certo. */
  aoMudarNome(nome: string): Promise<string | null>;
  /** Troca o plano pelo do backup. Devolve o problema ou null. */
  aoImportarPlano(plano: RefPlano): Promise<string | null>;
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
    return '<h2 id="folha-titulo">' + esc(usuario.perfil.nome) + '</h2>' +
      '<p class="onde">' + esc(usuario.conta.email) + (usuario.conta.google ? ', conta Google' : '') + '.</p>' +
      '<p class="onde">Neste aparelho desde ' + esc(longa(criado) + ' de ' + criado.getFullYear()) + '.</p>' +
      '<p class="onde">' + esc(sobreOPlano) + '</p>' +
      '<ul class="acoes">' +
      '<li><button type="button" data-perfil-acao="nome"><span>Mudar nome</span></button></li>' +
      '<li><button type="button" data-perfil-acao="exportar"><span>Exportar backup</span>' +
      '<small>Um arquivo com os dados desta conta, para guardar ou levar a outro aparelho.</small></button></li>' +
      '<li><button type="button" data-perfil-acao="importar"><span>Importar backup</span>' +
      '<small>Traz o plano de um backup para esta conta, inclusive de antes do login por email.</small></button></li>' +
      '<li><button type="button" data-perfil-acao="sair"><span>Sair</span></button></li>' +
      '<li><button class="perigo" type="button" data-perfil-acao="apagar"><span>Apagar esta conta</span></button></li>' +
      '</ul><input class="sr" type="file" accept="application/json,.json" tabindex="-1" aria-label="Arquivo de backup">' +
      '<p class="estado" role="status"></p>' +
      '<p class="miudo">Prumo ' + esc(__VERSAO__) + '.' + (deps.duravel ? ' Os dados ficam só neste aparelho.' : '') + '</p>';
  }

  function folhaDoNome(usuario: Usuario): string {
    return '<h2 id="folha-titulo">Mudar nome</h2>' +
      '<form class="formulario" data-form="nome" novalidate>' +
      '<div class="campo"><label for="novo-nome">Como quer ser chamado?</label>' +
      '<input id="novo-nome" name="nome" type="text" value="' + esc(usuario.perfil.nome) + '" maxlength="' + TAMANHO_MAXIMO_DO_NOME + '" autocomplete="given-name" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-describedby="nome-erro"></div>' +
      '<p class="erro" id="nome-erro" role="alert" hidden></p>' +
      '<div class="dupla"><button class="botao" type="button" data-enviar="1">Salvar</button>' +
      '<button class="botao suave" type="button" data-perfil-acao="cancelar">Cancelar</button></div></form>';
  }

  function folhaDeApagar(usuario: Usuario): string {
    return '<h2 id="folha-titulo">Apagar ' + esc(usuario.perfil.nome) + '?</h2>' +
      '<p class="corrido">Os dados desta conta saem deste aparelho e não dá para desfazer. Para guardar uma cópia, exporte o backup antes.</p>' +
      '<div class="dupla"><button class="botao perigo" type="button" data-perfil-acao="confirmar">Apagar</button>' +
      '<button class="botao suave" type="button" data-perfil-acao="cancelar">Cancelar</button></div>';
  }

  function abrir(): void {
    const atual = deps.atual();
    if (atual) abrirFolha(folhaDoPerfil(atual.usuario, atual.plano));
  }

  async function exportar(usuario: Usuario): Promise<void> {
    const agora = new Date();
    const arquivo = new File([paraBackup(usuario, agora)], nomeDoArquivoDeBackup(usuario, agora), { type: 'application/json' });
    if (await entregar(arquivo)) avisar('Backup exportado: ' + arquivo.name);
  }

  function avisar(texto: string): void {
    const estado = document.querySelector<HTMLElement>('.folha .estado');
    if (estado) estado.textContent = texto;
  }

  async function importar(arquivo: File): Promise<void> {
    try {
      const lido = deBackup(await arquivo.text());
      const plano = lido.tipo === 'conta' ? lido.usuario.plano : lido.plano;
      if (!plano) { avisar('Esse backup não tem plano.'); return; }
      const problema = await deps.aoImportarPlano(plano);
      if (problema) { avisar(problema); return; }
      const atual = deps.atual();
      if (atual) trocarFolha(folhaDoPerfil(atual.usuario, atual.plano));
      avisar(atual?.plano ? 'Plano importado: ' + atual.plano.nome + '.' : 'Plano importado.');
    } catch (motivo) {
      avisar(motivo instanceof ErroDeFormato ? motivo.message : 'Não deu para ler esse arquivo.');
    }
  }

  async function salvarNome(form: HTMLFormElement): Promise<void> {
    const nome = limparNome(String(new FormData(form).get('nome') ?? ''));
    const erro = um<HTMLElement>('#nome-erro', form);
    const campo = um<HTMLInputElement>('#novo-nome', form);
    const problema = problemaNoNome(nome) ?? await deps.aoMudarNome(nome);
    erro.textContent = problema ?? '';
    erro.hidden = !problema;
    if (problema) { campo.setAttribute('aria-invalid', 'true'); focar(campo); return; }
    const atual = deps.atual();
    if (atual) trocarFolha(folhaDoPerfil(atual.usuario, atual.plano));
  }

  aoEnviar('nome', (form) => { void salvarNome(form); });

  document.addEventListener('change', (e) => {
    const campo = e.target;
    if (!(campo instanceof HTMLInputElement) || campo.type !== 'file' || !campo.closest('.folha')) return;
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (arquivo) void importar(arquivo);
  });

  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('button[data-perfil-acao]') : null;
    const atual = deps.atual();
    if (!b || !atual) return;
    switch (b.dataset.perfilAcao) {
      case 'nome':
        trocarFolha(folhaDoNome(atual.usuario));
        focar(um<HTMLElement>('#novo-nome'));
        break;
      case 'exportar':
        void exportar(atual.usuario);
        break;
      case 'importar':
        um<HTMLInputElement>('.folha input[type="file"]').click();
        break;
      case 'sair':
        fecharFolha();
        void deps.aoSair();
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
