import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { ProdutoCloser } from '../../../../nucleo/tipos';

export interface ProdutoMeta {
  produto: string;
  meta: number;
  realizado: number;
  valorMeta: number;
  valorRealizado: number;
}

export interface CloserMeta {
  id: string;
  nome: string;
  meta: number;
  realizado: number;
  /** sem meta no período: null */
  percentual: number | null;
  valorMeta: number;
  valorRealizado: number;
  produtos: ProdutoMeta[];
}

export interface MetaSalva {
  closerId: string;
  produto: string;
  quantidade: number;
}

export interface PainelMetas {
  mes: string;
  semana: number | null;
  semanas: Array<{ numero: number; inicio: string; fim: string }>;
  marcos: number[];
  produtos: ProdutoCloser[];
  closers: CloserMeta[];
  /** só para quem edita */
  metas: MetaSalva[];
  podeEditar: boolean;
}

export const servicoMetasApi = {
  async obter(mes: string, semana: number | null): Promise<PainelMetas> {
    const q = new URLSearchParams({ mes });
    if (semana) q.set('semana', String(semana));
    const r = await requisitarApi<Record<string, any>>(`/closer/metas?${q.toString()}`);
    return {
      mes: r.mes,
      semana: r.semana ?? null,
      semanas: r.semanas ?? [],
      marcos: r.marcos ?? [],
      produtos: (r.produtos ?? []).map((p: Record<string, any>) => ({
        id: String(p.id),
        nome: String(p.nome),
        valor: Number(p.valor) || 0,
        setor: p.setor,
        ativo: p.ativo !== false,
      })),
      closers: (r.closers ?? []).map((c: Record<string, any>) => ({
        id: c.id,
        nome: c.nome,
        meta: Number(c.meta) || 0,
        realizado: Number(c.realizado) || 0,
        percentual: c.percentual ?? null,
        valorMeta: Number(c.valor_meta) || 0,
        valorRealizado: Number(c.valor_realizado) || 0,
        produtos: (c.produtos ?? []).map((x: Record<string, any>) => ({
          produto: x.produto,
          meta: Number(x.meta) || 0,
          realizado: Number(x.realizado) || 0,
          valorMeta: Number(x.valor_meta) || 0,
          valorRealizado: Number(x.valor_realizado) || 0,
        })),
      })),
      metas: (r.metas ?? []).map((m: Record<string, any>) => ({
        closerId: m.closer_id,
        produto: m.produto,
        quantidade: Number(m.quantidade) || 0,
      })),
      podeEditar: r.pode_editar === true,
    };
  },

  async salvar(mes: string, metas: MetaSalva[]): Promise<void> {
    await requisitarApi('/closer/metas', {
      metodo: 'PUT',
      corpo: { mes, metas: metas.map((m) => ({ closer_id: m.closerId, produto: m.produto, quantidade: m.quantidade })) },
    });
  },

  async salvarMarcos(marcos: number[]): Promise<number[]> {
    const r = await requisitarApi<{ marcos: number[] }>('/closer/marcos', { metodo: 'PUT', corpo: { marcos } });
    return r.marcos;
  },
};
