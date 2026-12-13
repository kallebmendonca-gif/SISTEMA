import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

export interface ItemConfigPrevApi {
  id: string;
  rotulo: string;
  ativo: boolean;
  em_uso: boolean;
}

export interface ConfiguracaoPrevApi {
  beneficios: ItemConfigPrevApi[];
  categorias: ItemConfigPrevApi[];
  provas: ItemConfigPrevApi[];
}

export interface ItemConfigPrev {
  /** Chave estável local para renderização em listas editáveis */
  chave: string;
  id?: string;
  rotulo: string;
  ativo: boolean;
  emUso: boolean;
}

export interface ConfiguracaoPrevEditavel {
  beneficios: ItemConfigPrev[];
  categorias: ItemConfigPrev[];
  provas: ItemConfigPrev[];
}

export interface ItemConfigPrevPayload {
  id?: string;
  rotulo: string;
  ativo: boolean;
}

export interface ConfiguracaoPrevPayload {
  beneficios: ItemConfigPrevPayload[];
  categorias: ItemConfigPrevPayload[];
  provas: ItemConfigPrevPayload[];
}

export type ChaveListaPrev = 'beneficios' | 'categorias' | 'provas';

/**
 * Ordena itens mantendo ativos primeiro e inativos no fim, preservando a ordem relativa de cada grupo.
 */
export function ordenarInativosNoFim<T extends { ativo: boolean }>(itens: T[]): T[] {
  const ativos: T[] = [];
  const inativos: T[] = [];
  for (const item of itens) {
    if (item.ativo) ativos.push(item);
    else inativos.push(item);
  }
  return [...ativos, ...inativos];
}

export function contarAtivos(itens: ReadonlyArray<{ ativo: boolean }>): number {
  let n = 0;
  for (const item of itens) {
    if (item.ativo) n += 1;
  }
  return n;
}

export function formatarContagemAtivos(
  total: number,
  genero: 'm' | 'f',
): string {
  if (genero === 'm') {
    return total === 1 ? '1 ativo' : `${total} ativos`;
  }
  return total === 1 ? '1 ativa' : `${total} ativas`;
}

export function mapearConfiguracaoPrev(
  api: ConfiguracaoPrevApi,
): ConfiguracaoPrevEditavel {
  const mapLista = (lista: ItemConfigPrevApi[] | undefined, prefixo: string): ItemConfigPrev[] =>
    ordenarInativosNoFim(
      (lista ?? []).map((item, idx) => ({
        chave: `${prefixo}:${item.id || idx}`,
        id: item.id,
        rotulo: item.rotulo,
        ativo: item.ativo !== false,
        emUso: Boolean(item.em_uso),
      })),
    );

  return {
    beneficios: mapLista(api.beneficios, 'beneficio'),
    categorias: mapLista(api.categorias, 'categoria'),
    provas: mapLista(api.provas, 'prova'),
  };
}

/**
 * Monta o corpo do PUT /previdenciario/configuracao sem `em_uso` e sem `id` nos itens novos.
 * Garante a mesma ordem da tela (ativos antes de inativos) para alinhar índices de `erro.campos`.
 */
export function montarPayloadConfiguracaoPrev(
  cfg: ConfiguracaoPrevEditavel,
): ConfiguracaoPrevPayload {
  const limpar = (lista: ItemConfigPrev[]): ItemConfigPrevPayload[] =>
    ordenarInativosNoFim(lista).map((item) => {
      const base: ItemConfigPrevPayload = {
        rotulo: item.rotulo.trim(),
        ativo: item.ativo,
      };
      if (item.id) base.id = item.id;
      return base;
    });

  return {
    beneficios: limpar(cfg.beneficios),
    categorias: limpar(cfg.categorias),
    provas: limpar(cfg.provas),
  };
}

export function configuracaoPrevAlterada(
  atual: ConfiguracaoPrevEditavel,
  original: ConfiguracaoPrevEditavel,
): boolean {
  return (
    JSON.stringify(montarPayloadConfiguracaoPrev(atual)) !==
    JSON.stringify(montarPayloadConfiguracaoPrev(original))
  );
}

/**
 * Validação leve antes de enviar: impede rótulo vazio ou > 80 caracteres e nomes duplicados na mesma lista.
 */
export function validarConfiguracaoPrev(
  cfg: ConfiguracaoPrevEditavel,
): Record<string, string> {
  const erros: Record<string, string> = {};
  const listas: Array<{ chave: ChaveListaPrev; rotuloMin: string }> = [
    { chave: 'beneficios', rotuloMin: 'benefício' },
    { chave: 'categorias', rotuloMin: 'categoria' },
    { chave: 'provas', rotuloMin: 'prova' },
  ];

  for (const { chave, rotuloMin } of listas) {
    const ordenada = ordenarInativosNoFim(cfg[chave]);
    const vistos = new Map<string, number>();

    ordenada.forEach((item, i) => {
      const texto = item.rotulo.trim();
      if (!texto) {
        erros[`${chave}.${i}.rotulo`] = `Informe o nome (${rotuloMin}).`;
        return;
      }
      if (texto.length > 80) {
        erros[`${chave}.${i}.rotulo`] = 'Máximo de 80 caracteres.';
        return;
      }
      const norm = texto.normalize('NFC').toLocaleLowerCase('pt-BR');
      if (vistos.has(norm)) {
        erros[`${chave}.${i}.rotulo`] = 'Nome duplicado.';
      } else {
        vistos.set(norm, i);
      }
    });
  }

  return erros;
}

export async function obterConfiguracaoPrev(): Promise<ConfiguracaoPrevEditavel> {
  const resposta = await requisitarApi<ConfiguracaoPrevApi>(
    '/previdenciario/configuracao',
  );
  return mapearConfiguracaoPrev(resposta);
}

export async function salvarConfiguracaoPrev(
  cfg: ConfiguracaoPrevEditavel,
): Promise<ConfiguracaoPrevEditavel> {
  const payload = montarPayloadConfiguracaoPrev(cfg);
  const resposta = await requisitarApi<ConfiguracaoPrevApi>(
    '/previdenciario/configuracao',
    {
      metodo: 'PUT',
      corpo: payload,
    },
  );
  return mapearConfiguracaoPrev(resposta);
}
