export interface SessaoArmazenada {
  access_token: string;
  refresh_token: string;
  expira_em: number | string;
}

export interface RespostaErroApi {
  erro?: {
    codigo?: string;
    mensagem?: string;
    campos?: Record<string, string>;
    cliente_id?: string;
  };
  cliente_id?: string;
  [chave: string]: unknown;
}

export class ErroApi extends Error {
  readonly status: number;
  readonly codigo: string;
  readonly mensagem: string;
  readonly clienteId?: string;
  readonly campos?: Record<string, string>;
  readonly dados?: Record<string, unknown>;

  constructor(
    status: number,
    codigo: string,
    mensagem: string,
    dados?: Record<string, unknown>,
  ) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.codigo = codigo;
    this.mensagem = mensagem;
    this.dados = dados;

    const erroObj =
      dados && typeof dados.erro === 'object' && dados.erro !== null
        ? (dados.erro as Record<string, unknown>)
        : undefined;

    if (dados && typeof dados.cliente_id === 'string') {
      this.clienteId = dados.cliente_id;
    } else if (erroObj && typeof erroObj.cliente_id === 'string') {
      this.clienteId = erroObj.cliente_id;
    }

    if (erroObj && typeof erroObj.campos === 'object' && erroObj.campos !== null) {
      const mapa: Record<string, string> = {};
      for (const [chave, valor] of Object.entries(
        erroObj.campos as Record<string, unknown>,
      )) {
        if (typeof valor === 'string' && valor.trim().length > 0) {
          mapa[chave] = valor;
        }
      }
      if (Object.keys(mapa).length > 0) {
        this.campos = mapa;
      }
    }
  }
}

export interface ArmazenamentoSessao {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem(chave: string): void;
}

export interface OpcoesRequisicaoApi {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  corpo?: unknown;
  requerAuth?: boolean;
  semRenovacao?: boolean;
  signal?: AbortSignal;
}

const CHAVE_SESSAO_STORAGE = 'sistema_adv_sessao_v1';
const MARGEM_RENOVACAO_MS = 60_000;

type FuncaoFetch = typeof fetch;
type OuvinteSessao = (sessao: SessaoArmazenada | null) => void;

interface AmbienteClienteApi {
  urlBaseOverride: string | null;
  fetchImpl: FuncaoFetch;
  storageImpl: ArmazenamentoSessao | null;
  agora: () => number;
}

const ambiente: AmbienteClienteApi = {
  urlBaseOverride: null,
  fetchImpl: (...args) => globalThis.fetch(...args),
  storageImpl: null,
  agora: () => Date.now(),
};

const ouvintesSessao = new Set<OuvinteSessao>();
const ouvintesTrocarSenha = new Set<() => void>();
let promessaRenovacaoAtiva: Promise<SessaoArmazenada | null> | null = null;

