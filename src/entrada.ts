/* A tela de entrada: entrar com o Google ou com um email, escolher uma conta
   que já está neste aparelho, ou trazer uma de um arquivo de backup. Não há
   senha nem confirmação do email: os dados ficam só no aparelho. */
import { pedirPermanencia, type Armazem } from './armazem';
import { lerCredencial, type Google } from './google';
import {
  ErroDeFormato, deBackup, inicial, limparEmail, limparNome, mudado, novoId, novoUsuario, problemaNoEmail, problemaNoNome,
  TAMANHO_MAXIMO_DO_EMAIL, TAMANHO_MAXIMO_DO_NOME,
} from './modelo';
import { normalizarCodigo, planoPorCodigo } from './planos';
import type { RefPlano, Usuario } from './tipos';
import { SETA, aoEnviar, esc, focar, um } from './util';

export interface Entrada {
  mostrar(): Promise<void>;
  esconder(): void;
  /** O Google devolveu a credencial de quem tocou no botão. */
  entrarComGoogle(credencial: string): Promise<void>;
}

interface Dependencias {
  armazem: Armazem;
  google: Google | null;
  clientId: string;
  aoEntrar(usuario: Usuario): Promise<void>;
}

type Modo = 'lista' | 'entrar' | 'novo';

export function criarEntrada(deps: Dependencias): Entrada {
  const tela = um<HTMLElement>('#tela');
  let ativa = false;
  let usuarios: Usuario[] = [];
  let modo: Modo = 'lista';
  /** O email digitado, enquanto a pessoa completa o cadastro. */
  let emailNovo = '';
  /** Mensagem sobre o arquivo de backup, logo abaixo do botão de importar. */
  let avisoDoArquivo = '';
  /** Mensagem do Google, logo abaixo do botão dele. */
  let avisoDoGoogle = '';
  /** Só no primeiro desenho depois de chegar à entrada o prumo balança até parar. */
  let chegando = false;

  /** O peso do prumo, o mesmo do ícone. O fio que sobe até o alto da tela é do CSS. */
  const PESO = '<span class="prumo" aria-hidden="true"><svg viewBox="-190 -262 380 660">' +
    '<circle cx="0" cy="-204" r="33" fill="none" stroke="currentColor" stroke-width="26"/>' +
    '<rect x="-76" y="-150" width="152" height="46" rx="16"/>' +
    '<path d="M-140-92h280l36 88L0 392-176-4z"/></svg></span>';

  /** Um retrato pequeno do app, só para quem enxerga: a semana, o treino de
      hoje e uma fase do objetivo com a agulha no dia de hoje. */
  const AMOSTRA = '<div class="amostra" aria-hidden="true"><div class="am-semana">' +
    ([['seg', 'A'], ['ter', ''], ['qua', 'B'], ['qui', ''], ['sex', 'C'], ['sáb', ''], ['dom', '']] as const).map(([d, cod]) =>
      '<span class="am-dia' + (d === 'qua' ? ' hoje' : '') + (cod ? '' : ' folga') + '"><i>' + d + '</i><b>' + (cod || '·') + '</b></span>').join('') +
    '</div><div class="am-treino"><b>Treino B</b><span class="selo">hoje</span><span class="am-total"><b>47</b> min</span></div>' +
    '<div class="am-fase"><span class="am-nome">Base de força</span><span class="am-datas">semana 3 de 8</span>' +
    '<span class="trilha"><span class="barra" style="left:18%;width:56%"><span class="cheio" style="width:38%"></span></span>' +
    '<span class="agulha" style="left:39%"></span></span></div></div>';

  function fatos(): string {
    return '<dl class="fatos">' +
      '<div><dt>Treino da semana</dt><dd>Cada dia com os exercícios, as séries e o jeito de fazer cada um.</dd></div>' +
      '<div><dt>Objetivo em fases</dt><dd>Uma linha do tempo mostra onde você está e o que falta para avançar.</dd></div>' +
      '<div><dt>Abre sem internet</dt><dd>Depois da primeira visita o app abre sem rede. Dá para instalar na tela de início.</dd></div>' +
      '</dl><p class="fatos-nota">Por enquanto os planos de treino entram por código. O editor de planos chega numa próxima versão.</p>';
  }

  const RODAPE = '<footer class="e-pe">' +
    (deps.armazem.duravel ? '<p>Os dados ficam só neste aparelho.</p>' : '') +
    '<p class="direitos"><span>© 2026 Tiago Vignatti</span> <span>Versão ' + esc(__VERSAO__) + '</span></p></footer>';

  /** A moldura de toda tela de entrada: a marca, o que o app faz, o painel
      com a pergunta da vez e o rodapé. Em tela estreita a apresentação só
      aparece para quem chega pela primeira vez ("inicio"). */
  function moldura(pergunta: string, corpo: string): string {
    const inicio = modo === 'entrar' && usuarios.length === 0;
    const classes = 'entrada' + (inicio ? ' inicio' : '') + (chegando ? ' chegando' : '');
    return '<section class="' + classes + '" aria-labelledby="entrada-titulo">' +
      '<header class="e-topo">' + PESO + '<h1 class="marca" id="entrada-titulo">Prumo</h1></header>' +
      '<div class="e-meio"><div class="apresenta"><p class="lema">O treino da semana, com o objetivo à vista.</p>' +
      '<p class="lema-sub">O Prumo mostra o que fazer em cada dia e em que fase do seu objetivo você está.</p></div>' +
      '<div class="painel"><h2 class="pergunta">' + esc(pergunta) + '</h2>' +
      (deps.armazem.duravel ? '' :
        '<p class="alerta">Este navegador não deixou guardar dados. O que for criado aqui some quando a página fechar.</p>') +
      corpo + '</div>' + AMOSTRA + '</div>' + fatos() + RODAPE + '</section>';
  }

  function importar(): string {
    return '<div class="importar"><button class="botao-texto" type="button" data-entrada="importar">Importar backup</button>' +
      '<input class="sr" type="file" accept="application/json,.json" tabindex="-1" aria-label="Arquivo de backup">' +
      '<p class="erro" role="alert"' + (avisoDoArquivo ? '' : ' hidden') + '>' + esc(avisoDoArquivo) + '</p></div>';
  }

  function telaLista(): string {
    return moldura('Quem vai treinar?',
      '<ul class="usuarios">' + usuarios.map((u) =>
        '<li><button class="usuario" type="button" data-entrar="' + esc(u.id) + '">' +
        '<span class="rosto" aria-hidden="true">' + esc(inicial(u.perfil.nome)) + '</span>' +
        '<span class="u-texto"><span class="u-nome">' + esc(u.perfil.nome) + '</span>' +
        '<span class="u-email">' + esc(u.conta.email) + '</span></span>' + SETA + '</button></li>').join('') + '</ul>' +
      '<button class="botao suave" type="button" data-entrada="outra">Entrar com outra conta</button>' +
      importar());
  }

  function telaEntrar(): string {
    const primeiro = usuarios.length === 0;
    return moldura(primeiro ? 'Entre para começar.' : 'Entrar com outra conta',
      /* O bloco do Google só aparece depois que o botão foi desenhado. */
      '<div class="com-google" hidden><div class="g-botao"></div>' +
      '<p class="erro" id="google-erro" role="alert"' + (avisoDoGoogle ? '' : ' hidden') + '>' + esc(avisoDoGoogle) + '</p>' +
      '<p class="ou"><span>ou</span></p></div>' +
      '<form class="formulario" data-form="email" novalidate>' +
      '<div class="campo"><label for="email">Email</label>' +
      '<input id="email" name="email" type="email" inputmode="email" maxlength="' + TAMANHO_MAXIMO_DO_EMAIL + '" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="email-erro"></div>' +
      '<p class="erro" id="email-erro" role="alert" hidden></p>' +
      '<button class="botao" type="button" data-enviar="1">Continuar com email</button>' +
      (primeiro ? '' : '<button class="botao-texto" type="button" data-entrada="voltar">Voltar</button>') +
      '</form>' + (primeiro ? importar() : ''));
  }

  function telaNovo(): string {
    return moldura('Primeira vez por aqui',
      '<p class="sub">Entrando como ' + esc(emailNovo) + '.</p>' +
      '<form class="formulario" data-form="criar" novalidate>' +
      '<div class="campo"><label for="nome">Como quer ser chamado?</label>' +
      '<input id="nome" name="nome" type="text" maxlength="' + TAMANHO_MAXIMO_DO_NOME + '" autocomplete="given-name" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="nome-erro"></div>' +
      '<p class="erro" id="nome-erro" role="alert" hidden></p>' +
      '<details class="revela"><summary>Tenho um código de plano</summary>' +
      '<div class="campo"><label for="codigo">Código de plano</label>' +
      '<input id="codigo" name="codigo" type="text" maxlength="40" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="codigo-erro"></div>' +
      '<p class="erro" id="codigo-erro" role="alert" hidden></p></details>' +
      '<button class="botao" type="button" data-enviar="1">Criar conta e entrar</button>' +
      '<button class="botao-texto" type="button" data-entrada="voltar">Voltar</button>' +
      '</form>');
  }

  function desenhar(): void {
    tela.innerHTML = modo === 'novo' ? telaNovo() : modo === 'entrar' ? telaEntrar() : telaLista();
    chegando = false;
    const bloco = tela.querySelector<HTMLElement>('.com-google');
    const alvo = bloco?.querySelector<HTMLElement>('.g-botao');
    if (bloco && alvo && deps.google) {
      /* O botão do Google fica da largura dos campos do painel. */
      const largura = um<HTMLElement>('.formulario', tela).getBoundingClientRect().width;
      void deps.google.desenharBotao(alvo, largura).then((pronto) => { if (pronto && bloco.isConnected) bloco.hidden = false; });
    }
  }

  /** Mostra uma mensagem de erro sem redesenhar a tela, para não apagar o que
      a pessoa já digitou. Sem o lugar da mensagem na tela, redesenha. */
  function avisar(seletor: string, texto: string): void {
    const lugar = tela.querySelector<HTMLElement>(seletor);
    if (!lugar) { desenhar(); return; }
    lugar.textContent = texto;
    lugar.hidden = !texto;
  }

  function irPara(novo: Modo, foco?: string): void {
    modo = novo;
    desenhar();
    if (foco) focar(um<HTMLElement>(foco, tela));
  }

  function acusar(form: HTMLFormElement, campo: 'nome' | 'codigo' | 'email', problema: string | null): void {
    const entrada = um<HTMLInputElement>('input[name="' + campo + '"]', form);
    const erro = um<HTMLElement>('#' + campo + '-erro', form);
    erro.textContent = problema ?? '';
    erro.hidden = !problema;
    if (problema) entrada.setAttribute('aria-invalid', 'true'); else entrada.removeAttribute('aria-invalid');
  }

  async function guardarEEntrar(usuario: Usuario): Promise<void> {
    await deps.armazem.salvar(usuario);
    pedirPermanencia();
    avisoDoArquivo = '';
    avisoDoGoogle = '';
    await deps.aoEntrar(usuario);
  }

  async function continuarComEmail(form: HTMLFormElement): Promise<void> {
    const email = limparEmail(String(new FormData(form).get('email') ?? ''));
    const problema = problemaNoEmail(email);
    acusar(form, 'email', problema);
    if (problema) { focar(um<HTMLElement>('#email', form)); return; }
    const existente = await deps.armazem.porEmail(email);
    if (existente) { await deps.aoEntrar(existente); return; }
    emailNovo = email;
    irPara('novo', '#nome');
  }

  async function criar(form: HTMLFormElement): Promise<void> {
    const dados = new FormData(form);
    const nome = limparNome(String(dados.get('nome') ?? ''));
    const codigo = normalizarCodigo(String(dados.get('codigo') ?? ''));

    const problemaDoNome = problemaNoNome(nome);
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
      /* Outra aba pode ter criado a mesma conta nesse meio tempo. */
      const existente = await deps.armazem.porEmail(emailNovo);
      if (existente) { await deps.aoEntrar(existente); return; }
      await guardarEEntrar(novoUsuario({ email: emailNovo }, nome, plano, new Date()));
    } catch {
      if (!form.isConnected) return;
      enviar.disabled = false;
      acusar(form, 'nome', 'Não deu para guardar a conta neste aparelho. Tente de novo.');
    }
  }

  async function entrarComGoogle(credencial: string): Promise<void> {
    if (!ativa) return;
    try {
      const pessoa = lerCredencial(credencial, deps.clientId, new Date());
      const conta = { email: pessoa.email, google: { sub: pessoa.sub } };
      const existente = await deps.armazem.porEmail(pessoa.email);
      if (!existente) {
        await guardarEEntrar(novoUsuario(conta, pessoa.nome, null, new Date()));
      } else if (existente.conta.google?.sub !== pessoa.sub) {
        /* A conta era só de email: agora fica ligada ao Google também. */
        await guardarEEntrar(mudado(existente, { conta }, new Date()));
      } else {
        avisoDoGoogle = '';
        await deps.aoEntrar(existente);
      }
    } catch (motivo) {
      avisoDoGoogle = motivo instanceof ErroDeFormato ? motivo.message : 'Não deu para entrar com o Google. Tente de novo.';
      if (ativa) avisar('#google-erro', avisoDoGoogle);
    }
  }

  async function trazerDoArquivo(arquivo: File): Promise<void> {
    try {
      const lido = deBackup(await arquivo.text());
      if (lido.tipo === 'antigo') {
        throw new ErroDeFormato('Esse backup é de antes do login por email. Entre na sua conta e importe pelo perfil.');
      }
      if (await deps.armazem.porEmail(lido.usuario.conta.email)) {
        throw new ErroDeFormato('Essa conta já está neste aparelho. Entre nela e importe pelo perfil.');
      }
      const ocupado = (await deps.armazem.abrir(lido.usuario.id)) !== null;
      await guardarEEntrar(ocupado ? { ...lido.usuario, id: novoId() } : lido.usuario);
    } catch (motivo) {
      avisoDoArquivo = motivo instanceof ErroDeFormato ? motivo.message : 'Não deu para ler esse arquivo.';
      if (ativa) avisar('.importar .erro', avisoDoArquivo);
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
      case 'outra':
        avisoDoArquivo = '';
        irPara('entrar', '#email');
        break;
      case 'voltar':
        irPara(modo === 'novo' ? 'entrar' : 'lista', modo === 'novo' ? '#email' : undefined);
        break;
      case 'importar':
        um<HTMLInputElement>('input[type="file"]', tela).click();
        break;
    }
  });

  document.addEventListener('change', (e) => {
    const campo = e.target;
    if (!ativa || !(campo instanceof HTMLInputElement) || campo.type !== 'file' || !tela.contains(campo)) return;
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (arquivo) void trazerDoArquivo(arquivo);
  });

  aoEnviar('email', (form) => { if (ativa) void continuarComEmail(form); });
  aoEnviar('criar', (form) => { if (ativa) void criar(form); });

  async function mostrar(): Promise<void> {
    usuarios = await deps.armazem.listar();
    modo = usuarios.length ? 'lista' : 'entrar';
    avisoDoArquivo = '';
    avisoDoGoogle = '';
    ativa = true;
    chegando = true;
    /* A entrada usa a largura toda da janela; as telas do app, uma coluna. */
    document.documentElement.classList.add('na-entrada');
    desenhar();
    window.scrollTo(0, 0);
  }

  return {
    mostrar,
    esconder() {
      ativa = false;
      document.documentElement.classList.remove('na-entrada');
    },
    entrarComGoogle,
  };
}
