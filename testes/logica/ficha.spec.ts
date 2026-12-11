import { expect, test } from '@playwright/test';
import { adiada, comFato, diaLocal, fatoAtual, migrarFicha, novaFicha, semChave } from '../../src/ficha';
import { ErroDeFormato } from '../../src/modelo';
import { PERGUNTAS, lerResposta, mostrar, pendentes, perguntaPorId, progresso, proxima, respostaDe, type Pergunta } from '../../src/perguntas';
import { resumir } from '../../src/resumo';
import type { Ficha } from '../../src/tipos';

const AGORA = new Date(2026, 11, 9, 9, 0);
const ID = 'a'.repeat(32);
const depois = (dias: number): Date => new Date(2026, 11, 9 + dias, 9, 0);

function pergunta(id: string): Pergunta {
  const achada = perguntaPorId(id);
  if (!achada) throw new Error('Pergunta ausente: ' + id);
  return achada;
}

/** Uma ficha com essas respostas, todas dadas em AGORA. */
function fichaCom(respostas: Record<string, string | number>): Ficha {
  return Object.entries(respostas).reduce((f, [chave, valor]) => comFato(f, chave, valor, AGORA), novaFicha(ID, AGORA));
}

test.describe('ficha', () => {
  test('uma resposta nova entra depois da antiga, e a atual é a mais nova', () => {
    const ficha = comFato(comFato(novaFicha(ID, AGORA), 'peso', 82, AGORA), 'peso', 81.5, depois(31));
    expect(ficha.fatos.map((f) => f.valor)).toEqual([82, 81.5]);
    expect(fatoAtual(ficha, 'peso')).toMatchObject({ valor: 81.5, em: '2027-01-09', origem: 'resposta' });
    expect(fatoAtual(ficha, 'altura')).toBeNull();
    expect(ficha.atualizadoEm).toBe(depois(31).toISOString());
  });

  test('a história de uma pergunta não cresce para sempre', () => {
    let ficha = comFato(novaFicha(ID, AGORA), 'altura', 178, AGORA);
    for (let i = 0; i < 70; i++) ficha = comFato(ficha, 'peso', 80 + i / 10, depois(i));
    expect(ficha.fatos.filter((f) => f.chave === 'peso')).toHaveLength(60);
    expect(fatoAtual(ficha, 'peso')?.valor).toBe(86.9);
    expect(fatoAtual(ficha, 'altura')?.valor).toBe(178);
  });

  test('semChave tira todas as respostas de uma pergunta', () => {
    const ficha = semChave(fichaCom({ peso: 82, altura: 178 }), 'peso', AGORA);
    expect(ficha.fatos.map((f) => f.chave)).toEqual(['altura']);
  });

  test('diaLocal é o dia do aparelho', () => {
    expect(diaLocal(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });

  test('migrarFicha aceita o que novaFicha e comFato escrevem e deixa de fora o fato estragado', () => {
    const ficha = adiada(fichaCom({ objetivo: 'Correr 5 km', peso: 82.5 }), 'sono', depois(1), depois(0), AGORA);
    expect(migrarFicha(JSON.parse(JSON.stringify(ficha)))).toEqual(ficha);
    const suja = { ...ficha, intruso: 1, fatos: [...ficha.fatos, { chave: 'peso', valor: null }, { ...ficha.fatos[0], valor: 'x'.repeat(121) }, 'lixo'] };
    expect(migrarFicha(suja)).toEqual(ficha);
  });

  test('migrarFicha recusa o que não é uma ficha', () => {
    for (const ruim of [null, [], {}, { versao: 2, id: ID, fatos: [] }, { versao: 1, id: 'x', fatos: [] }, { versao: 1, id: ID }]) {
      expect(() => migrarFicha(ruim)).toThrow(ErroDeFormato);
    }
  });
});

test.describe('perguntas', () => {
  test('cada pergunta tem um id só seu e o que precisa para ir à tela', () => {
    expect(new Set(PERGUNTAS.map((p) => p.id)).size).toBe(PERGUNTAS.length);
    for (const p of PERGUNTAS) {
      expect(p.id).toMatch(/^[a-z0-9-]{1,40}$/);
      expect(p.texto.endsWith('?'), p.id).toBe(true);
      expect(p.porque.length, p.id).toBeGreaterThan(10);
      if (p.tipo === 'escolha') expect(p.opcoes.length, p.id).toBeGreaterThan(1);
    }
  });

  test('a fila segue a ordem de importância e pula o que já foi respondido', () => {
    expect(proxima(novaFicha(ID, AGORA), AGORA)?.id).toBe('objetivo');
    const ficha = fichaCom({ objetivo: 'Correr 5 km', nascimento: 1983 });
    expect(proxima(ficha, AGORA)?.id).toBe('sexo');
    expect(progresso(ficha, AGORA)).toEqual({ feitas: 2, total: PERGUNTAS.length });
    expect(pendentes(ficha, AGORA)).toHaveLength(PERGUNTAS.length - 2);
  });

  test('uma pergunta deixada para depois sai da fila até o prazo', () => {
    const ficha = adiada(novaFicha(ID, AGORA), 'objetivo', depois(1), AGORA, AGORA);
    expect(proxima(ficha, AGORA)?.id).toBe('nascimento');
    expect(proxima(ficha, depois(2))?.id).toBe('objetivo');
    expect(ficha.silencioAte).toBe(AGORA.toISOString());
    /* Quem responde não tem mais a pergunta adiada. */
    expect(comFato(ficha, 'objetivo', 'Correr 5 km', AGORA).adiadas).toEqual({});
  });

  test('a resposta com validade vence e a pergunta volta', () => {
    const ficha = fichaCom({ estresse: 'alto', altura: 178 });
    expect(respostaDe(ficha, pergunta('estresse'), depois(6))?.valor).toBe('alto');
    expect(respostaDe(ficha, pergunta('estresse'), depois(7))).toBeNull();
    expect(respostaDe(ficha, pergunta('altura'), depois(4000))?.valor).toBe(178);
    expect(pendentes(ficha, depois(7)).map((p) => p.id)).toContain('estresse');
  });

  test('lerResposta entende números com vírgula e altura em metros', () => {
    expect(lerResposta(pergunta('peso'), ' 82,5 ', AGORA)).toEqual({ valor: 82.5 });
    expect(lerResposta(pergunta('peso'), '82.46', AGORA)).toEqual({ valor: 82.5 });
    expect(lerResposta(pergunta('altura'), '1,78', AGORA)).toEqual({ valor: 178 });
    expect(lerResposta(pergunta('altura'), '178', AGORA)).toEqual({ valor: 178 });
    expect(lerResposta(pergunta('nascimento'), '1983', AGORA)).toEqual({ valor: 1983 });
    expect(lerResposta(pergunta('sono'), '6,5', AGORA)).toEqual({ valor: 6.5 });
  });

  test('lerResposta recusa o que está fora da faixa, com uma frase para a tela', () => {
    expect(lerResposta(pergunta('peso'), '', AGORA)).toEqual({ problema: 'Escreva um número.' });
    expect(lerResposta(pergunta('peso'), 'oitenta', AGORA)).toEqual({ problema: 'Escreva um número entre 30 e 300.' });
    expect(lerResposta(pergunta('peso'), '8', AGORA)).toEqual({ problema: 'Escreva um número entre 30 e 300.' });
    expect(lerResposta(pergunta('nascimento'), '2027', AGORA)).toEqual({ problema: 'Escreva um número entre 1900 e 2026.' });
    expect(lerResposta(pergunta('sexo'), 'x', AGORA)).toEqual({ problema: 'Escolha uma das opções.' });
    expect(lerResposta(pergunta('objetivo'), '   ', AGORA)).toEqual({ problema: 'Escreva uma resposta.' });
    expect(lerResposta(pergunta('objetivo'), 'x'.repeat(121), AGORA)).toEqual({ problema: 'Use até 120 caracteres.' });
    expect(lerResposta(pergunta('objetivo'), '  Correr \n 5 km ', AGORA)).toEqual({ valor: 'Correr 5 km' });
  });

  test('mostrar escreve a resposta como a pessoa lê', () => {
    expect(mostrar(pergunta('altura'), 178)).toBe('1,78 m');
    expect(mostrar(pergunta('peso'), 82.5)).toBe('82,5 kg');
    expect(mostrar(pergunta('peso'), 82)).toBe('82 kg');
    expect(mostrar(pergunta('nascimento'), 1983)).toBe('1983');
    expect(mostrar(pergunta('estresse'), 'medio')).toBe('Médio');
    expect(mostrar(pergunta('objetivo'), 'Correr 5 km')).toBe('Correr 5 km');
  });
});

test.describe('resumo', () => {
  test('sem respostas não há o que resumir', () => {
    expect(resumir(novaFicha(ID, AGORA), AGORA)).toEqual([]);
  });

  test('junta o que a pessoa contou em poucas frases', () => {
    const ficha = fichaCom({
      objetivo: 'Voltar a jogar tênis.', nascimento: 1983, sexo: 'm', altura: 178, peso: 82.5, checkup: 'ate-1', condicoes: 'Nenhuma',
      remedios: 'Losartana', dor: 'Joelho direito', sono: 6.5, estresse: 'alto', disposicao: 'media', alimentacao: 'boa', alcool: 'as-vezes', fumo: 'nao',
    });
    expect(resumir(ficha, AGORA)).toEqual([
      'Objetivo: Voltar a jogar tênis.',
      'Nasceu em 1983, mede 1,78 m e pesa 82,5 kg (IMC 26,0).',
      'Último checkup há menos de 1 ano; sem condição diagnosticada; remédio de uso contínuo: Losartana; bebe álcool às vezes.',
      'Dorme 6,5 h por noite. Nesta semana: estresse alto, disposição média e alimentação boa. Dor que atrapalha o treino: Joelho direito.',
    ]);
  });

  test('o que venceu sai do resumo, menos altura e peso', () => {
    const ficha = fichaCom({ altura: 178, peso: 82.5, estresse: 'alto', dor: 'Nenhuma', fumo: 'parei', checkup: 'nunca' });
    expect(resumir(ficha, depois(3))).toEqual([
      'Mede 1,78 m e pesa 82,5 kg (IMC 26,0).', 'Nunca fez checkup; parou de fumar.', 'Nesta semana: estresse alto. Sem dor que atrapalhe o treino.',
    ]);
    expect(resumir(ficha, depois(200))).toEqual(['Mede 1,78 m e pesa 82,5 kg (IMC 26,0).']);
  });
});
