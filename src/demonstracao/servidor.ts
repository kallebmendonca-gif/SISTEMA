/*
 * Servidor de demonstração: responde às rotas da API dentro do navegador, com dados inventados
 * guardados na memória (as alterações valem até recarregar a página). Só existe em desenvolvimento.
 */

export interface ContextoRota {
  metodo: string;
  caminho: string;
  params: Record<string, string>;
  query: URLSearchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  corpo: any;
}

export interface Rota {
  metodo: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** ex.: '/clientes/:id/senha-gov' */
  padrao: string;
  responder: (ctx: ContextoRota) => unknown | Promise<unknown>;
}

/** resposta com status próprio (o padrão é 200 com o corpo; undefined vira 204) */
export class RespostaDemo {
  constructor(
    readonly status: number,
    readonly corpo?: unknown,
  ) {}
}

/** erro no formato da API: { erro: { codigo, mensagem, campos? } } */
export function falhar(status: number, codigo: string, mensagem: string, campos?: Record<string, string>): never {
  throw new RespostaDemo(status, { erro: { codigo, mensagem, ...(campos ? { campos } : {}) } });
}

export function rota(metodo: Rota['metodo'], padrao: string, responder: Rota['responder']): Rota {
  return { metodo, padrao, responder };
}

function casar(padrao: string, caminho: string): Record<string, string> | null {
  const a = padrao.split('/').filter(Boolean);
  const b = caminho.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

/** rotas fixas vencem as com parâmetro (ex.: /cadastros-app/contagem antes de /cadastros-app/:id) */
function especificidade(padrao: string) {
  return padrao.split('/').filter((p) => p && !p.startsWith(':')).length;
}

export const URL_BASE_DEMO = 'https://demonstracao.local/api';

export function criarFetchDemo(rotas: Rota[]): typeof fetch {
  const ordenadas = [...rotas].sort((x, y) => especificidade(y.padrao) - especificidade(x.padrao));
  return async (entrada, init) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url);
    const metodo = (init?.method ?? 'GET').toUpperCase();
    const caminho = url.pathname.replace(/^\/api/, '') || '/';
    const corpo = typeof init?.body === 'string' && init.body ? JSON.parse(init.body) : undefined;

    // um pouco de espera para os estados de carregamento aparecerem
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 180));

    for (const r of ordenadas) {
      if (r.metodo !== metodo) continue;
      const params = casar(r.padrao, caminho);
      if (!params) continue;
      try {
        const saida = await r.responder({ metodo, caminho, params, query: url.searchParams, corpo });
        if (saida instanceof RespostaDemo) return responderJson(saida.status, saida.corpo);
        return responderJson(saida === undefined ? 204 : 200, saida);
      } catch (erro) {
        if (erro instanceof RespostaDemo) return responderJson(erro.status, erro.corpo);
        console.error('[demonstração]', metodo, caminho, erro);
        return responderJson(500, { erro: { codigo: 'demo', mensagem: 'Falha na demonstração.' } });
      }
    }
    console.warn('[demonstração] rota sem dados:', metodo, caminho + url.search);
    return responderJson(404, { erro: { codigo: 'nao_encontrado', mensagem: 'Sem dados de demonstração.' } });
  };
}

function responderJson(status: number, corpo: unknown) {
  if (status === 204 || corpo === undefined) return new Response(null, { status: status === 200 ? 204 : status });
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

/* utilitários para os dados */

let semente = 7;
/** aleatório determinístico: os mesmos dados a cada carga */
export function aleatorio() {
  semente = (semente * 16807) % 2147483647;
  return (semente - 1) / 2147483646;
}
export function escolher<T>(lista: readonly T[]): T {
  return lista[Math.floor(aleatorio() * lista.length)];
}
export function inteiro(min: number, max: number) {
  return Math.floor(min + aleatorio() * (max - min + 1));
}
/** data ISO a N dias de hoje (negativo = passado) */
export function diasAtras(dias: number, hora = 10) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  d.setHours(hora, inteiro(0, 59), 0, 0);
  return d.toISOString();
}
export function dataIso(dias: number) {
  return diasAtras(dias).slice(0, 10);
}
export function novoId(prefixo: string) {
  return `${prefixo}-${Math.random().toString(36).slice(2, 10)}`;
}
/** filtra por texto em vários campos, sem acento e sem caixa */
export function buscaCasa(busca: string | null, ...campos: Array<string | null | undefined>) {
  if (!busca?.trim()) return true;
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[.\-/\s]/g, '');
  const alvo = norm(busca);
  return campos.some((c) => c && norm(c).includes(alvo));
}
