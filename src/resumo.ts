/* O resumo da ficha: poucas frases, só com o que a pessoa contou. Descreve,
   não avalia nem aconselha. Nada aqui toca na tela nem no armazenamento. */
import { fatoAtual } from './ficha';
import { mostrar, perguntaPorId, respostaDe } from './perguntas';
import type { Ficha } from './tipos';

function maiuscula(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** “a”, “a e b”, “a, b e c” */
function lista(partes: string[]): string {
  if (partes.length <= 1) return partes[0] ?? '';
  return partes.slice(0, -1).join(', ') + ' e ' + (partes[partes.length - 1] ?? '');
}

/** O texto que a pessoa escreveu, sem ponto no fim. */
function limpo(texto: string): string {
  return texto.replace(/[.\s]+$/, '');
}

/** As frases do resumo, na ordem da tela. Sem respostas, a lista vem vazia. */
export function resumir(ficha: Ficha, agora: Date): string[] {
  /** A resposta que vale hoje, como está guardada. */
  const valor = (id: string): string | number | null => {
    const pergunta = perguntaPorId(id);
    const fato = pergunta ? respostaDe(ficha, pergunta, agora) : null;
    return fato ? fato.valor : null;
  };
  /** A última resposta, mesmo vencida: altura e peso não deixam de valer. */
  const ultimo = (id: string): string | number | null => fatoAtual(ficha, id)?.valor ?? null;
  const emPalavras = (id: string, v: string | number): string => {
    const pergunta = perguntaPorId(id);
    return pergunta ? mostrar(pergunta, v) : String(v);
  };
  const frases: string[] = [];

  const objetivo = valor('objetivo');
  if (typeof objetivo === 'string') frases.push('Objetivo: ' + limpo(objetivo) + '.');

  const corpo: string[] = [];
  const nascimento = valor('nascimento');
  const altura = ultimo('altura');
  const peso = ultimo('peso');
  if (nascimento !== null) corpo.push('nasceu em ' + nascimento);
  if (altura !== null) corpo.push('mede ' + emPalavras('altura', altura));
  if (peso !== null) corpo.push('pesa ' + emPalavras('peso', peso));
  if (corpo.length) {
    const imc = typeof altura === 'number' && typeof peso === 'number' ? peso / (altura / 100) ** 2 : null;
    frases.push(maiuscula(lista(corpo)) + (imc ? ' (IMC ' + imc.toFixed(1).replace('.', ',') + ')' : '') + '.');
  }

  const saude: string[] = [];
  const checkup = valor('checkup');
  if (checkup === 'nunca') saude.push('nunca fez checkup');
  else if (checkup !== null) saude.push('último checkup ' + emPalavras('checkup', checkup).toLowerCase());
  const condicoes = valor('condicoes');
  if (typeof condicoes === 'string') {
    saude.push(/^nenhuma?$/i.test(condicoes) ? 'sem condição diagnosticada' : 'condição diagnosticada: ' + limpo(condicoes));
  }
  const remedios = valor('remedios');
  if (typeof remedios === 'string') {
    saude.push(/^nenhum$/i.test(remedios) ? 'sem remédio de uso contínuo' : 'remédio de uso contínuo: ' + limpo(remedios));
  }
  const fumo = valor('fumo');
  if (fumo === 'sim') saude.push('fuma');
  else if (fumo === 'parei') saude.push('parou de fumar');
  const alcool = valor('alcool');
  if (alcool === 'nao') saude.push('não bebe álcool');
  else if (alcool !== null) saude.push('bebe álcool ' + emPalavras('alcool', alcool).toLowerCase());
  if (saude.length) frases.push(maiuscula(saude.join('; ')) + '.');

  const agoraMesmo: string[] = [];
  const sono = valor('sono');
  if (sono !== null) agoraMesmo.push('Dorme ' + emPalavras('sono', sono) + ' por noite.');
  const semana = (['estresse', 'disposicao', 'alimentacao'] as const).flatMap((id) => {
    const v = valor(id);
    const nome = { estresse: 'estresse', disposicao: 'disposição', alimentacao: 'alimentação' }[id];
    return v === null ? [] : [nome + ' ' + emPalavras(id, v).toLowerCase()];
  });
  if (semana.length) agoraMesmo.push('Nesta semana: ' + lista(semana) + '.');
  const dor = valor('dor');
  if (typeof dor === 'string') {
    agoraMesmo.push(/^nenhuma?$/i.test(dor) ? 'Sem dor que atrapalhe o treino.' : 'Dor que atrapalha o treino: ' + limpo(dor) + '.');
  }
  if (agoraMesmo.length) frases.push(agoraMesmo.join(' '));

  return frases;
}
