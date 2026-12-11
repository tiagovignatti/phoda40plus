/* A entrada do código: abre o armazenamento e decide entre a tela de entrada
   e as telas de quem já está com a sessão aberta neste aparelho. */
import { abrirArmazem } from './armazem';
import { registrarAtualizacoes } from './atualizacao';
import { criarConvite } from './convite';
import { criarEntrada } from './entrada';
import { novaFicha } from './ficha';
import { fecharFolha } from './folha';
import { clientIdDaPagina, criarGoogle } from './google';
import { mudado } from './modelo';
import { criarPerfil } from './perfil';
import { planoDe, planoPorCodigo } from './planos';
import type { Ficha, Usuario } from './tipos';
import { criarTelas } from './treino';
import { focar, um } from './util';

const tela = um<HTMLElement>('#tela');
const ESPERA_PELA_FICHA_MS = 1500;

async function iniciar(): Promise<void> {
  const armazem = await abrirArmazem();
  let usuario: Usuario | null = null;
  /** A ficha de quem entrou. Fica null se o aparelho demorar a entregar:
      aí o perfil abre sem o resumo e sem as perguntas até ela chegar. */
  let ficha: Ficha | null = null;

  const convite = criarConvite({
    duravel: armazem.duravel,
    ficha: () => (usuario ? ficha : null),
    async guardar(nova) {
      /* Vale na hora, antes de o disco confirmar: um “Agora não” não pode
         deixar o convite voltar enquanto a gravação está a caminho. */
      const antes = ficha;
      ficha = nova;
      try {
        await armazem.salvarFicha(nova);
      } catch {
        if (ficha === nova) ficha = antes;
        return false;
      }
      return true;
    },
  });

  const perfil = criarPerfil({
    duravel: armazem.duravel,
    atual: () => (usuario ? { usuario, plano: planoDe(usuario), ficha } : null),
    aoPerguntar: () => convite.perguntar(),
    aoVerRespostas: () => convite.verRespostas(),
    aoSair: sair,
    async aoMudarNome(nome) {
      if (!usuario) return null;
      const novo = mudado(usuario, { nome }, new Date());
      try { await armazem.salvar(novo); } catch { return 'Não deu para guardar o nome neste aparelho. Tente de novo.'; }
      usuario = novo;
      telas.mostrar(novo, planoDe(novo));
      return null;
    },
    async aoApagar(quem) {
      await armazem.remover(quem.id);
      await sair();
    },
  });

  const telas = criarTelas({
    aoAbrirPerfil: () => perfil.abrir(),
    async aoUsarCodigo(codigo) {
      const plano = planoPorCodigo(codigo);
      if (!usuario) return null;
      if (!codigo.trim()) return 'Escreva o código do plano.';
      if (!plano) return 'Esse código não é de nenhum plano. Confira o código.';
      const comPlano = mudado(usuario, { plano: { origem: 'embutido', id: plano.id } }, new Date());
      try {
        await armazem.salvar(comPlano);
      } catch {
        return 'Não deu para guardar o plano neste aparelho. Tente de novo.';
      }
      usuario = comPlano;
      telas.mostrar(comPlano, plano);
      return null;
    },
  });

  const clientId = clientIdDaPagina();
  const google = clientId ? criarGoogle(clientId, (credencial) => { void entrada.entrarComGoogle(credencial); }) : null;
  const entrada = criarEntrada({ armazem, google, clientId, aoEntrar: entrar });

  /* Depois de uma troca de tela pedida pela pessoa, o foco vai para o começo
     da tela nova, para quem usa teclado ou leitor de tela. */
  let jaAbriu = false;
  function chegou(): void {
    window.scrollTo(0, 0);
    if (jaAbriu) focar(tela);
    jaAbriu = true;
  }

  async function entrar(quem: Usuario): Promise<void> {
    /* O treino não espera pela ficha: se o aparelho demorar a entregar, a
       pessoa entra assim mesmo e a ficha chega depois. */
    const leitura = armazem.ficha(quem.id).catch(() => null);
    const semEspera = new Promise<undefined>((ok) => { window.setTimeout(() => ok(undefined), ESPERA_PELA_FICHA_MS); });
    const guardada = await Promise.race([leitura, semEspera]);
    ficha = guardada === undefined ? null : guardada ?? novaFicha(quem.id, new Date());
    if (guardada === undefined) {
      void leitura.then((atrasada) => {
        if (usuario?.id === quem.id && !ficha) ficha = atrasada ?? novaFicha(quem.id, new Date());
      });
    }
    usuario = quem;
    entrada.esconder();
    telas.mostrar(quem, planoDe(quem));
    chegou();
    await armazem.definirSessao(quem.id).catch(() => { /* a sessão só não fica lembrada */ });
  }

  async function sair(): Promise<void> {
    usuario = null;
    ficha = null;
    convite.esconder();
    google?.esquecer();
    fecharFolha();
    telas.esconder();
    const esquecer = armazem.definirSessao(null).catch(() => { /* nada a desfazer */ });
    await entrada.mostrar();
    chegou();
    await esquecer;
  }

  const id = await armazem.sessao().catch(() => null);
  const lembrado = id ? await armazem.abrir(id).catch(() => null) : null;
  if (lembrado) await entrar(lembrado); else await sair();
}

iniciar().catch(() => {
  tela.innerHTML = '<section class="entrada"><h1 class="marca">Prumo</h1>' +
    '<p class="sub">Não deu para abrir o app. Feche e abra de novo.</p></section>';
});
registrarAtualizacoes();
