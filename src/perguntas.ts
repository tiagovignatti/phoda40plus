/* As perguntas que montam a ficha de cada pessoa, da mais importante para a
   menos. A ordem desta lista é a ordem em que o app pergunta. Nada aqui toca
   na tela nem no armazenamento. */
import { TAMANHO_MAXIMO_DA_RESPOSTA, fatoAtual } from './ficha';
import type { Fato, Ficha } from './tipos';
import { dia, dif } from './util';

export interface Opcao {
  valor: string;
  rotulo: string;
}

interface Base {
  /** Também é a chave do fato que a resposta vira. */
  id: string;
  /** Nome curto, para a lista de respostas. */
  rotulo: string;
  texto: string;
  /** Uma frase: para que o app quer saber. */
  porque: string;
  /** Por quantos dias a resposta vale. Sem isso, vale até a pessoa mudar. */
  validade?: number;
}

export interface PerguntaDeNumero extends Base {
  tipo: 'numero';
  unidade: string;
  min: number;
  max: number;
  /** Casas depois da vírgula. */
  casas: 0 | 1;
  /** Um ano: não passa do ano corrente e aparece sem separador. */
  ano?: boolean;
  /** Guardado em centímetros, mostrado em metros; aceita “1,78”. */
  metros?: boolean;
}

export interface PerguntaDeEscolha extends Base {
  tipo: 'escolha';
  opcoes: Opcao[];
}

export interface PerguntaDeTexto extends Base {
  tipo: 'texto';
  exemplo?: string;
  /** O rótulo do atalho para quem não tem nada a dizer: “Nenhuma”. */
  nenhum?: string;
}

export type Pergunta = PerguntaDeNumero | PerguntaDeEscolha | PerguntaDeTexto;

const SEMANA = 7;

export const PERGUNTAS: readonly Pergunta[] = [
  {
    id: 'objetivo', rotulo: 'Objetivo', tipo: 'texto',
    texto: 'Qual é o seu principal objetivo com os treinos?',
    porque: 'É por ele que o resto do perfil é lido.',
    exemplo: 'Voltar a jogar tênis sem dor no joelho',
  },
  {
    id: 'nascimento', rotulo: 'Ano de nascimento', tipo: 'numero', unidade: '', min: 1900, max: 2100, casas: 0, ano: true,
    texto: 'Em que ano você nasceu?',
    porque: 'A idade muda o que é esperado de exames, sono e recuperação.',
  },
  {
    id: 'sexo', rotulo: 'Sexo', tipo: 'escolha',
    texto: 'Qual é o seu sexo biológico?',
    porque: 'As faixas de referência de vários exames mudam com o sexo.',
    opcoes: [{ valor: 'f', rotulo: 'Feminino' }, { valor: 'm', rotulo: 'Masculino' }, { valor: 'nd', rotulo: 'Prefiro não dizer' }],
  },
  {
    id: 'altura', rotulo: 'Altura', tipo: 'numero', unidade: 'cm', min: 100, max: 230, casas: 0, metros: true,
    texto: 'Qual é a sua altura?',
    porque: 'Junto com o peso, dá uma medida simples do corpo.',
  },
  {
    id: 'peso', rotulo: 'Peso', tipo: 'numero', unidade: 'kg', min: 30, max: 300, casas: 1, validade: 30,
    texto: 'Quanto você pesa hoje?',
    porque: 'O app pergunta de novo a cada mês para acompanhar a mudança.',
  },
  {
    id: 'checkup', rotulo: 'Último checkup', tipo: 'escolha', validade: 180,
    texto: 'Quando foi o seu último checkup?',
    porque: 'Exames recentes dizem mais sobre você do que qualquer pergunta.',
    opcoes: [
      { valor: 'ate-1', rotulo: 'Há menos de 1 ano' }, { valor: '1-a-2', rotulo: 'Entre 1 e 2 anos atrás' },
      { valor: 'mais-de-2', rotulo: 'Há mais de 2 anos' }, { valor: 'nunca', rotulo: 'Nunca fiz' },
    ],
  },
  {
    id: 'condicoes', rotulo: 'Condições de saúde', tipo: 'texto', nenhum: 'Nenhuma',
    texto: 'Você tem alguma condição de saúde diagnosticada?',
    porque: 'Para o resumo não deixar de fora o que um médico já apontou.',
    exemplo: 'Pressão alta',
  },
  {
    id: 'remedios', rotulo: 'Remédios', tipo: 'texto', nenhum: 'Nenhum', validade: 180,
    texto: 'Você toma algum remédio de uso contínuo?',
    porque: 'Alguns remédios mudam a resposta do corpo ao treino.',
    exemplo: 'Losartana',
  },
  {
    id: 'dor', rotulo: 'Dor ou lesão', tipo: 'texto', nenhum: 'Nenhuma', validade: 14,
    texto: 'Alguma dor ou lesão atrapalha o seu treino hoje?',
    porque: 'O app pergunta de novo a cada duas semanas.',
    exemplo: 'Joelho direito ao agachar',
  },
  {
    id: 'sono', rotulo: 'Sono', tipo: 'numero', unidade: 'h', min: 0, max: 14, casas: 1, validade: 30,
    texto: 'Quantas horas você dorme por noite, em média?',
    porque: 'É no sono que o corpo se recupera do treino.',
  },
  {
    id: 'estresse', rotulo: 'Estresse na semana', tipo: 'escolha', validade: SEMANA,
    texto: 'Como está o seu estresse nesta semana?',
    porque: 'O app pergunta toda semana.',
    opcoes: [{ valor: 'baixo', rotulo: 'Baixo' }, { valor: 'medio', rotulo: 'Médio' }, { valor: 'alto', rotulo: 'Alto' }],
  },
  {
    id: 'disposicao', rotulo: 'Disposição na semana', tipo: 'escolha', validade: SEMANA,
    texto: 'Como está a sua disposição nesta semana?',
    porque: 'O app pergunta toda semana.',
    opcoes: [{ valor: 'boa', rotulo: 'Boa' }, { valor: 'media', rotulo: 'Média' }, { valor: 'baixa', rotulo: 'Baixa' }],
  },
  {
    id: 'alimentacao', rotulo: 'Alimentação na semana', tipo: 'escolha', validade: SEMANA,
    texto: 'Como foi a sua alimentação nesta semana?',
    porque: 'O app pergunta toda semana.',
    opcoes: [{ valor: 'boa', rotulo: 'Boa' }, { valor: 'regular', rotulo: 'Regular' }, { valor: 'ruim', rotulo: 'Ruim' }],
  },
  {
    id: 'alcool', rotulo: 'Álcool', tipo: 'escolha', validade: 90,
    texto: 'Com que frequência você bebe álcool?',
    porque: 'O álcool pesa no sono e na recuperação.',
    opcoes: [
      { valor: 'nao', rotulo: 'Não bebo' }, { valor: 'as-vezes', rotulo: 'Às vezes' },
      { valor: 'toda-semana', rotulo: 'Toda semana' }, { valor: 'quase-todo-dia', rotulo: 'Quase todo dia' },
    ],
  },
  {
    id: 'fumo', rotulo: 'Cigarro', tipo: 'escolha', validade: 180,
    texto: 'Você fuma?',
    porque: 'Fumar muda o fôlego e o risco do coração.',
    opcoes: [{ valor: 'nao', rotulo: 'Não' }, { valor: 'sim', rotulo: 'Sim' }, { valor: 'parei', rotulo: 'Parei' }],
  },
];

