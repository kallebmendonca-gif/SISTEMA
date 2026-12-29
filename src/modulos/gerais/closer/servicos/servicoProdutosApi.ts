import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { MotivoDesqualificacao, ProdutoCloser, SetorProduto } from '../../../../nucleo/tipos';

/** sempre por último na desqualificação: o detalhe é o motivo */
export const MOTIVO_DIVERSO = { id: 'diverso', rotulo: 'Motivo diverso' };

/** motivo na tela: o id só existe depois de salvo; em uso não sai, só se desativa */
export type MotivoEditavel = Omit<MotivoDesqualificacao, 'id'> & { chave: string; id?: string; emUso?: boolean };

export const ROTULO_SETOR_PRODUTO: Record<SetorProduto, string> = {
  defeso: 'Defeso',
  previdenciario: 'Previdenciário',
  judicial: 'Judicial',
  recursos: 'Recursos',
};

export const ICONE_SETOR_PRODUTO: Record<SetorProduto, string> = {
  defeso: 'waves',
  previdenciario: 'scale',
  judicial: 'gavel',
  recursos: 'file-check',
};

/** de onde o produto voltou */
export const rotuloOrigemRetorno = (de: string) => (de === 'controladoria' ? 'Controladoria' : (ROTULO_SETOR_PRODUTO[de as SetorProduto] ?? de));

/** produto na tela: o id só existe depois de salvo */
export type ProdutoEditavel = Omit<ProdutoCloser, 'id' | 'valor'> & { id?: string; valor: string };

export const servicoProdutosApi = {
  async listar(): Promise<ProdutoCloser[]> {
    const r = await requisitarApi<{ produtos?: ProdutoCloser[] }>('/closer/produtos');
    return Array.isArray(r?.produtos) ? r.produtos : [];
  },
  async listarMotivos(): Promise<MotivoEditavel[]> {
    const r = await requisitarApi<{ motivos?: Array<MotivoDesqualificacao & { em_uso?: boolean }> }>('/closer/motivos');
    return (Array.isArray(r?.motivos) ? r.motivos : []).map((m) => ({ chave: m.id, id: m.id, rotulo: m.rotulo, ativo: m.ativo, emUso: m.em_uso === true }));
  },
  async salvarMotivos(motivos: MotivoEditavel[]): Promise<void> {
    await requisitarApi('/closer/motivos', {
      metodo: 'PUT',
      corpo: { motivos: motivos.map((m) => ({ id: m.id, rotulo: m.rotulo, ativo: m.ativo })) },
    });
  },
  async salvar(produtos: Array<Omit<ProdutoCloser, 'id'> & { id?: string }>): Promise<void> {
    await requisitarApi('/closer/produtos', { metodo: 'PUT', corpo: { produtos } });
  },
};
