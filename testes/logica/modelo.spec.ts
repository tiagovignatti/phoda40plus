import { expect, test } from '@playwright/test';
import { lerCredencial } from '../../src/google';
import {
  ErroDeFormato, deBackup, inicial, limparEmail, limparNome, migrar, mudado, nomeDoArquivoDeBackup, novoId, novoUsuario,
  paraBackup, problemaNoEmail, problemaNoNome,
} from '../../src/modelo';
import { planoDe, planoPorCodigo } from '../../src/planos';
import type { Conta } from '../../src/tipos';

const AGORA = new Date('2026-12-09T12:00:00Z');
const ANA: Conta = { email: 'ana@exemplo.com' };
const TIAGO: Conta = { email: 'tiago@exemplo.com' };
const PLANO = { origem: 'embutido', id: 'tiago' } as const;

test.describe('nomes e emails', () => {
  test('limparNome tira espaços sobrando e caracteres de controle', () => {
    expect(limparNome('  Ana \t Maria\n')).toBe('Ana Maria');
    expect(limparNome('José')).toBe('José');
  });

  test('problemaNoNome acusa vazio e comprido; nomes podem repetir', () => {
    expect(problemaNoNome('')).toBe('Escreva um nome.');
    expect(problemaNoNome('a'.repeat(41))).toBe('Use até 40 caracteres.');
    expect(problemaNoNome('Ana')).toBeNull();
    expect(problemaNoNome('a'.repeat(40))).toBeNull();
  });

  test('limparEmail ignora espaços e maiúsculas', () => {
    expect(limparEmail('  Tiago@Gmail.COM ')).toBe('tiago@gmail.com');
  });

  test('problemaNoEmail confere só a forma', () => {
    expect(problemaNoEmail('')).toBe('Escreva seu email.');
    for (const ruim of ['tiago', 'tiago@', '@gmail.com', 'tiago@gmail', 'ti ago@gmail.com', 'tiago@gmail.', 'a@b.c'.padStart(260, 'x')]) {
      expect(problemaNoEmail(ruim), ruim).toBe('Esse email não parece completo. Confira e tente de novo.');
    }
    expect(problemaNoEmail('tiago@gmail.com')).toBeNull();
    expect(problemaNoEmail('t.v+treino@igalia.com.br')).toBeNull();
  });

  test('inicial é a primeira letra, maiúscula', () => {
    expect(inicial('tiago')).toBe('T');
    expect(inicial(' érica')).toBe('É');
    expect(inicial('')).toBe('?');
  });
});

