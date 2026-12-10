/* A tela de entrada: escolher um usuário deste aparelho, criar um ou trazer
   um de um arquivo de backup. Não há senha: os dados ficam só no aparelho. */
import { pedirPermanencia, type Armazem } from './armazem';
import { ErroDeFormato, deBackup, inicial, limparNome, nomeLivre, novoUsuario, problemaNoNome, TAMANHO_MAXIMO_DO_NOME } from './modelo';
import { normalizarCodigo, planoPorCodigo } from './planos';
import type { RefPlano, Usuario } from './tipos';
import { SETA, aoEnviar, esc, focar, um } from './util';

export interface Entrada {
  mostrar(): Promise<void>;
  esconder(): void;
}

interface Dependencias {
  armazem: Armazem;
  aoEntrar(usuario: Usuario): Promise<void>;
}

export function criarEntrada(deps: Dependencias): Entrada {
  const tela = um<HTMLElement>('#tela');
  let ativa = false;
  let usuarios: Usuario[] = [];
  let modo: 'lista' | 'criar' = 'lista';
  /** Mensagem sobre o arquivo de backup, logo abaixo do botão de importar. */
  let avisoDoArquivo = '';

  function topo(pergunta: string): string {
    return '<h1 class="marca" id="entrada-titulo">Phoda 40+</h1><p class="pergunta">' + esc(pergunta) + '</p>' +
      (deps.armazem.duravel ? '' :
        '<p class="alerta">Este navegador não deixou guardar dados. O que for criado aqui some quando a página fechar.</p>');
  }

  function importar(): string {
    return '<div class="importar"><button class="botao-texto" type="button" data-entrada="importar">Importar backup</button>' +
      '<input class="sr" type="file" accept="application/json,.json" tabindex="-1" aria-label="Arquivo de backup">' +
      '<p class="erro" role="alert"' + (avisoDoArquivo ? '' : ' hidden') + '>' + esc(avisoDoArquivo) + '</p></div>';
  }

  const RODAPE = deps.armazem.duravel ? '<p class="miudo">Os dados ficam só neste aparelho.</p>' : '';

  function telaLista(): string {
    return '<section class="entrada" aria-labelledby="entrada-titulo">' + topo('Quem vai treinar?') +
      '<ul class="usuarios">' + usuarios.map((u) =>
        '<li><button class="usuario" type="button" data-entrar="' + esc(u.id) + '">' +
        '<span class="rosto" aria-hidden="true">' + esc(inicial(u.perfil.nome)) + '</span>' +
        '<span class="u-nome">' + esc(u.perfil.nome) + '</span>' + SETA + '</button></li>').join('') + '</ul>' +
      '<button class="botao suave" type="button" data-entrada="novo">Criar usuário</button>' +
      importar() + RODAPE + '</section>';
  }

  function telaCriar(): string {
    const primeiro = usuarios.length === 0;
    return '<section class="entrada" aria-labelledby="entrada-titulo">' +
      topo(primeiro ? 'Para começar, crie seu usuário.' : 'Criar usuário') +
      '<form class="formulario" data-form="criar" novalidate>' +
      '<div class="campo"><label for="nome">Nome</label>' +
      '<input id="nome" name="nome" type="text" maxlength="' + TAMANHO_MAXIMO_DO_NOME + '" autocomplete="nickname" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="nome-erro"></div>' +
      '<p class="erro" id="nome-erro" role="alert" hidden></p>' +
      '<details class="revela"><summary>Tenho um código de plano</summary>' +
      '<div class="campo"><label for="codigo">Código de plano</label>' +
      '<input id="codigo" name="codigo" type="text" maxlength="40" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="codigo-erro"></div>' +
      '<p class="erro" id="codigo-erro" role="alert" hidden></p></details>' +
      '<button class="botao" type="button" data-enviar="1">Criar e entrar</button>' +
      (primeiro ? '' : '<button class="botao-texto" type="button" data-entrada="voltar">Voltar</button>') +
      '</form>' + (primeiro ? importar() : '') + RODAPE + '</section>';
  }

  function desenhar(): void {
    tela.innerHTML = modo === 'criar' ? telaCriar() : telaLista();
  }

  function acusar(form: HTMLFormElement, campo: 'nome' | 'codigo', problema: string | null): void {
    const entrada = um<HTMLInputElement>('input[name="' + campo + '"]', form);
    const erro = um<HTMLElement>('#' + campo + '-erro', form);
    erro.textContent = problema ?? '';
    erro.hidden = !problema;
    if (problema) entrada.setAttribute('aria-invalid', 'true'); else entrada.removeAttribute('aria-invalid');
  }

  async function criar(form: HTMLFormElement): Promise<void> {
    const dados = new FormData(form);
    const nome = limparNome(String(dados.get('nome') ?? ''));
    const codigo = normalizarCodigo(String(dados.get('codigo') ?? ''));
    /* Relê a lista: outra aba pode ter criado alguém nesse meio tempo. */
    usuarios = await deps.armazem.listar();

    const problemaDoNome = problemaNoNome(nome, usuarios.map((u) => u.perfil.nome));
    acusar(form, 'nome', problemaDoNome);
    let plano: RefPlano | null = null;
    let problemaDoCodigo: string | null = null;
    if (codigo) {
      const achado = planoPorCodigo(codigo);
      if (achado) plano = { origem: 'embutido', id: achado.id };
      else problemaDoCodigo = 'Esse código não é de nenhum plano. Confira o código ou deixe em branco.';
    }
    acusar(form, 'codigo', problemaDoCodigo);
    if (problemaDoNome) { focar(um<HTMLElement>('#nome', form)); return; }
    if (problemaDoCodigo) {
      um<HTMLDetailsElement>('details', form).open = true;
      focar(um<HTMLElement>('#codigo', form));
      return;
    }

    const enviar = um<HTMLButtonElement>('button[data-enviar]', form);
    if (enviar.disabled) return;
    enviar.disabled = true;
    try {
      const usuario = novoUsuario(nome, plano, new Date());
      await deps.armazem.salvar(usuario);
      pedirPermanencia();
      await deps.aoEntrar(usuario);
    } catch {
      if (!form.isConnected) return;
      enviar.disabled = false;
      acusar(form, 'nome', 'Não deu para guardar o usuário neste aparelho. Tente de novo.');
    }
  }

  async function trazerDoArquivo(arquivo: File): Promise<void> {
    try {
      const importado = deBackup(await arquivo.text());
      usuarios = await deps.armazem.listar();
      if (usuarios.some((u) => u.id === importado.id)) {
        throw new ErroDeFormato('O usuário desse backup já está neste aparelho.');
      }
      const nome = nomeLivre(importado.perfil.nome, usuarios.map((u) => u.perfil.nome));
      const usuario: Usuario = { ...importado, perfil: { ...importado.perfil, nome } };
      await deps.armazem.salvar(usuario);
      pedirPermanencia();
      avisoDoArquivo = '';
      await deps.aoEntrar(usuario);
    } catch (motivo) {
      avisoDoArquivo = motivo instanceof ErroDeFormato ? motivo.message : 'Não deu para ler esse arquivo.';
      if (ativa) desenhar();
    }
  }

  document.addEventListener('click', (e) => {
    if (!ativa) return;
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('button') : null;
    if (!b) return;
    const id = b.dataset.entrar;
    if (id) {
      void deps.armazem.abrir(id).then((u) => (u ? deps.aoEntrar(u) : mostrar()));
      return;
    }
    switch (b.dataset.entrada) {
      case 'novo':
        modo = 'criar';
        avisoDoArquivo = '';
        desenhar();
        focar(um<HTMLElement>('#nome', tela));
        break;
      case 'voltar':
        modo = 'lista';
        desenhar();
        break;
      case 'importar':
        um<HTMLInputElement>('input[type="file"]', tela).click();
        break;
    }
  });

  document.addEventListener('change', (e) => {
    const campo = e.target;
    if (!ativa || !(campo instanceof HTMLInputElement) || campo.type !== 'file') return;
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (arquivo) void trazerDoArquivo(arquivo);
  });

  aoEnviar('criar', (form) => { if (ativa) void criar(form); });

  async function mostrar(): Promise<void> {
    usuarios = await deps.armazem.listar();
    modo = usuarios.length ? 'lista' : 'criar';
    avisoDoArquivo = '';
    ativa = true;
    desenhar();
    window.scrollTo(0, 0);
  }

  return {
    mostrar,
    esconder() { ativa = false; },
  };
}
