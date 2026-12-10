/* Entrar com o Google, pela biblioteca oficial (Google Identity Services).
   O Google devolve um token assinado com quem é a pessoa. Sem servidor, o app
   não tem como conferir a assinatura: o token só serve para saber o email e o
   nome, e os dados continuam só no aparelho. Quando houver sincronização, é o
   servidor que vai conferir esse token. */
import { ErroDeFormato, limparEmail, limparNome, problemaNoEmail } from './modelo';

const BIBLIOTECA = 'https://accounts.google.com/gsi/client';
const EMISSORES = ['accounts.google.com', 'https://accounts.google.com'];

export interface PessoaDoGoogle {
  sub: string;
  email: string;
  /** Primeiro nome da conta, ou o nome inteiro, ou o começo do email. */
  nome: string;
}

/** O Client ID que vai na página, ou '' quando o Google ainda não foi configurado. */
export function clientIdDaPagina(): string {
  const valor = document.querySelector<HTMLMetaElement>('meta[name="google-client-id"]')?.content.trim() ?? '';
  return /^[\w.-]+\.apps\.googleusercontent\.com$/.test(valor) ? valor : '';
}

function base64url(parte: string): string {
  const base = parte.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(base + '='.repeat((4 - (base.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0)));
}

/** Lê o token que o Google devolve e confere o que dá para conferir sem
    servidor: para quem foi emitido, por quem, se venceu e se o email foi
    verificado. Lança ErroDeFormato. */
export function lerCredencial(credencial: string, clientId: string, agora: Date): PessoaDoGoogle {
  const recusa = new ErroDeFormato('O Google não confirmou quem é você. Tente de novo.');
  let dados: Record<string, unknown>;
  try {
    const partes = credencial.split('.');
    if (partes.length !== 3) throw recusa;
    const lido: unknown = JSON.parse(base64url(partes[1] ?? ''));
    if (typeof lido !== 'object' || lido === null) throw recusa;
    dados = lido as Record<string, unknown>;
  } catch {
    throw recusa;
  }
  const email = typeof dados.email === 'string' ? limparEmail(dados.email) : '';
  const valido = dados.aud === clientId
    && typeof dados.iss === 'string' && EMISSORES.includes(dados.iss)
    && typeof dados.exp === 'number' && dados.exp * 1000 > agora.getTime()
    && typeof dados.sub === 'string' && /^[0-9A-Za-z_-]{1,255}$/.test(dados.sub)
    && dados.email_verified === true && !problemaNoEmail(email);
  if (!valido) throw recusa;
  const nome = [dados.given_name, dados.name].map((n) => (typeof n === 'string' ? limparNome(n) : '')).find(Boolean)
    ?? email.split('@')[0] ?? email;
  return { sub: dados.sub as string, email, nome: Array.from(nome).slice(0, 40).join('') };
}

/* ───────── A biblioteca do Google ───────── */

interface Gsi {
  initialize(opcoes: Record<string, unknown>): void;
  renderButton(alvo: HTMLElement, opcoes: Record<string, unknown>): void;
  disableAutoSelect(): void;
}
type JanelaComGoogle = Window & { google?: { accounts?: { id?: Gsi } } };

let carregando: Promise<Gsi | null> | null = null;

/** Carrega a biblioteca uma vez. Sem rede, ou se o Google recusar, dá null. */
function carregar(): Promise<Gsi | null> {
  carregando ??= new Promise((ok) => {
    const pronta = (): Gsi | null => (window as JanelaComGoogle).google?.accounts?.id ?? null;
    if (pronta()) { ok(pronta()); return; }
    const script = document.createElement('script');
    script.src = BIBLIOTECA;
    script.async = true;
    const relogio = window.setTimeout(() => ok(null), 10000);
    script.onload = () => { window.clearTimeout(relogio); ok(pronta()); };
    script.onerror = () => { window.clearTimeout(relogio); carregando = null; ok(null); };
    document.head.append(script);
  });
  return carregando;
}

export interface Google {
  /** Desenha o botão no lugar indicado, com a largura dada. Devolve false se o Google não estiver disponível. */
  desenharBotao(alvo: HTMLElement, largura: number): Promise<boolean>;
  /** Ao sair: o Google não entra sozinho na próxima vez. */
  esquecer(): void;
}

export function criarGoogle(clientId: string, aoEntrar: (credencial: string) => void): Google {
  let iniciado = false;
  return {
    async desenharBotao(alvo, largura) {
      if (!clientId) return false;
      const gsi = await carregar();
      if (!gsi || !alvo.isConnected) return false;
      if (!iniciado) {
        gsi.initialize({
          client_id: clientId,
          callback: (resposta: { credential?: string }) => { if (resposta.credential) aoEntrar(resposta.credential); },
          auto_select: false,
          cancel_on_tap_outside: true,
          ux_mode: 'popup',
        });
        iniciado = true;
      }
      const escuro = window.matchMedia('(prefers-color-scheme: dark)').matches;
      gsi.renderButton(alvo, {
        type: 'standard',
        theme: escuro ? 'filled_black' : 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        locale: 'pt-BR',
        /* O Google aceita de 200 a 400 px. */
        width: Math.min(400, Math.max(200, Math.round(largura))),
      });
      return true;
    },
    esquecer() {
      (window as JanelaComGoogle).google?.accounts?.id?.disableAutoSelect();
    },
  };
}
