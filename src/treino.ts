/* As telas de quem entrou: o treino do dia, em listas por bloco, e a linha do
   tempo do objetivo. Sem plano, as duas mostram um estado vazio. */
import { abrirFolha, folhaAberta } from './folha';
import { inicial } from './modelo';
import type { DiaDaSemana, Item, Objetivo, Plano, Treino, Usuario } from './tipos';
import {
  DOW, DOW_L, ORDEM, SETA, aoEnviar, curta, dia, diaDaSemana, dif, doseHTML, esc, focar, longa, mais, maiuscula, meiaNoite, mesCurto,
  saudacao, um,
} from './util';

type Aba = 'treino' | 'objetivo';

interface Estado {
  aba: Aba;
  hoje: Date;
  /** O dia escolhido na faixa da semana. */
  dow: DiaDaSemana;
  /** A saudação que está na tela, para trocar quando a manhã vira tarde. */
  saudacao: string;
}

interface Situacao {
  tipo: 'aberta' | 'feito' | 'futuro' | 'agora-f';
  texto: string;
}

/** O que o plano de um usuário desenha. */
interface Desenhos {
  faixaDaSemana(): string;
  dia(): string;
  objetivo(): string;
  folhaItem(letra: string, bloco: number, item: number): string | null;
  folhaCasa(): string | null;
  folhaFase(id: string): string | null;
}