test.describe('documento do usuário', () => {
  test('novoUsuario cria um documento que migrar aceita sem mudar', () => {
    const usuario = novoUsuario(ANA, 'Ana', null, AGORA);
    expect(usuario).toMatchObject({ versao: 2, conta: ANA, perfil: { nome: 'Ana', criadoEm: '2026-12-09T12:00:00.000Z' }, plano: null });
    expect(usuario.id).toMatch(/^[0-9a-f]{32}$/);
    expect(migrar(JSON.parse(JSON.stringify(usuario)))).toEqual(usuario);
    const comGoogle = novoUsuario({ email: 'ana@gmail.com', google: { sub: '1234567890' } }, 'Ana', null, AGORA);
    expect(migrar(JSON.parse(JSON.stringify(comGoogle)))).toEqual(comGoogle);
  });

  test('novoId não repete', () => {
    expect(new Set(Array.from({ length: 200 }, novoId)).size).toBe(200);
  });

  test('mudado troca o que pediu e marca a hora', () => {
    const usuario = novoUsuario(ANA, 'Ana', null, AGORA);
    const depois = new Date('2026-12-10T08:00:00Z');
    const novo = mudado(usuario, { nome: 'Aninha', plano: PLANO }, depois);
    expect(novo).toEqual({ ...usuario, perfil: { ...usuario.perfil, nome: 'Aninha' }, plano: PLANO, atualizadoEm: '2026-12-10T08:00:00.000Z' });
    expect(usuario.perfil.nome).toBe('Ana');
  });

  test('migrar guarda só os campos conhecidos e limpa nome e email', () => {
    const bruto = {
      ...novoUsuario(ANA, 'Ana', PLANO, AGORA),
      conta: { email: ' ANA@Exemplo.com', senha: 'x' },
      perfil: { nome: '  Ana  ', criadoEm: '2026-12-09T12:00:00Z', extra: 1 },
      intruso: true,
    };
    const usuario = migrar(bruto);
    expect(usuario.conta).toEqual({ email: 'ana@exemplo.com' });
    expect(usuario.perfil).toEqual({ nome: 'Ana', criadoEm: '2026-12-09T12:00:00.000Z' });
    expect(usuario.plano).toEqual(PLANO);
    expect(Object.keys(usuario).sort()).toEqual(['atualizadoEm', 'conta', 'id', 'perfil', 'plano', 'versao']);
  });

  test('migrar recusa o que não é um usuário', () => {
    const bom = novoUsuario(ANA, 'Ana', null, AGORA);
    for (const ruim of [null, 'texto', [], {}, { ...bom, versao: 0 }, { ...bom, id: 'x' }, { ...bom, perfil: { nome: '', criadoEm: bom.perfil.criadoEm } },
      { ...bom, perfil: { nome: 'Ana', criadoEm: 'ontem' } }, { ...bom, plano: { origem: 'outro', id: 'tiago' } }, { ...bom, plano: { origem: 'embutido', id: '../x' } },
      { ...bom, conta: undefined }, { ...bom, conta: { email: 'ana' } }, { ...bom, conta: { email: 'ana@exemplo.com', google: { sub: '' } } }]) {
      expect(() => migrar(ruim)).toThrow(ErroDeFormato);
    }
  });

  test('perfis de antes do login por email ficam de fora', () => {
    const antigo = { versao: 1, id: 'a'.repeat(32), perfil: { nome: 'Tiago', criadoEm: AGORA.toISOString() }, plano: PLANO, atualizadoEm: AGORA.toISOString() };
    expect(() => migrar(antigo)).toThrow('Esse perfil é de antes do login por email.');
  });

  test('migrar avisa quando os dados são de uma versão mais nova do app', () => {
    expect(() => migrar({ ...novoUsuario(ANA, 'Ana', null, AGORA), versao: 3 })).toThrow(/versão mais nova/);
  });
});

test.describe('backup', () => {
  test('o que paraBackup escreve, deBackup lê de volta', () => {
    const usuario = novoUsuario(TIAGO, 'Tiago', PLANO, AGORA);
    const texto = paraBackup(usuario, AGORA);
    expect(JSON.parse(texto)).toMatchObject({ app: 'prumo', tipo: 'usuario', formato: 2, exportadoEm: '2026-12-09T12:00:00.000Z' });
    expect(deBackup(texto)).toEqual({ tipo: 'conta', usuario });
  });

  test('deBackup recusa arquivo de outra coisa, com uma mensagem para a tela', () => {
    for (const texto of ['', 'não é json', '[]', '{"app":"outro"}', JSON.stringify({ app: 'prumo', tipo: 'usuario', formato: 2, usuario: {} }), 'x'.repeat(1_000_001)]) {
      expect(() => deBackup(texto)).toThrow(ErroDeFormato);
    }
    expect(() => deBackup('{"app":"outro"}')).toThrow('Esse arquivo não é um backup do Prumo.');
    expect(() => deBackup(JSON.stringify({ app: 'prumo', tipo: 'usuario', formato: 3 }))).toThrow(/versão mais nova/);
  });

  test('de um backup de antes do login por email só vem o plano', () => {
    for (const app of ['prumo', 'phoda40plus']) {
      const usuario = { versao: 1, id: 'a'.repeat(32), perfil: { nome: 'Tiago', criadoEm: AGORA.toISOString() }, plano: PLANO, atualizadoEm: AGORA.toISOString() };
      expect(deBackup(JSON.stringify({ app, tipo: 'usuario', formato: 1, exportadoEm: AGORA.toISOString(), usuario }))).toEqual({ tipo: 'antigo', plano: PLANO });
      expect(deBackup(JSON.stringify({ app, tipo: 'usuario', formato: 1, usuario: { ...usuario, plano: null } }))).toEqual({ tipo: 'antigo', plano: null });
    }
  });

  test('o nome do arquivo leva o nome e a data, sem acentos', () => {
    const usuario = novoUsuario(ANA, 'José Antônio', null, AGORA);
    expect(nomeDoArquivoDeBackup(usuario, new Date(2026, 11, 9))).toBe('prumo-jose-antonio-2026-12-09.json');
    expect(nomeDoArquivoDeBackup(novoUsuario(ANA, '★', null, AGORA), new Date(2027, 0, 5))).toBe('prumo-usuario-2027-01-05.json');
  });
});

