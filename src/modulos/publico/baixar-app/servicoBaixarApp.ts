import { obterUrlBaseApiPublica } from '../cadastro-express/servicos/servicoCadastroExpress';

/** O endereço fixo da página para baixar o aplicativo (é ele que se divulga, não o do APK). */
export const CAMINHO_BAIXAR_APP = '/baixar-app';

export function linkBaixarApp(origem: string = window.location.origin): string {
  return `${origem.replace(/\/+$/, '')}${CAMINHO_BAIXAR_APP}`;
}

export interface AplicativoPublicado {
  escritorio: string;
  versaoNome: string;
  versaoAtual: number;
  apkUrl: string;
  novidades: string;
}

export type ResultadoAplicativo = { tipo: 'sucesso'; dados: AplicativoPublicado } | { tipo: 'erro' };

export async function consultarAplicativoPublicado(
  signal?: AbortSignal,
  fetchImpl: typeof fetch = (...args) => globalThis.fetch(...args),
): Promise<ResultadoAplicativo> {
  try {
    const resposta = await fetchImpl(`${obterUrlBaseApiPublica()}/aplicativo`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!resposta.ok) return { tipo: 'erro' };
    const corpo = (await resposta.json()) as Record<string, unknown> | null;
    const escritorio = corpo?.escritorio as Record<string, unknown> | undefined;
    const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const apkUrl = texto(corpo?.apk_url);
    return {
      tipo: 'sucesso',
      dados: {
        escritorio: texto(escritorio?.nome),
        versaoNome: texto(corpo?.versao_nome),
        versaoAtual: Number(corpo?.versao_atual) || 0,
        // só https: o link vem da configuração, mas a página é pública
        apkUrl: /^https:\/\//i.test(apkUrl) ? apkUrl : '',
        novidades: texto(corpo?.novidades),
      },
    };
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'AbortError') throw erro;
    return { tipo: 'erro' };
  }
}