function desenhosDoPlano(plano: Plano, estado: Estado): Desenhos {
  /* ───────── Treino ───────── */

  function totalDe(t: Treino): number {
    const ultimoBloco = t.blocos[t.blocos.length - 1];
    const ultimoItem = ultimoBloco?.slots[ultimoBloco.slots.length - 1];
    return ultimoItem ? ultimoItem.ate : 0;
  }

  function rotuloDoDia(d: DiaDaSemana): string {
    const c = plano.semana[d];
    if (!c) return DOW_L[d] + ', descanso';
    if (c === 'FUT') return DOW_L[d] + ', futevôlei';
    return DOW_L[d] + ', treino ' + c;
  }

  function faixaDaSemana(): string {
    const hojeDow = diaDaSemana(estado.hoje);
    let h = '<div class="semana" role="group" aria-label="Dias da semana">';
    ORDEM.forEach((d) => {
      const c = plano.semana[d];
      const texto = c ? (c === 'FUT' ? 'Fut' : c) : '·';
      h += '<button class="dia' + (c ? '' : ' folga') + (d === hojeDow ? ' e-hoje' : '') + '" data-dow="' + d +
        '" aria-pressed="' + (d === estado.dow) + '" aria-label="' + esc(rotuloDoDia(d)) + (d === hojeDow ? ', hoje' : '') + '">' +
        '<span class="dow" aria-hidden="true">' + DOW[d] + '</span>' +
        '<span class="cod' + (texto.length > 1 ? ' longo' : '') + '" aria-hidden="true">' + texto + '</span></button>';
    });
    return h + '</div>';
  }

  function telaDoDia(): string {
    const sel = estado.dow;
    const cod = plano.semana[sel];
    const treino = cod && cod !== 'FUT' ? plano.treinos[cod] : undefined;
    if (cod === 'FUT') return telaFutevolei();
    if (treino) return telaTreino(treino) + cartaoCasa(sel);
    return telaDescanso(sel, sel === diaDaSemana(estado.hoje));
  }

  /** O título do dia escolhido, com “hoje” ou o nome do dia ao lado. */
  function cabDoDia(titulo: string, minutos = 0): string {
    const eHoje = estado.dow === diaDaSemana(estado.hoje);
    return '<div class="cab"><h1>' + esc(titulo) + '</h1>' +
      (eHoje ? '<span class="selo">hoje</span>' : '<span class="quando">' + DOW_L[estado.dow] + '</span>') +
      (minutos ? '<p class="total"><b>' + minutos + '</b> min</p>' : '') + '</div>';
  }

  /* Cada bloco é uma lista. À esquerda de cada exercício, o minuto do treino
     em que ele começa. O “como fazer” fica na folha, a um toque. */
  function telaTreino(t: Treino): string {
    let h = '<section aria-label="Treino ' + esc(t.letra) + '">' + cabDoDia('Treino ' + t.letra, totalDe(t)) +
      '<p class="sub">' + esc(t.titulo) + '</p>' +
      (t.contexto ? '<p class="contexto">' + esc(t.contexto) + '</p>' : '') +
      '<ol class="blocos">';
    t.blocos.forEach((b, bi) => {
      h += '<li><h2 class="b-cab"><span>' + esc(b.nome) + '</span>' +
        (b.nucleo ? '<span class="essencial">essencial</span>' : '') + '</h2><ol class="lista">';
      b.slots.forEach((s, si) => {
        h += '<li><button class="item" data-treino="' + esc(t.letra) + '" data-b="' + bi + '" data-s="' + si + '" aria-haspopup="dialog">' +
          '<span class="t" aria-hidden="true">' + s.de + '\u2032</span>' +
          '<span class="nome">' + esc(s.nome) + '</span>' +
          '<span class="dose">' + s.dose.map((d) => '<span>' + doseHTML(d) + '</span>').join('') +
          (s.nota ? '<small>' + esc(s.nota) + '</small>' : '') + '</span>' + SETA +
          '<span class="sr">, minutos ' + s.de + ' a ' + s.ate + '</span></button></li>';
      });
      h += '</ol></li>';
    });
    return h + '</ol></section>';
  }

  /* A sessão de casa aparece nos dias marcados em plano.emCasa. */
  function doseDeCasa(): string {
    let dose = plano.escada[0]?.dose ?? '';
    plano.escada.forEach((p) => { if (p.dose && estado.hoje >= dia(p.previsto)) dose = p.dose; });
    return dose;
  }

  function cartaoCasa(d: DiaDaSemana): string {
    const c = plano.emCasa;
    if (!c || !c.dias.includes(d)) return '';
    const opcional = (c.opcional ?? []).includes(d);
    return '<h2 class="b-cab">' + (opcional ? 'Em casa, opcional' : 'Em casa') + '</h2>' +
      '<button class="casa" data-casa="1" aria-haspopup="dialog"><span class="c-nome">' + esc(c.nome) + '</span>' +
      '<span class="dose">' + doseHTML(doseDeCasa()) + '</span>' + SETA + '</button>';
  }

  function telaFutevolei(): string {
    const f = plano.futevolei;
    return '<section aria-label="' + esc(f.titulo) + '">' + cabDoDia(f.titulo) +
      '<p class="hora">' + esc(f.hora) + '<small>' + esc(f.resumo) + '</small></p>' +
      '<ul class="notas">' + f.notas.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul></section>' +
      semaforo();
  }

  function proximaSessao(d: DiaDaSemana): DiaDaSemana | null {
    for (let i = 1; i <= 7; i++) {
      const k = ((d + i) % 7) as DiaDaSemana;
      if (plano.semana[k]) return k;
    }
    return null;
  }

  function telaDescanso(sel: DiaDaSemana, eHoje: boolean): string {
    const k = proximaSessao(sel);
    let h = '<section aria-label="Descanso">' + cabDoDia('Descanso') +
      '<p class="sub">' + (eHoje ? 'Hoje não tem treino.' : maiuscula(DOW_L[sel]) + ' não tem treino.') + '</p>' +
      '<p class="contexto">O tendão se adapta no intervalo entre as cargas. Dormir bem conta como treino.</p>' +
      cartaoCasa(sel);
    if (k !== null) {
      const c = plano.semana[k] ?? '';
      h += '<button class="proximo" data-ir="' + k + '"><span><span class="c-rot">A seguir, ' + DOW_L[k] + '</span>' +
        '<span class="c-nome">' + (c === 'FUT' ? esc(plano.futevolei.titulo) : 'Treino ' + esc(c)) + '</span></span>' + SETA + '</button>';
    }
    return h + '</section>';
  }

  /* ───────── Objetivo ───────── */

  function situacao(o: Objetivo): Situacao {
    if (o.aberta) return { tipo: 'aberta', texto: 'A definir' };
    const ini = dia(o.inicio);
    const fim = dia(o.fim);
    const h = estado.hoje;
    if (h > fim) return { tipo: 'feito', texto: 'Concluído' };
    if (h < ini) {
      const n = dif(ini, h);
      return { tipo: 'futuro', texto: n === 1 ? 'Começa amanhã' : 'Começa em ' + n + ' dias, ' + DOW_L[diaDaSemana(ini)] };
    }
    const sem = Math.floor(dif(h, ini) / 7) + 1;
    const tot = Math.ceil((dif(fim, ini) + 1) / 7);
    return { tipo: 'agora-f', texto: 'Em curso, semana ' + sem + ' de ' + tot };
  }

  /** O trecho de calendário que a linha do tempo mostra. */
  function janela(): { ini: Date; fim: Date; dias: number; max: Date } {
    const datas: Date[] = [estado.hoje];
    plano.objetivos.forEach((o) => { if (!o.aberta) datas.push(dia(o.inicio), dia(o.fim)); });
    const tempos = datas.map((d) => d.getTime());
    const min = new Date(Math.min(...tempos));
    const max = new Date(Math.max(...tempos));
    const temAberta = plano.objetivos.some((o) => o.aberta);
    const ini = new Date(min.getFullYear(), min.getMonth(), 1);
    const fim = new Date(max.getFullYear(), max.getMonth() + (temAberta ? 3 : 1), 1);
    return { ini, fim, dias: dif(fim, ini), max };
  }

  function telaObjetivo(): string {
    const j = janela();
    const pct = (d: Date): number => Math.max(0, Math.min(100, dif(d, j.ini) / j.dias * 100));
    const f2 = (n: number): string => n.toFixed(2);
    const hojePct = pct(estado.hoje);

    const emCurso = plano.objetivos.filter((o) => situacao(o).tipo === 'agora-f');
    const futuras = plano.objetivos.filter((o) => situacao(o).tipo === 'futuro');
    const primeiraEmCurso = emCurso[0];
    const primeiraFutura = futuras[0];
    let h = '<section class="agora" aria-label="Fase atual">';
    if (primeiraEmCurso) {
      h += '<p class="rot">Agora</p>' + emCurso.map((o) => '<h1>' + esc(o.nome) + '</h1>').join('') +
        '<p class="resumo">' + esc(primeiraEmCurso.resumo) + '</p>';
    } else if (primeiraFutura) {
      h += '<p class="rot">A seguir</p><h1>' + esc(primeiraFutura.nome) + '</h1><p class="resumo">' + esc(primeiraFutura.resumo) + '</p>';
    } else {
      h += '<p class="rot">Agora</p><h1>Sem fase em curso</h1><p class="resumo">Defina a próxima fase no plano.</p>';
    }
    h += '</section>';

    const meses: Date[] = [];
    for (let m = new Date(j.ini); m < j.fim; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) meses.push(m);

    h += '<section class="tempo" aria-label="Linha do tempo"><div class="eixo" aria-hidden="true">';
    /* Todo mês ganha um risco, mas só uns quatro ganham nome, para caberem
       numa tela estreita com letra grande. O ano aparece quando muda. */
    const passo = Math.ceil(meses.length / 4);
    let ano = meses[0]?.getFullYear();
    meses.forEach((d, i) => {
      let rotulo = '';
      if (i % passo === 0) {
        rotulo = mesCurto(d);
        if (d.getFullYear() !== ano) {
          ano = d.getFullYear();
          rotulo += ' ' + String(ano).slice(2);
        }
      }
      h += '<span class="mes" style="left:' + f2(pct(d)) + '%">' + rotulo + '</span>';
    });
    h += '<span class="aqui' + (hojePct < 8 ? ' esq' : hojePct > 92 ? ' dir' : '') + '" style="left:' + f2(hojePct) + '%">hoje, ' + curta(estado.hoje) + '</span></div><ol>';

    plano.objetivos.forEach((o) => {
      const s = situacao(o);
      let esq: number;
      let larg: number;
      let datas = '2027';
      let cheio = '';
      let marcos = '';
      if (o.aberta) {
        esq = Math.min(92, pct(mais(j.max, 21)));
        larg = 100 - esq;
      } else {
        const ini = dia(o.inicio);
        const fim = dia(o.fim);
        const duracao = dif(fim, ini) + 1;
        esq = pct(ini);
        larg = Math.max(1.2, pct(mais(fim, 1)) - esq);
        datas = curta(ini) + ' – ' + curta(fim);
        if (s.tipo === 'agora-f') {
          cheio = '<span class="cheio" style="width:' + f2((dif(estado.hoje, ini) + 1) / duracao * 100) + '%"></span>';
        }
        (o.marcos ?? []).forEach((mk) => {
          marcos += '<span class="marco" style="left:' + f2(dif(dia(mk.data), ini) / duracao * 100) + '%"></span>';
        });
      }
      h += '<li><button class="fase ' + s.tipo + '" data-fase="' + esc(o.id) + '" aria-haspopup="dialog">' +
        '<span class="f-cab"><span class="f-nome">' + esc(o.nome) + '</span><span class="f-datas">' + datas + '</span></span>' +
        '<span class="trilha" aria-hidden="true">' +
        '<span class="barra" style="left:' + f2(esq) + '%;width:' + f2(larg) + '%">' + cheio + marcos + '</span>' +
        '<span class="agulha" style="left:' + f2(hojePct) + '%"></span></span>' +
        '<span class="f-estado">' + esc(s.texto) + '</span>' +
        (s.tipo === 'agora-f' && o.criterio ? '<span class="f-crit">Para avançar: ' + esc(o.criterio) + '</span>' : '') +
        '</button></li>';
    });
    h += '</ol></section>' + semaforo();
    return h;
  }

  function semaforo(): string {
    const s = plano.semaforo;
    return '<section class="semaforo"><h2>' + esc(s.titulo) + '</h2><ol>' + s.faixas.map((f) =>
      '<li><span class="luz ' + esc(f.cor) + '" aria-hidden="true"></span><span class="faixa">' + esc(f.faixa) + '</span>' +
      '<span class="s-txt"><b>' + esc(f.nome) + '.</b> ' + esc(f.texto) + '</span></li>').join('') + '</ol></section>';
  }

  /* ───────── Folhas de detalhe ───────── */

  function escadaHTML(): string {
    let atual = -1;
    plano.escada.forEach((p, i) => { if (estado.hoje >= dia(p.previsto)) atual = i; });
    return '<h3>Escada da corda</h3><ol class="escada">' + plano.escada.map((p, i) =>
      '<li' + (i === atual ? ' class="atual"' : '') + '><span class="n">' + (i + 1) + '</span><span>' +
      '<span class="e-nome">' + esc(p.nome) + '</span><span class="e-data">' +
      (i === atual ? 'Previsto para agora' : 'A partir de ' + longa(dia(p.previsto))) + '</span></span></li>').join('') +
      '</ol><p class="miudo">As datas são previsão. Só sobe de degrau quem passou limpo no dia seguinte.</p>';
  }

  function folhaItem(t: Treino, s: Item): string {
    let h = '<h2 id="folha-titulo">' + esc(s.nome) + '</h2>' +
      '<p class="onde">Treino ' + esc(t.letra) + ', do minuto ' + s.de + ' ao ' + s.ate + '</p>';
    if (s.dose.length === 1) {
      h += '<p class="unica">' + doseHTML(s.dose[0] ?? '') + (s.nota ? '<small>' + esc(s.nota) + '</small>' : '') + '</p>';
    } else {
      h += '<dl class="doses">' + s.dose.map((d, i) =>
        '<div><dt>' + esc(s.rotulos?.[i] ?? '') + '</dt><dd>' + doseHTML(d) + '</dd></div>').join('') + '</dl>';
    }
    if (s.regra) h += '<p class="regra">' + esc(s.regra) + '</p>';
    if (s.como) h += '<h3>Como fazer</h3><p>' + esc(s.como) + '</p>';
    if (s.escada) h += escadaHTML();
    if (s.porque) h += '<h3>Por quê</h3><p>' + esc(s.porque) + '</p>';
    return h;
  }

  function folhaCasa(): string | null {
    const c = plano.emCasa;
    if (!c) return null;
    let h = '<h2 id="folha-titulo">' + esc(c.nome) + '</h2>' +
      '<p class="onde">' + esc(c.quando) + '</p>' +
      '<p class="unica">' + doseHTML(doseDeCasa()) + '</p>';
    if (c.regra) h += '<p class="regra">' + esc(c.regra) + '</p>';
    if (c.como) h += '<h3>Como fazer</h3><p>' + esc(c.como) + '</p>';
    h += escadaHTML();
    if (c.porque) h += '<h3>Por quê</h3><p>' + esc(c.porque) + '</p>';
    return h;
  }

  function folhaFase(o: Objetivo): string {
    const s = situacao(o);
    let h = '<h2 id="folha-titulo">' + esc(o.nome) + '</h2>';
    if (o.aberta) {
      h += '<p class="onde">Sem datas ainda.</p>';
    } else {
      const ini = dia(o.inicio);
      const fim = dia(o.fim);
      const mesmoAno = ini.getFullYear() === fim.getFullYear();
      h += '<p class="onde">' + longa(ini) + (mesmoAno ? '' : ' de ' + ini.getFullYear()) + ' a ' + longa(fim) + ' de ' + fim.getFullYear() +
        '. ' + esc(s.texto) + '.</p>';
    }
    h += '<p class="corrido">' + esc(o.resumo) + '</p>';
    if (!o.aberta) (o.marcos ?? []).forEach((mk) => { h += '<p class="regra">' + esc(mk.texto) + '</p>'; });
    if (o.criterio) h += '<h3>Para avançar</h3><p>' + esc(o.criterio) + '</p>';
    if (o.escada) h += escadaHTML();
    return h;
  }

  return {
    faixaDaSemana,
    dia: telaDoDia,
    objetivo: telaObjetivo,
    folhaItem(letra, bloco, item) {
      const t = plano.treinos[letra];
      const s = t?.blocos[bloco]?.slots[item];
      return t && s ? folhaItem(t, s) : null;
    },
    folhaCasa,
    folhaFase(id) {
      const o = plano.objetivos.find((x) => x.id === id);
      return o ? folhaFase(o) : null;
    },
  };
}

