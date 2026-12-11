/* Formato dos dados do app: o plano de treinos (plano.ts), o documento de
   cada usuário (modelo.ts) e a ficha dele (ficha.ts). Tudo fica guardado no
   aparelho (armazem.ts). */

/** 0 = domingo … 6 = sábado, como em Date.getDay(). */
export type DiaDaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Data sem hora, no formato AAAA-MM-DD. */
export type DataISO = string;

/** Um exercício (ou dupla de exercícios) na régua do treino. */
export interface Item {
  /** Minutos do treino em que o item começa e termina. */
  de: number;
  ate: number;
  nome: string;
  /** Uma dose por exercício do item, por exemplo ["3×12", "2×15"]. */
  dose: string[];
  /** Nome de cada dose, na mesma ordem, quando o item junta exercícios. */
  rotulos?: string[];
  /** Complemento curto da dose, como "por lado". */
  nota?: string;
  /** Regra de decisão em destaque na folha do item. */
  regra?: string;
  como?: string;
  porque?: string;
  /** Mostra a escada de progressão na folha do item. */
  escada?: boolean;
}

export interface Bloco {
  nome: string;
  /** O bloco que não pode faltar: aparece marcado como “essencial”. */
  nucleo?: boolean;
  slots: Item[];
}

export interface Treino {
  letra: string;
  titulo: string;
  contexto?: string;
  blocos: Bloco[];
}

export interface Futevolei {
  hora: string;
  titulo: string;
  resumo: string;
  notas: string[];
}

/** Sessão curta em casa, fora da academia. */
export interface EmCasa {
  nome: string;
  dias: DiaDaSemana[];
  /** Dias em que a sessão aparece como extra. */
  opcional?: DiaDaSemana[];
  quando: string;
  regra?: string;
  como?: string;
  porque?: string;
}

export interface Degrau {
  nome: string;
  /** Vale deste degrau em diante, até outro degrau trazer uma nova. */
  dose?: string;
  /** Só previsão: sobe quem passou limpo. */
  previsto: DataISO;
}

export interface Faixa {
  cor: 'verde' | 'amarelo' | 'vermelho';
  faixa: string;
  nome: string;
  texto: string;
}

export interface Semaforo {
  titulo: string;
  faixas: Faixa[];
}

export interface Marco {
  data: DataISO;
  texto: string;
}

interface BaseDoObjetivo {
  id: string;
  nome: string;
  resumo: string;
  criterio?: string;
  /** Mostra a escada de progressão na folha da fase. */
  escada?: boolean;
}

/** Fase com começo e fim marcados. */
export interface ObjetivoComDatas extends BaseDoObjetivo {
  inicio: DataISO;
  fim: DataISO;
  aberta?: false;
  marcos?: Marco[];
}

/** Fase ainda sem datas: aparece como “a definir”. */
export interface ObjetivoAberto extends BaseDoObjetivo {
  aberta: true;
}

export type Objetivo = ObjetivoComDatas | ObjetivoAberto;

export interface Plano {
  /** Também é o código que liga este plano a um usuário. Só letras minúsculas, números e hífen. */
  id: string;
  nome: string;
  /** Qual sessão cai em cada dia: a letra de um treino ou "FUT". Dia sem entrada é descanso. */
  semana: Partial<Record<DiaDaSemana, string>>;
  treinos: Record<string, Treino>;
  futevolei: Futevolei;
  emCasa?: EmCasa;
  escada: Degrau[];
  semaforo: Semaforo;
  objetivos: Objetivo[];
}

/** De onde vem o plano de um usuário. Hoje só existem os planos que vêm com o app. */
export interface RefPlano {
  origem: 'embutido';
  /** O id de um dos planos de planos.ts. */
  id: string;
}

/** Quem é a pessoa. O email é a chave: entrar com o Google ou digitando o
    mesmo email leva à mesma conta. Quando os dados forem para um servidor,
    é por ele que aparelhos diferentes vão achar a mesma conta. */
export interface Conta {
  /** Em minúsculas. */
  email: string;
  /** Presente depois que a pessoa entrou com o Google ao menos uma vez. */
  google?: { sub: string };
}

/** O documento de um usuário. Mudou o formato? Suba VERSAO_DO_DOCUMENTO e
    ensine migrar(), em modelo.ts, a converter o formato antigo. */
export interface Usuario {
  versao: 2;
  /** Aleatório, criado no aparelho. Não muda nem quando o nome muda. */
  id: string;
  conta: Conta;
  perfil: {
    /** Como a pessoa quer ser chamada. Pode repetir entre contas. */
    nome: string;
    /** Data e hora ISO, em UTC. */
    criadoEm: string;
  };
  /** null: ainda sem plano. */
  plano: RefPlano | null;
  /** Muda a cada gravação: é o que vai decidir conflitos na sincronização. */
  atualizadoEm: string;
}

/** Uma coisa que a pessoa contou sobre si, respondendo a uma pergunta de
    perguntas.ts. Uma resposta nova não apaga a antiga: entra depois dela. */
export interface Fato {
  /** O id da pergunta. */
  chave: string;
  valor: string | number;
  /** O dia da resposta, no relógio do aparelho. */
  em: DataISO;
  origem: 'resposta';
  /** Data e hora ISO, em UTC. */
  registradoEm: string;
}

/** O que o app sabe sobre a saúde e a rotina de um usuário. Fica separada do
    documento do usuário de propósito: quando a conta for para um servidor,
    a ficha continua só no aparelho. */
export interface Ficha {
  versao: 1;
  /** O id do usuário. */
  id: string;
  /** Do mais antigo ao mais novo. */
  fatos: Fato[];
  /** Perguntas deixadas para depois: id da pergunta e até quando (ISO, UTC). */
  adiadas: Record<string, string>;
  /** Até esta hora (ISO, UTC) o app não convida a responder. */
  silencioAte: string | null;
  atualizadoEm: string;
}
