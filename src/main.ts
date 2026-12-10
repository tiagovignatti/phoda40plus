/* A entrada do código: abre o armazenamento e decide entre a tela de entrada
   e as telas de quem já está com a sessão aberta neste aparelho. */
import { abrirArmazem } from './armazem';
import { registrarAtualizacoes } from './atualizacao';
import { criarEntrada } from './entrada';
import { fecharFolha } from './folha';
import { criarPerfil } from './perfil';
import { planoDe, planoPorCodigo } from './planos';
import type { Usuario } from './tipos';
import { criarTelas } from './treino';
import { focar, um } from './util';

const tela = um<HTMLElement>('#tela');

async function iniciar(): Promise<void> {
  const armazem = await abrirArmazem();
  let usuario: Usuario | null = null;

  const perfil = criarPerfil({
    duravel: armazem.duravel,
    atual: () => (usuario ? { usuario, plano: planoDe(usuario) } : null),
    aoTrocarDeUsuario: sair,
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
      const comPlano: Usuario = { ...usuario, plano: { origem: 'embutido', id: plano.id }, atualizadoEm: new Date().toISOString() };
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

  const entrada = criarEntrada({ armazem, aoEntrar: entrar });

  /* Depois de uma troca de tela pedida pela pessoa, o foco vai para o começo
     da tela nova, para quem usa teclado ou leitor de tela. */
  let jaAbriu = false;
  function chegou(): void {
    window.scrollTo(0, 0);
    if (jaAbriu) focar(tela);
    jaAbriu = true;
  }

  async function entrar(quem: Usuario): Promise<void> {
    usuario = quem;
    entrada.esconder();
    telas.mostrar(quem, planoDe(quem));
    chegou();
    await armazem.definirSessao(quem.id).catch(() => { /* a sessão só não fica lembrada */ });
  }

  async function sair(): Promise<void> {
    usuario = null;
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
  tela.innerHTML = '<section class="entrada"><h1 class="marca num">Phoda 40+</h1>' +
    '<p class="sub">Não deu para abrir o app. Feche e abra de novo.</p></section>';
});
registrarAtualizacoes();
