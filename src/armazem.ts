/* Onde os usuários ficam guardados. As telas só conhecem a interface
   Armazem: hoje ela é atendida pelo IndexedDB do aparelho; quando os dados
   forem para um servidor, é este arquivo que muda. */
import { migrarFicha } from './ficha';
import { migrar } from './modelo';
import type { Ficha, Usuario } from './tipos';

export interface Armazem {
  /** false quando o navegador não deixou guardar: os dados somem ao fechar a página. */
  readonly duravel: boolean;
  /** Todos os usuários deste aparelho, do mais antigo ao mais novo. */
  listar(): Promise<Usuario[]>;
  /** A conta com esse email (já limpo), se ela estiver neste aparelho. */
  porEmail(email: string): Promise<Usuario | null>;
  abrir(id: string): Promise<Usuario | null>;
  /** Cria ou substitui o usuário com esse id. */
  salvar(usuario: Usuario): Promise<void>;
  /** Tira o usuário e a ficha dele. */
  remover(id: string): Promise<void>;
  /** A ficha desse usuário, se ele já respondeu alguma coisa. */
  ficha(id: string): Promise<Ficha | null>;
  salvarFicha(ficha: Ficha): Promise<void>;
  /** O id de quem está com a sessão aberta neste aparelho. */
  sessao(): Promise<string | null>;
  definirSessao(id: string | null): Promise<void>;
}

function porIdade(a: Usuario, b: Usuario): number {
  return a.perfil.criadoEm.localeCompare(b.perfil.criadoEm) || a.id.localeCompare(b.id);
}

/** Um registro estragado não derruba o app: fica de fora. */
function lerUsuario(bruto: unknown): Usuario | null {
  try { return migrar(bruto); } catch { return null; }
}

function lerFicha(bruto: unknown): Ficha | null {
  try { return migrarFicha(bruto); } catch { return null; }
}

/* ───────── IndexedDB ───────── */

/* O nome vem de quando o app se chamava Phoda 40+. Fica assim: trocar o nome
   do banco deixaria para trás os usuários já guardados. */
const BANCO = 'phoda40plus';
/* 2: login por email. Os perfis da versão 1, sem conta, saem na atualização.
   3: as fichas, uma por usuário. */
const VERSAO_DO_BANCO = 3;
const USUARIOS = 'usuarios';
const FICHAS = 'fichas';
const AJUSTES = 'ajustes';
const SESSAO = 'sessao';
const ESPERA_MAXIMA_MS = 4000;

function pedido<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((ok, falha) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error ?? new Error('Falha ao ler os dados.'));
  });
}

/** Só resolve quando a gravação está de fato no disco. */
function concluida(t: IDBTransaction): Promise<void> {
  return new Promise((ok, falha) => {
    t.oncomplete = () => ok();
    t.onabort = () => falha(t.error ?? new Error('A gravação foi interrompida.'));
    t.onerror = () => falha(t.error ?? new Error('Falha ao gravar os dados.'));
  });
}

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const relogio = window.setTimeout(() => falha(new Error('O armazenamento não respondeu.')), ESPERA_MAXIMA_MS);
    const desistir = (motivo: unknown): void => { window.clearTimeout(relogio); falha(motivo); };
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open(BANCO, VERSAO_DO_BANCO); } catch (motivo) { desistir(motivo); return; }
    req.onupgradeneeded = (e) => {
      const banco = req.result;
      if (!banco.objectStoreNames.contains(USUARIOS)) banco.createObjectStore(USUARIOS, { keyPath: 'id' });
      if (!banco.objectStoreNames.contains(AJUSTES)) banco.createObjectStore(AJUSTES);
      if (!banco.objectStoreNames.contains(FICHAS)) banco.createObjectStore(FICHAS, { keyPath: 'id' });
      if (e.oldVersion >= 1 && e.oldVersion < 2 && req.transaction) {
        req.transaction.objectStore(USUARIOS).clear();
        req.transaction.objectStore(AJUSTES).delete(SESSAO);
      }
    };
    req.onblocked = () => desistir(new Error('O armazenamento está em uso por outra aba.'));
    req.onerror = () => desistir(req.error);
    req.onsuccess = () => {
      window.clearTimeout(relogio);
      const banco = req.result;
      /* Outra aba com uma versão mais nova do app precisa do banco livre. */
      banco.onversionchange = () => banco.close();
      ok(banco);
    };
  });
}

