/* Formato dos dados do app. O plano de treinos fica em plano.ts. */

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
  /** O bloco que não pode faltar: ganha a lombada clara. */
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
