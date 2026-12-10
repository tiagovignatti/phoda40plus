/* Confere o que os tipos não alcançam nos dados do plano: códigos da semana
   que existem, minutos em sequência, datas válidas. */
import { expect, test } from '@playwright/test';
import { PLANO } from '../../src/plano';

function data(iso: string): number {
  expect(iso, 'data no formato AAAA-MM-DD').toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const tempo = Date.parse(iso + 'T00:00:00Z');
  expect(Number.isNaN(tempo), 'data que existe: ' + iso).toBe(false);
  expect(new Date(tempo).toISOString().slice(0, 10), 'data que existe: ' + iso).toBe(iso);
  return tempo;
}

test('o id do plano serve de código', () => {
  expect(PLANO.id).toMatch(/^[a-z0-9-]{1,40}$/);
});

test('cada dia da semana aponta para um treino que existe', () => {
  for (const [dia, codigo] of Object.entries(PLANO.semana)) {
    expect(Number(dia)).toBeGreaterThanOrEqual(0);
    expect(Number(dia)).toBeLessThanOrEqual(6);
    if (codigo !== 'FUT') expect(Object.keys(PLANO.treinos), 'treino do dia ' + dia).toContain(codigo);
  }
  for (const [letra, treino] of Object.entries(PLANO.treinos)) expect(treino.letra).toBe(letra);
});

test('os itens de cada treino cobrem os minutos em sequência, sem buraco', () => {
  for (const treino of Object.values(PLANO.treinos)) {
    let minuto = 0;
    expect(treino.blocos.length).toBeGreaterThan(0);
    for (const bloco of treino.blocos) {
      expect(bloco.slots.length, 'itens no bloco ' + bloco.nome).toBeGreaterThan(0);
      for (const item of bloco.slots) {
        const onde = `treino ${treino.letra}, ${item.nome}`;
        expect(item.de, onde + ': começa onde o anterior termina').toBe(minuto);
        expect(item.ate, onde + ': termina depois de começar').toBeGreaterThan(item.de);
        expect(item.dose.length, onde + ': tem dose').toBeGreaterThan(0);
        if (item.dose.length > 1) expect(item.rotulos?.length, onde + ': um rótulo por dose').toBe(item.dose.length);
        minuto = item.ate;
      }
    }
  }
});

test('a sessão de casa cai em dias válidos', () => {
  const casa = PLANO.emCasa;
  if (!casa) return;
  for (const dia of casa.opcional ?? []) expect(casa.dias).toContain(dia);
});

test('a escada tem datas válidas e em ordem', () => {
  const datas = PLANO.escada.map((degrau) => data(degrau.previsto));
  expect(datas).toEqual([...datas].sort((a, b) => a - b));
});

test('as fases têm ids únicos e datas coerentes', () => {
  const ids = PLANO.objetivos.map((o) => o.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const fase of PLANO.objetivos) {
    if (fase.aberta) continue;
    const inicio = data(fase.inicio);
    const fim = data(fase.fim);
    expect(fim, fase.nome + ': termina depois de começar').toBeGreaterThanOrEqual(inicio);
    for (const marco of fase.marcos ?? []) {
      const quando = data(marco.data);
      expect(quando >= inicio && quando <= fim, fase.nome + ': marco dentro da fase').toBe(true);
    }
  }
});