async function procurar(armazem: Pick<Armazem, 'listar'>, email: string): Promise<Usuario | null> {
  return (await armazem.listar()).find((u) => u.conta.email === email) ?? null;
}

function armazemDoBanco(banco: IDBDatabase): Armazem {
  return {
    duravel: true,

    porEmail(email) { return procurar(this, email); },

    async listar() {
      const brutos = await pedido<unknown[]>(banco.transaction(USUARIOS).objectStore(USUARIOS).getAll());
      return brutos.map(lerUsuario).filter((u): u is Usuario => u !== null).sort(porIdade);
    },

    async abrir(id) {
      return lerUsuario(await pedido<unknown>(banco.transaction(USUARIOS).objectStore(USUARIOS).get(id)));
    },

    async salvar(usuario) {
      const t = banco.transaction(USUARIOS, 'readwrite');
      t.objectStore(USUARIOS).put(usuario);
      await concluida(t);
    },

    async remover(id) {
      const t = banco.transaction([USUARIOS, AJUSTES, FICHAS], 'readwrite');
      t.objectStore(USUARIOS).delete(id);
      t.objectStore(FICHAS).delete(id);
      const ajustes = t.objectStore(AJUSTES);
      const sessao = ajustes.get(SESSAO);
      sessao.onsuccess = () => { if (sessao.result === id) ajustes.delete(SESSAO); };
      await concluida(t);
    },

    async ficha(id) {
      return lerFicha(await pedido<unknown>(banco.transaction(FICHAS).objectStore(FICHAS).get(id)));
    },

    async salvarFicha(ficha) {
      const t = banco.transaction(FICHAS, 'readwrite');
      t.objectStore(FICHAS).put(ficha);
      await concluida(t);
    },

    async sessao() {
      const id = await pedido<unknown>(banco.transaction(AJUSTES).objectStore(AJUSTES).get(SESSAO));
      return typeof id === 'string' ? id : null;
    },

    async definirSessao(id) {
      const t = banco.transaction(AJUSTES, 'readwrite');
      if (id === null) t.objectStore(AJUSTES).delete(SESSAO);
      else t.objectStore(AJUSTES).put(id, SESSAO);
      await concluida(t);
    },
  };
}

/* ───────── Memória ───────── */

/** Mesma interface, sem guardar nada: para quando o navegador recusa o
    IndexedDB (modo privado de alguns navegadores, página dentro de um quadro
    isolado). O app funciona, mas o que for criado some ao fechar. */
export function armazemEmMemoria(): Armazem {
  /* Guarda o texto de cada documento, para devolver sempre uma cópia, como o banco faz. */
  const usuarios = new Map<string, string>();
  const fichas = new Map<string, string>();
  let sessao: string | null = null;
  const ler = (texto: string | undefined): Usuario | null => (texto ? lerUsuario(JSON.parse(texto)) : null);
  return {
    duravel: false,
    porEmail(email) { return procurar(this, email); },
    async listar() {
      return Array.from(usuarios.values(), ler).filter((u): u is Usuario => u !== null).sort(porIdade);
    },
    async abrir(id) { return ler(usuarios.get(id)); },
    async salvar(usuario) { usuarios.set(usuario.id, JSON.stringify(usuario)); },
    async remover(id) {
      usuarios.delete(id);
      fichas.delete(id);
      if (sessao === id) sessao = null;
    },
    async ficha(id) {
      const texto = fichas.get(id);
      return texto ? lerFicha(JSON.parse(texto)) : null;
    },
    async salvarFicha(ficha) { fichas.set(ficha.id, JSON.stringify(ficha)); },
    async sessao() { return sessao; },
    async definirSessao(id) { sessao = id; },
  };
}

export async function abrirArmazem(): Promise<Armazem> {
  try {
    return armazemDoBanco(await abrirBanco());
  } catch {
    return armazemEmMemoria();
  }
}

/** Pede ao navegador para não apagar os dados quando faltar espaço. Ele pode recusar. */
export function pedirPermanencia(): void {
  try {
    void navigator.storage?.persist?.().catch(() => false);
  } catch { /* navegador sem essa API */ }
}
