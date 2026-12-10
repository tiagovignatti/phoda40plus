import { expect, test } from '@playwright/test';
import { saudacao } from '../../src/util';

test('a saudação acompanha a hora do aparelho', () => {
  const as = (hora: number): string => saudacao(new Date(2026, 11, 9, hora, 30));
  expect([5, 8, 11].map(as)).toEqual(['Bom dia', 'Bom dia', 'Bom dia']);
  expect([12, 15, 17].map(as)).toEqual(['Boa tarde', 'Boa tarde', 'Boa tarde']);
  expect([18, 23, 0, 4].map(as)).toEqual(['Boa noite', 'Boa noite', 'Boa noite', 'Boa noite']);
});