test.describe('credencial do Google', () => {
  const CLIENTE = 'teste-123.apps.googleusercontent.com';
  const token = (dados: Record<string, unknown>): string =>
    [{ alg: 'RS256' }, dados].map((d) => Buffer.from(JSON.stringify(d)).toString('base64url')).join('.') + '.assinatura';
  const BOM = {
    iss: 'https://accounts.google.com', aud: CLIENTE, sub: '1098765432', email: 'Tiago@Gmail.com', email_verified: true,
    given_name: 'Tiago', name: 'Tiago Vignatti', exp: AGORA.getTime() / 1000 + 3600,
  };

  test('lê email, id e primeiro nome', () => {
    expect(lerCredencial(token(BOM), CLIENTE, AGORA)).toEqual({ sub: '1098765432', email: 'tiago@gmail.com', nome: 'Tiago' });
    expect(lerCredencial(token({ ...BOM, given_name: undefined }), CLIENTE, AGORA).nome).toBe('Tiago Vignatti');
    expect(lerCredencial(token({ ...BOM, given_name: undefined, name: undefined }), CLIENTE, AGORA).nome).toBe('tiago');
    expect(lerCredencial(token({ ...BOM, given_name: 'Érica 🌊' }), CLIENTE, AGORA).nome).toBe('Érica 🌊');
  });

  test('recusa token de outro app, vencido, de outro emissor ou sem email verificado', () => {
    for (const ruim of [{ aud: 'outro.apps.googleusercontent.com' }, { exp: AGORA.getTime() / 1000 - 1 }, { iss: 'https://evil.example' },
      { email_verified: false }, { email: 'sem-arroba' }, { sub: '' }]) {
      expect(() => lerCredencial(token({ ...BOM, ...ruim }), CLIENTE, AGORA), JSON.stringify(ruim)).toThrow('O Google não confirmou quem é você. Tente de novo.');
    }
    for (const lixo of ['', 'a.b', 'a.@@@.c', 'x.' + Buffer.from('[1]').toString('base64url') + '.y']) {
      expect(() => lerCredencial(lixo, CLIENTE, AGORA)).toThrow(ErroDeFormato);
    }
  });
});

test.describe('planos embutidos', () => {
  test('o código acha o plano sem ligar para maiúsculas e espaços', () => {
    expect(planoPorCodigo(' TIAGO ')?.id).toBe('tiago');
    expect(planoPorCodigo('outro')).toBeNull();
    expect(planoPorCodigo('')).toBeNull();
  });

  test('planoDe resolve a referência guardada no usuário', () => {
    expect(planoDe(novoUsuario(ANA, 'Ana', null, AGORA))).toBeNull();
    expect(planoDe(novoUsuario(TIAGO, 'Tiago', PLANO, AGORA))?.id).toBe('tiago');
    expect(planoDe(novoUsuario(ANA, 'Bia', { origem: 'embutido', id: 'saiu-do-app' }, AGORA))).toBeNull();
  });
});
