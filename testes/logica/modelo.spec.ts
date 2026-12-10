import { expect, test } from '@playwright/test';
import {
  ErroDeFormato, deBackup, inicial, limparNome, migrar, nomeDoArquivoDeBackup, nomeLivre, novoId, novoUsuario,
  paraBackup, problemaNoNome,
} from '../../src/modelo';
import { planoDe, planoPorCodigo } from '../../src/planos';

const AGORA = new Date('2026-12-09T12:00:00Z');

test.describe('nomes', () => {
  test('limparNome tira espaços sobrando e caracteres de controle', () => {
    expect(limparNome('  Ana \t Maria\n')).toBe('Ana Maria');
    expect(limparNome('José')).toBe('José');
  });

  test('problemaNoNome acusa vazio, comprido e repetido', () => {
    expect(problemaNoNome('', [])).toBe('Escreva um nome.');
    expect(problemaNoNome('a'.repeat(41), [])).toBe('Use até 40 caracteres.');
    expect(problemaNoNome('ana', ['Tiago', 'ANA'])).toBe('Já existe um usuário com esse nome neste aparelho.');
    expect(problemaNoNome('Ana', ['Tiago'])).toBeNull();
    expect(problemaNoNome('a'.repeat(40), [])).toBeNull();
  });

  test('nomeLivre numera o nome que já existe', () => {
    expect(nomeLivre('Ana', ['Tiago'])).toBe('Ana');
    expect(nomeLivre('Ana', ['ana'])).toBe('Ana 2');
    expect(nomeLivre('Ana', ['Ana', 'Ana 2'])).toBe('Ana 3');
    const longo = 'a'.repeat(40);
    expect(Array.from(nomeLivre(longo, [longo])).length).toBe(40);
  });

  test('inicial é a primeira letra, maiúscula', () => {
    expect(inicial('tiago')).toBe('T');
    expect(inicial(' érica')).toBe('É');
    expect(inicial('')).toBe('?');
  });
});

test.describe('documento do usuário', () => {
  test('novoUsuario cria um documento que migrar aceita sem mudar', () => {
    const usuario = novoUsuario('Ana', null, AGORA);
    expect(usuario).toMatchObject({ versao: 1, perfil: { nome: 'Ana', criadoEm: '2026-12-09T12:00:00.000Z' }, plano: null });
    expect(usuario.id).toMatch(/^[0-9a-f]{32}$/);
    expect(migrar(JSON.parse(JSON.stringify(usuario)))).toEqual(usuario);
  });

  test('novoId não repete', () => {
    expect(new Set(Array.from({ length: 200 }, novoId)).size).toBe(200);
  });

  test('migrar guarda só os campos conhecidos e limpa o nome', () => {
    const bruto = { ...novoUsuario('Ana', { origem: 'embutido', id: 'tiago' }, AGORA), perfil: { nome: '  Ana  ', criadoEm: '2026-12-09T12:00:00Z', extra: 1 }, intruso: true };
    const usuario = migrar(bruto);
    expect(usuario.perfil).toEqual({ nome: 'Ana', criadoEm: '2026-12-09T12:00:00.000Z' });
    expect(usuario.plano).toEqual({ origem: 'embutido', id: 'tiago' });
    expect(Object.keys(usuario).sort()).toEqual(['atualizadoEm', 'id', 'perfil', 'plano', 'versao']);
  });

  test('migrar recusa o que não é um usuário', () => {
    const bom = novoUsuario('Ana', null, AGORA);
    for (const ruim of [null, 'texto', [], {}, { ...bom, versao: 0 }, { ...bom, id: 'x' }, { ...bom, perfil: { nome: '', criadoEm: bom.perfil.criadoEm } },
      { ...bom, perfil: { nome: 'Ana', criadoEm: 'ontem' } }, { ...bom, plano: { origem: 'outro', id: 'tiago' } }, { ...bom, plano: { origem: 'embutido', id: '../x' } }]) {
      expect(() => migrar(ruim)).toThrow(ErroDeFormato);
    }
  });

  test('migrar avisa quando os dados são de uma versão mais nova do app', () => {
    expect(() => migrar({ ...novoUsuario('Ana', null, AGORA), versao: 2 })).toThrow(/versão mais nova/);
  });
});

test.describe('backup', () => {
  test('o que paraBackup escreve, deBackup lê de volta', () => {
    const usuario = novoUsuario('Tiago', { origem: 'embutido', id: 'tiago' }, AGORA);
    const texto = paraBackup(usuario, AGORA);
    expect(JSON.parse(texto)).toMatchObject({ app: 'prumo', tipo: 'usuario', formato: 1, exportadoEm: '2026-12-09T12:00:00.000Z' });
    expect(deBackup(texto)).toEqual(usuario);
  });

  test('deBackup recusa arquivo de outra coisa, com uma mensagem para a tela', () => {
    for (const texto of ['', 'não é json', '[]', '{"app":"outro"}', JSON.stringify({ app: 'phoda40plus', tipo: 'usuario', formato: 1, usuario: {} }), 'x'.repeat(1_000_001)]) {
      expect(() => deBackup(texto)).toThrow(ErroDeFormato);
    }
    expect(() => deBackup('{"app":"outro"}')).toThrow('Esse arquivo não é um backup do Prumo.');
    expect(() => deBackup(JSON.stringify({ app: 'phoda40plus', tipo: 'usuario', formato: 2 }))).toThrow(/versão mais nova/);
  });

  test('backup do tempo do Phoda 40+ continua valendo', () => {
    const usuario = novoUsuario('Tiago', { origem: 'embutido', id: 'tiago' }, AGORA);
    const antigo = JSON.stringify({ app: 'phoda40plus', tipo: 'usuario', formato: 1, exportadoEm: AGORA.toISOString(), usuario });
    expect(deBackup(antigo)).toEqual(usuario);
  });

  test('o nome do arquivo leva o usuário e a data, sem acentos', () => {
    const usuario = novoUsuario('José Antônio', null, AGORA);
    expect(nomeDoArquivoDeBackup(usuario, new Date(2026, 11, 9))).toBe('prumo-jose-antonio-2026-12-09.json');
    expect(nomeDoArquivoDeBackup(novoUsuario('★', null, AGORA), new Date(2027, 0, 5))).toBe('prumo-usuario-2027-01-05.json');
  });
});

test.describe('planos embutidos', () => {
  test('o código acha o plano sem ligar para maiúsculas e espaços', () => {
    expect(planoPorCodigo(' TIAGO ')?.id).toBe('tiago');
    expect(planoPorCodigo('outro')).toBeNull();
    expect(planoPorCodigo('')).toBeNull();
  });

  test('planoDe resolve a referência guardada no usuário', () => {
    expect(planoDe(novoUsuario('Ana', null, AGORA))).toBeNull();
    expect(planoDe(novoUsuario('Tiago', { origem: 'embutido', id: 'tiago' }, AGORA))?.id).toBe('tiago');
    expect(planoDe(novoUsuario('Bia', { origem: 'embutido', id: 'saiu-do-app' }, AGORA))).toBeNull();
  });
});