/* ───────── As telas e seus eventos ───────── */

export interface Telas {
  /** Desenha as telas de um usuário, a partir do dia de hoje. */
  mostrar(usuario: Usuario, plano: Plano | null): void;
  esconder(): void;
}

interface Dependencias {
  aoAbrirPerfil(): void;
  /** Liga ao usuário o plano desse código. Devolve o problema, em palavras para a tela, ou null se deu certo. */
  aoUsarCodigo(codigo: string): Promise<string | null>;
}

export function criarTelas(deps: Dependencias): Telas {
  const agora = new Date();
  const estado: Estado = { aba: 'treino', hoje: meiaNoite(agora), dow: diaDaSemana(agora), saudacao: saudacao(agora) };
  const tela = um<HTMLElement>('#tela');
  const abas = um<HTMLElement>('.abas');
  let usuario: Usuario | null = null;
  let desenhos: Desenhos | null = null;

  /* O topo de toda tela: a data de hoje e o botão do perfil. Na aba de treino
     vem também a saudação, que diz quem está usando o app. */
  function cabecalho(comSaudacao: boolean, resto = ''): string {
    const nome = usuario ? usuario.perfil.nome : '';
    const data = maiuscula(DOW_L[diaDaSemana(estado.hoje)] + ', ' + longa(estado.hoje));
    return '<header class="topo"><div class="linha-data"><p class="data">' + esc(data) + '</p>' +
      '<button class="eu" data-perfil="1" aria-haspopup="dialog" aria-label="Perfil de ' + esc(nome) + '">' +
      '<span aria-hidden="true">' + esc(inicial(nome)) + '</span></button></div>' +
      (comSaudacao ? '<p class="saudacao">' + esc(estado.saudacao + ', ' + nome) + '</p>' : '') + resto + '</header>';
  }

  function telaTreino(): string {
    if (!desenhos) return cabecalho(true) + semPlano();
    return cabecalho(true, desenhos.faixaDaSemana()) + desenhos.dia();
  }

  function telaObjetivo(): string {
    if (desenhos) return cabecalho(false) + desenhos.objetivo();
    return cabecalho(false) + '<section class="vazio" aria-label="Sem objetivo"><h1>Sem objetivo</h1>' +
      '<p class="sub">As fases aparecem aqui quando houver um plano.</p></section>';
  }

  function semPlano(): string {
    const nome = usuario ? usuario.perfil.nome : '';
    return '<section class="vazio" aria-label="Sem plano"><h1>Sem plano</h1>' +
      '<p class="sub">' + esc(nome) + ' ainda não tem um plano de treinos.</p>' +
      '<p class="contexto">O editor de planos chega numa próxima versão.</p>' +
      '<details class="revela"><summary>Tenho um código de plano</summary>' +
      '<form class="formulario" data-form="codigo" novalidate>' +
      '<div class="campo"><label for="codigo">Código de plano</label>' +
      '<input id="codigo" name="codigo" type="text" maxlength="40" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="codigo-erro"></div>' +
      '<p class="erro" id="codigo-erro" role="alert" hidden></p>' +
      '<button class="botao" type="button" data-enviar="1">Usar este plano</button></form></details></section>';
  }

  function desenhar(): void {
    tela.innerHTML = estado.aba === 'objetivo' ? telaObjetivo() : telaTreino();
    document.querySelectorAll<HTMLElement>('.aba').forEach((aba) => {
      if (aba.dataset.aba === estado.aba) aba.setAttribute('aria-current', 'page');
      else aba.removeAttribute('aria-current');
    });
  }

  function diaDoBotao(valor: string | undefined): DiaDaSemana | null {
    const n = Number(valor);
    return valor !== undefined && Number.isInteger(n) && n >= 0 && n <= 6 ? (n as DiaDaSemana) : null;
  }

  function abrir(html: string | null | undefined): void {
    if (html) abrirFolha(html);
  }

  document.addEventListener('click', (e) => {
    if (!usuario) return;
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('button') : null;
    if (!b) return;
    const dados = b.dataset;
    if (dados.aba === 'treino' || dados.aba === 'objetivo') {
      if (estado.aba !== dados.aba) { estado.aba = dados.aba; desenhar(); }
      window.scrollTo(0, 0);
    } else if (dados.perfil) {
      deps.aoAbrirPerfil();
    } else if (dados.dow !== undefined) {
      const d = diaDoBotao(dados.dow);
      if (d === null) return;
      estado.dow = d;
      desenhar();
      const alvo = tela.querySelector<HTMLElement>('.dia[aria-pressed="true"]');
      if (alvo) focar(alvo);
    } else if (dados.ir !== undefined) {
      const d = diaDoBotao(dados.ir);
      if (d === null) return;
      estado.dow = d;
      desenhar();
      window.scrollTo(0, 0);
    } else if (dados.casa) {
      abrir(desenhos?.folhaCasa());
    } else if (b.classList.contains('item')) {
      abrir(desenhos?.folhaItem(dados.treino ?? '', Number(dados.b), Number(dados.s)));
    } else if (dados.fase) {
      abrir(desenhos?.folhaFase(dados.fase));
    }
  });

  aoEnviar('codigo', (form) => {
    if (!usuario) return;
    const campo = um<HTMLInputElement>('input[name="codigo"]', form);
    const erro = um<HTMLElement>('.erro', form);
    void deps.aoUsarCodigo(campo.value).then((problema) => {
      if (!problema || !form.isConnected) return;
      erro.textContent = problema;
      erro.hidden = false;
      campo.setAttribute('aria-invalid', 'true');
      focar(campo);
    });
  });

  /* O app fica aberto por dias na tela de início: confere a data ao voltar. */
  function virouODia(): boolean {
    const hoje = meiaNoite(new Date());
    if (hoje.getTime() === estado.hoje.getTime()) return false;
    const estavaHoje = estado.dow === diaDaSemana(estado.hoje);
    estado.hoje = hoje;
    if (estavaHoje) estado.dow = diaDaSemana(hoje);
    return true;
  }
  function mudouASaudacao(): boolean {
    const atual = saudacao(new Date());
    if (atual === estado.saudacao) return false;
    estado.saudacao = atual;
    return true;
  }
  function conferirData(): void {
    const virou = virouODia();
    const mudou = mudouASaudacao();
    if ((virou || mudou) && usuario && !folhaAberta()) desenhar();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirData(); });
  window.addEventListener('pageshow', conferirData);
  window.setInterval(conferirData, 60000);

  return {
    mostrar(quem, plano) {
      const mesmoUsuario = usuario?.id === quem.id;
      usuario = quem;
      virouODia();
      mudouASaudacao();
      if (!mesmoUsuario) {
        estado.aba = 'treino';
        estado.dow = diaDaSemana(estado.hoje);
      }
      desenhos = plano ? desenhosDoPlano(plano, estado) : null;
      abas.hidden = false;
      desenhar();
    },
    esconder() {
      usuario = null;
      desenhos = null;
      abas.hidden = true;
      tela.innerHTML = '';
    },
  };
}
