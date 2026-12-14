import type {
  CampoFormularioExpress,
  ErrosFormularioExpress,
  PayloadEnvioExpress,
  RespostaConsultaExpress,
  ResultadoConsultaExpress,
  ResultadoEnvioExpress,
  SituacaoLinkExpress,
} from '../tipos';

type FuncaoFetch = typeof fetch;

interface AmbienteApiPublica {
  urlBaseOverride: string | null;
  fetchImpl: FuncaoFetch;
}

const ambientePublico: AmbienteApiPublica = {
  urlBaseOverride: null,
  fetchImpl: (...args) => globalThis.fetch(...args),
};

const CAMPOS_CONHECIDOS: ReadonlySet<string> = new Set<CampoFormularioExpress>([
  'nome',
  'cpf',
  'senha_gov',
  'telefone',
  'obs',
]);

export function configurarAmbienteApiPublica(opcoes: {
  urlBase?: string | null;
  fetch?: FuncaoFetch;
}) {
  if ('urlBase' in opcoes) {
    ambientePublico.urlBaseOverride = opcoes.urlBase ?? null;
  }
  if (opcoes.fetch) {
    ambientePublico.fetchImpl = opcoes.fetch;
  }
}

export function resetarAmbienteApiPublica() {
  ambientePublico.urlBaseOverride = null;
  ambientePublico.fetchImpl = (...args) => globalThis.fetch(...args);
}

export function resolverUrlBaseApiPublica(
  envApiUrl?: string,
  envSupabaseUrl?: string,
): string {
  const apiUrl = envApiUrl?.trim().replace(/\/+$/, '');
  if (apiUrl) {
    if (/\/api\/publico\/v1$/i.test(apiUrl)) {
      return apiUrl;
    }
    if (/\/api\/web\/v1$/i.test(apiUrl)) {
      return apiUrl.replace(/\/api\/web\/v1$/i, '/api/publico/v1');
    }
    return `${apiUrl}/api/publico/v1`;
  }

  const supabaseUrl = envSupabaseUrl?.trim().replace(/\/+$/, '');
  if (supabaseUrl) {
    return `${supabaseUrl}/functions/v1/api/publico/v1`;
  }

  return '/functions/v1/api/publico/v1';
}

export function obterUrlBaseApiPublica(): string {
  if (ambientePublico.urlBaseOverride) {
    return resolverUrlBaseApiPublica(ambientePublico.urlBaseOverride);
  }
  const metaEnv = (
    import.meta as unknown as {
      env?: Record<string, string | undefined>;
    }
  ).env;
  return resolverUrlBaseApiPublica(
    metaEnv?.VITE_API_URL,
    metaEnv?.VITE_SUPABASE_URL,
  );
}

async function lerJsonSeguro(resposta: Response): Promise<unknown> {
  if (resposta.status === 204) return undefined;
  const texto = await resposta.text();
  if (!texto) return undefined;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return undefined;
  }
}

function extrairSituacaoValida(valor: unknown): SituacaoLinkExpress | null {
  if (
    valor === 'aguardando' ||
    valor === 'respondido' ||
    valor === 'vencido'
  ) {
    return valor;
  }
  return null;
}

function extrairCamposErro(corpo: unknown): {
  campos: ErrosFormularioExpress;
  mensagem?: string;
} {
  const campos: ErrosFormularioExpress = {};
  if (!corpo || typeof corpo !== 'object') {
    return { campos };
  }

  const registro = corpo as Record<string, unknown>;
  const erroObj =
    registro.erro && typeof registro.erro === 'object'
      ? (registro.erro as Record<string, unknown>)
      : undefined;

  const mensagem =
    typeof erroObj?.mensagem === 'string' && erroObj.mensagem.trim().length > 0
      ? erroObj.mensagem.trim()
      : undefined;

  const mapaBruto =
    erroObj?.campos && typeof erroObj.campos === 'object'
      ? (erroObj.campos as Record<string, unknown>)
      : undefined;

  if (mapaBruto) {
    for (const [chave, valor] of Object.entries(mapaBruto)) {
      if (
        CAMPOS_CONHECIDOS.has(chave) &&
        typeof valor === 'string' &&
        valor.trim().length > 0
      ) {
        campos[chave as CampoFormularioExpress] = valor.trim();
      }
    }
  }

  return { campos, mensagem };
}

/** o link fixo do agregado chega como "a/<token>" */
function caminhoDoToken(token: string): string {
  return token.startsWith('a/')
    ? `a/${encodeURIComponent(token.slice(2))}`
    : encodeURIComponent(token);
}

export async function consultarCadastroExpress(
  token: string,
  signal?: AbortSignal,
): Promise<ResultadoConsultaExpress> {
  const tokenLimpo = token.trim();
  if (!tokenLimpo) {
    return { tipo: 'invalido' };
  }

  const url = `${obterUrlBaseApiPublica()}/express/${caminhoDoToken(tokenLimpo)}`;

  try {
    const resposta = await ambientePublico.fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    });

    if (resposta.status === 404) {
      return { tipo: 'invalido' };
    }

    if (!resposta.ok) {
      return { tipo: 'erro_temporario' };
    }

    const corpo = (await lerJsonSeguro(resposta)) as
      | Partial<RespostaConsultaExpress>
      | undefined;
    const situacao = extrairSituacaoValida(corpo?.situacao);
    const nomeEscritorio =
      typeof corpo?.escritorio?.nome === 'string'
        ? corpo.escritorio.nome.trim()
        : '';

    if (!situacao || !nomeEscritorio) {
      return { tipo: 'erro_temporario' };
    }

    return {
      tipo: 'sucesso',
      dados: {
        escritorio: { nome: nomeEscritorio },
        situacao,
        expira_em:
          typeof corpo?.expira_em === 'string' ? corpo.expira_em : undefined,
      },
    };
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'AbortError') {
      throw erro;
    }
    return { tipo: 'erro_temporario' };
  }
}

export async function enviarCadastroExpress(
  token: string,
  payload: PayloadEnvioExpress,
): Promise<ResultadoEnvioExpress> {
  const tokenLimpo = token.trim();
  if (!tokenLimpo) {
    return { tipo: 'invalido' };
  }

  const url = `${obterUrlBaseApiPublica()}/express/${caminhoDoToken(tokenLimpo)}`;

  try {
    const resposta = await ambientePublico.fetchImpl(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (resposta.ok) {
      return { tipo: 'sucesso' };
    }

    if (resposta.status === 404) {
      return { tipo: 'invalido' };
    }

    if (resposta.status === 409) {
      return { tipo: 'respondido' };
    }

    if (resposta.status === 410) {
      return { tipo: 'vencido' };
    }

    if (resposta.status === 400) {
      const corpo = await lerJsonSeguro(resposta);
      const { campos, mensagem } = extrairCamposErro(corpo);
      if (Object.keys(campos).length > 0 || mensagem) {
        return { tipo: 'erro_campos', campos, mensagem };
      }
      return { tipo: 'erro_temporario' };
    }

    return { tipo: 'erro_temporario' };
  } catch {
    return { tipo: 'erro_temporario' };
  }
}