function obterStorage(): ArmazenamentoSessao | null {
  if (ambiente.storageImpl) return ambiente.storageImpl;
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function notificarOuvintes(sessao: SessaoArmazenada | null) {
  ouvintesSessao.forEach((fn) => fn(sessao));
}

function notificarTrocarSenha() {
  ouvintesTrocarSenha.forEach((fn) => fn());
}

export function inscreverMudancaSessao(ouvinte: OuvinteSessao): () => void {
  ouvintesSessao.add(ouvinte);
  return () => {
    ouvintesSessao.delete(ouvinte);
  };
}

export function inscreverTrocarSenha(ouvinte: () => void): () => void {
  ouvintesTrocarSenha.add(ouvinte);
  return () => {
    ouvintesTrocarSenha.delete(ouvinte);
  };
}

export function configurarAmbienteClienteApi(opcoes: {
  urlBase?: string | null;
  fetch?: FuncaoFetch;
  storage?: ArmazenamentoSessao | null;
  agora?: () => number;
}) {
  if ('urlBase' in opcoes) {
    ambiente.urlBaseOverride = opcoes.urlBase ?? null;
  }
  if (opcoes.fetch) {
    ambiente.fetchImpl = opcoes.fetch;
  }
  if ('storage' in opcoes) {
    ambiente.storageImpl = opcoes.storage ?? null;
  }
  if (opcoes.agora) {
    ambiente.agora = opcoes.agora;
  }
}

export function resetarAmbienteClienteApi() {
  ambiente.urlBaseOverride = null;
  ambiente.fetchImpl = (...args) => globalThis.fetch(...args);
  ambiente.storageImpl = null;
  ambiente.agora = () => Date.now();
  promessaRenovacaoAtiva = null;
}

export function resolverUrlBaseApi(
  envApiUrl?: string,
  envSupabaseUrl?: string,
): string {
  const apiUrl = envApiUrl?.trim();
  if (apiUrl) {
    return apiUrl.replace(/\/+$/, '');
  }
  const supabaseUrl = envSupabaseUrl?.trim();
  if (supabaseUrl) {
    return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/api/web/v1`;
  }
  return '/functions/v1/api/web/v1';
}

export function obterUrlBaseApi(): string {
  if (ambiente.urlBaseOverride) {
    return ambiente.urlBaseOverride.replace(/\/+$/, '');
  }
  const metaEnv = (
    import.meta as unknown as {
      env?: Record<string, string | undefined>;
    }
  ).env;
  return resolverUrlBaseApi(
    metaEnv?.VITE_API_URL,
    metaEnv?.VITE_SUPABASE_URL,
  );
}

export function calcularExpiracaoMs(expiraEm: number | string): number {
  if (typeof expiraEm === 'number' && Number.isFinite(expiraEm)) {
    return expiraEm < 1_000_000_000_000 ? expiraEm * 1000 : expiraEm;
  }
  if (typeof expiraEm === 'string') {
    const limpo = expiraEm.trim();
    if (/^\d+$/.test(limpo)) {
      const numero = Number(limpo);
      return numero < 1_000_000_000_000 ? numero * 1000 : numero;
    }
    const parsed = Date.parse(limpo);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function sessaoProximaDeVencer(
  sessao: SessaoArmazenada,
  margemMs = MARGEM_RENOVACAO_MS,
): boolean {
  const expiraMs = calcularExpiracaoMs(sessao.expira_em);
  if (!expiraMs) return false;
  return ambiente.agora() >= expiraMs - margemMs;
}

export function obterSessaoArmazenada(): SessaoArmazenada | null {
  const storage = obterStorage();
  if (!storage) return null;
  try {
    const bruto = storage.getItem(CHAVE_SESSAO_STORAGE);
    if (!bruto) return null;
    const parsed = JSON.parse(bruto) as Partial<SessaoArmazenada>;
    if (
      typeof parsed?.access_token === 'string' &&
      parsed.access_token.length > 0 &&
      typeof parsed?.refresh_token === 'string' &&
      parsed.refresh_token.length > 0 &&
      (typeof parsed.expira_em === 'number' ||
        typeof parsed.expira_em === 'string')
    ) {
      return {
        access_token: parsed.access_token,
        refresh_token: parsed.refresh_token,
        expira_em: parsed.expira_em,
      };
    }
    storage.removeItem(CHAVE_SESSAO_STORAGE);
    return null;
  } catch {
    storage.removeItem(CHAVE_SESSAO_STORAGE);
    return null;
  }
}

export function salvarSessaoArmazenada(sessao: SessaoArmazenada) {
  const storage = obterStorage();
  if (storage) {
    storage.setItem(CHAVE_SESSAO_STORAGE, JSON.stringify(sessao));
  }
  notificarOuvintes(sessao);
}

export function limparSessaoArmazenada() {
  const storage = obterStorage();
  if (storage) {
    storage.removeItem(CHAVE_SESSAO_STORAGE);
  }
  notificarOuvintes(null);
}

function montarUrl(caminho: string): string {
  const base = obterUrlBaseApi();
  const rota = caminho.startsWith('/') ? caminho : `/${caminho}`;
  return `${base}${rota}`;
}

async function lerCorpoResposta(resposta: Response): Promise<unknown> {
  if (resposta.status === 204) return undefined;
  const texto = await resposta.text();
  if (!texto) return undefined;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return { texto };
  }
}

function criarErroDeResposta(status: number, corpo: unknown): ErroApi {
  const registro =
    corpo && typeof corpo === 'object'
      ? (corpo as RespostaErroApi)
      : undefined;
  const codigo =
    typeof registro?.erro?.codigo === 'string'
      ? registro.erro.codigo
      : `http_${status}`;
  const mensagem =
    typeof registro?.erro?.mensagem === 'string' &&
    registro.erro.mensagem.trim().length > 0
      ? registro.erro.mensagem
      : status === 401
        ? 'Sessão expirada. Entre novamente.'
        : status === 403
          ? 'Sem permissão para executar esta ação.'
          : status >= 500
            ? 'Erro interno no servidor.'
            : 'Não foi possível concluir a solicitação.';

  return new ErroApi(status, codigo, mensagem, registro);
}

async function executarRenovacao(): Promise<SessaoArmazenada | null> {
  const atual = obterSessaoArmazenada();
  if (!atual?.refresh_token) {
    limparSessaoArmazenada();
    return null;
  }

  try {
    const resposta = await ambiente.fetchImpl(montarUrl('/sessao/renovar'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ refresh_token: atual.refresh_token }),
    });

    const corpo = await lerCorpoResposta(resposta);
    if (!resposta.ok || !corpo || typeof corpo !== 'object') {
      limparSessaoArmazenada();
      return null;
    }

    const dados = corpo as Partial<SessaoArmazenada>;
    if (
      typeof dados.access_token !== 'string' ||
      typeof dados.refresh_token !== 'string' ||
      (typeof dados.expira_em !== 'number' &&
        typeof dados.expira_em !== 'string')
    ) {
      limparSessaoArmazenada();
      return null;
    }

    const novaSessao: SessaoArmazenada = {
      access_token: dados.access_token,
      refresh_token: dados.refresh_token,
      expira_em: dados.expira_em,
    };
    salvarSessaoArmazenada(novaSessao);
    return novaSessao;
  } catch {
    limparSessaoArmazenada();
    return null;
  }
}

export async function renovarSessao(): Promise<SessaoArmazenada | null> {
  if (!promessaRenovacaoAtiva) {
    promessaRenovacaoAtiva = executarRenovacao().finally(() => {
      promessaRenovacaoAtiva = null;
    });
  }
  return promessaRenovacaoAtiva;
}

async function enviarFetch(
  caminho: string,
  opcoes: OpcoesRequisicaoApi,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (opcoes.corpo !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    return await ambiente.fetchImpl(montarUrl(caminho), {
      method: opcoes.metodo ?? 'GET',
      headers,
      body:
        opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
      signal: opcoes.signal,
    });
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'AbortError') {
      throw erro;
    }
    throw new ErroApi(
      0,
      'erro_rede',
      'Não foi possível conectar ao servidor.',
    );
  }
}

export async function requisitarApi<T = void>(
  caminho: string,
  opcoes: OpcoesRequisicaoApi = {},
): Promise<T> {
  const requerAuth = opcoes.requerAuth ?? true;
  let sessao = requerAuth ? obterSessaoArmazenada() : null;

  if (
    requerAuth &&
    sessao &&
    !opcoes.semRenovacao &&
    sessaoProximaDeVencer(sessao)
  ) {
    const renovada = await renovarSessao();
    if (renovada) {
      sessao = renovada;
    }
  }

  let resposta = await enviarFetch(
    caminho,
    opcoes,
    requerAuth ? sessao?.access_token ?? null : null,
  );

  if (resposta.status === 401 && requerAuth && !opcoes.semRenovacao) {
    const renovada = await renovarSessao();
    if (renovada) {
      resposta = await enviarFetch(caminho, opcoes, renovada.access_token);
    }
  }

  const corpo = await lerCorpoResposta(resposta);
  if (!resposta.ok) {
    const erro = criarErroDeResposta(resposta.status, corpo);
    if (erro.status === 403 && erro.codigo === 'trocar_senha') {
      notificarTrocarSenha();
    }
    throw erro;
  }

  return corpo as T;
}