export function perguntaPorId(id: string): Pergunta | null {
  return PERGUNTAS.find((p) => p.id === id) ?? null;
}

/** A resposta ainda vale? */
export function vale(pergunta: Pergunta, fato: Fato, agora: Date): boolean {
  return pergunta.validade === undefined || dif(agora, dia(fato.em)) < pergunta.validade;
}

/** A resposta que vale hoje para essa pergunta, se houver. */
export function respostaDe(ficha: Ficha, pergunta: Pergunta, agora: Date): Fato | null {
  const fato = fatoAtual(ficha, pergunta.id);
  return fato && vale(pergunta, fato, agora) ? fato : null;
}

/** O que falta responder, na ordem de importância, sem o que foi deixado para depois. */
export function pendentes(ficha: Ficha, agora: Date): Pergunta[] {
  const hora = agora.toISOString();
  return PERGUNTAS.filter((p) => !respostaDe(ficha, p, agora) && !((ficha.adiadas[p.id] ?? '') > hora));
}

export function proxima(ficha: Ficha, agora: Date): Pergunta | null {
  return pendentes(ficha, agora)[0] ?? null;
}

export function progresso(ficha: Ficha, agora: Date): { feitas: number; total: number } {
  return { feitas: PERGUNTAS.filter((p) => respostaDe(ficha, p, agora)).length, total: PERGUNTAS.length };
}

/** “1,78 m”, “82,5 kg”, “1983”, “Médio”: a resposta em palavras para a tela. */
export function mostrar(pergunta: Pergunta, valor: string | number): string {
  if (pergunta.tipo === 'escolha') return pergunta.opcoes.find((o) => o.valor === valor)?.rotulo ?? String(valor);
  if (pergunta.tipo === 'texto' || typeof valor !== 'number') return String(valor);
  if (pergunta.ano) return String(valor);
  if (pergunta.metros) return (valor / 100).toFixed(2).replace('.', ',') + ' m';
  const numero = (Number.isInteger(valor) ? String(valor) : valor.toFixed(pergunta.casas)).replace('.', ',');
  return pergunta.unidade ? numero + ' ' + pergunta.unidade : numero;
}

export type Lido = { valor: string | number } | { problema: string };

/** Lê o que a pessoa escreveu ou escolheu. O problema vem em palavras para a tela. */
export function lerResposta(pergunta: Pergunta, bruto: string, agora: Date): Lido {
  const texto = bruto.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (pergunta.tipo === 'escolha') {
    return pergunta.opcoes.some((o) => o.valor === texto) ? { valor: texto } : { problema: 'Escolha uma das opções.' };
  }
  if (pergunta.tipo === 'texto') {
    if (!texto) return { problema: 'Escreva uma resposta.' };
    if (Array.from(texto).length > TAMANHO_MAXIMO_DA_RESPOSTA) return { problema: 'Use até ' + TAMANHO_MAXIMO_DA_RESPOSTA + ' caracteres.' };
    return { valor: texto };
  }
  const max = pergunta.ano ? Math.min(pergunta.max, agora.getFullYear()) : pergunta.max;
  const foraDaFaixa = { problema: 'Escreva um número entre ' + pergunta.min + ' e ' + max + '.' };
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(texto)) return texto ? foraDaFaixa : { problema: 'Escreva um número.' };
  let numero = Number(texto.replace(',', '.'));
  if (pergunta.metros && numero > 0 && numero < 3) numero *= 100;
  const escala = 10 ** pergunta.casas;
  numero = Math.round(numero * escala) / escala;
  return numero >= pergunta.min && numero <= max ? { valor: numero } : foraDaFaixa;
}
