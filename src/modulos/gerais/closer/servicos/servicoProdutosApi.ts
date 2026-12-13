import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { ProdutoCloser, SetorProduto } from '../../../../nucleo/tipos';

export const ROTULO_SETOR_PRODUTO: Record<SetorProduto, string> = {
  defeso: 'Defeso',
  previdenciario: 'Previdenciário',
  judicial: 'Judicial',
  recursos: 'Recursos',
};

/** produto na tela: o id só existe depois de salvo */
export type ProdutoEditavel = Omit<ProdutoCloser, 'id' | 'valor'> & { id?: string; valor: string };

export const servicoProdutosApi = {
  async listar(): Promise<ProdutoCloser[]> {
    const r = await requisitarApi<{ produtos?: ProdutoCloser[] }>('/closer/produtos');
    return Array.isArray(r?.produtos) ? r.produtos : [];
  },
  async salvar(produtos: Array<Omit<ProdutoCloser, 'id'> & { id?: string }>): Promise<void> {
    await requisitarApi('/closer/produtos', { metodo: 'PUT', corpo: { produtos } });
  },
};
