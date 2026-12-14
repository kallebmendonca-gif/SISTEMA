import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { TomSemantico } from '../../../../design-system';

/** a venda nasce pendente; o Sucesso do Cliente qualifica (abre o serviço) ou desqualifica (com motivo) */
export type SituacaoVenda = 'pendente' | 'qualificada' | 'desqualificada';

export const SITUACOES_VENDA: Record<SituacaoVenda, { rotulo: string; tom: TomSemantico }> = {
  pendente: { rotulo: 'Pendente', tom: 'alerta' },
  qualificada: { rotulo: 'Qualificada', tom: 'sucesso' },
  desqualificada: { rotulo: 'Desqualificada', tom: 'perigo' },
};

export interface Venda {
  id: string;
  assinadoEm: string;
  clienteId: string | null;
  clienteNome: string;
  clienteCpf: string;
  produto: string;
  produtoNome: string;
  valor: number | null;
  closerId: string | null;
  closerNome: string | null;
  origemLead: string;
  viaIa: boolean;
  situacao: SituacaoVenda;
  /** depois de qualificada: o serviço aberto (setor e situação) */
  servicoSetor: string | null;
  servicoSituacao: string | null;
}

export interface DetalheVenda extends Venda {
  observacoes: string | null;
  motivo: string | null;
  entradaId: string | null;
  servicoId: string | null;
  validadoEm: string | null;
  validadoPor: string | null;
  historico: Array<{ id: string; acao: string; em: string; autor: string | null; dados: Record<string, unknown> | null }>;
  podeQualificar: boolean;
}

export interface ListaVendas {
  vendas: Venda[];
  total: number;
  pagina: number;
  porPagina: number;
  contagem: Partial<Record<SituacaoVenda, number>>;
  /** valores nulos para quem não vê valores */
  totais: { qualificadas: number | null; pendentes: number | null };
  closers: Array<{ id: string; nome: string }>;
}

export interface FiltrosVendas {
  mes: string;
  situacao: SituacaoVenda | '';
  closerId: string;
  busca: string;
  pagina: number;
}

const numeroOuNulo = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

function mapear(v: Record<string, any>): Venda {
  return {
    id: v.id,
    assinadoEm: v.assinado_em ?? '',
    clienteId: v.cliente_id ?? null,
    clienteNome: v.cliente_nome ?? '',
    clienteCpf: v.cliente_cpf ?? '',
    produto: v.produto ?? '',
    produtoNome: v.produto_nome ?? v.produto ?? '',
    valor: numeroOuNulo(v.valor),
    closerId: v.closer_id ?? null,
    closerNome: v.closer_nome ?? null,
    origemLead: v.origem_lead ?? '',
    viaIa: Boolean(v.via_ia),
    situacao: v.situacao in SITUACOES_VENDA ? v.situacao : 'pendente',
    servicoSetor: v.servico_setor ?? null,
    servicoSituacao: v.servico_situacao ?? null,
  };
}

export const servicoVendasApi = {
  async listar(f: FiltrosVendas): Promise<ListaVendas> {
    const q = new URLSearchParams({ mes: f.mes, pagina: String(f.pagina) });
    if (f.situacao) q.set('situacao', f.situacao);
    if (f.closerId) q.set('closer_id', f.closerId);
    if (f.busca.trim()) q.set('busca', f.busca.trim());
    const r = await requisitarApi<Record<string, any>>(`/closer/vendas?${q}`);
    return {
      vendas: (r.vendas ?? []).map(mapear),
      total: r.total ?? 0,
      pagina: r.pagina ?? 1,
      porPagina: r.por_pagina ?? 50,
      contagem: r.contagem ?? {},
      totais: { qualificadas: numeroOuNulo(r.totais?.qualificadas), pendentes: numeroOuNulo(r.totais?.pendentes) },
      closers: Array.isArray(r.closers) ? r.closers : [],
    };
  },

  async obter(id: string): Promise<DetalheVenda> {
    const r = await requisitarApi<{ venda: Record<string, any>; historico?: DetalheVenda['historico']; pode_qualificar?: boolean }>(
      `/closer/vendas/${encodeURIComponent(id)}`,
    );
    const v = r.venda;
    return {
      ...mapear(v),
      observacoes: v.observacoes ?? null,
      motivo: v.motivo ?? null,
      entradaId: v.entrada_id ?? null,
      servicoId: v.servico_id ?? null,
      validadoEm: v.validado_em ?? null,
      validadoPor: v.validado_por ?? null,
      historico: Array.isArray(r.historico) ? r.historico : [],
      podeQualificar: r.pode_qualificar === true,
    };
  },

  async qualificar(id: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/qualificar`, { metodo: 'POST', corpo: {} });
  },

  async desqualificar(id: string, motivo: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/desqualificar`, { metodo: 'POST', corpo: { motivo } });
  },
};
