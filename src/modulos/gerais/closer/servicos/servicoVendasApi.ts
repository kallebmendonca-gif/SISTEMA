import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { TomSemantico } from '../../../../design-system';

/** Closer → Fechador de pasta (pasta) → Controladoria → setor; o Fechador também pode desqualificar */
export type SituacaoVenda = 'pasta' | 'controladoria' | 'setor' | 'desqualificada';

export const SITUACOES_VENDA: Record<SituacaoVenda, { rotulo: string; tom: TomSemantico }> = {
  pasta: { rotulo: 'Pasta aberta', tom: 'alerta' },
  controladoria: { rotulo: 'Na Controladoria', tom: 'info' },
  setor: { rotulo: 'No setor', tom: 'sucesso' },
  desqualificada: { rotulo: 'Desqualificada', tom: 'perigo' },
};

/** um produto da venda; depois de qualificada, o serviço que ele abriu */
export interface ProdutoVenda {
  produto: string;
  produtoNome: string;
  valor: number | null;
  setor: string;
  servicoId: string | null;
  servicoSetor: string | null;
  servicoSituacao: string | null;
}

export interface Venda {
  id: string;
  assinadoEm: string;
  clienteId: string | null;
  clienteNome: string;
  clienteCpf: string;
  regiaoId: string | null;
  produtos: ProdutoVenda[];
  /** a soma dos produtos */
  valor: number | null;
  closerId: string | null;
  closerNome: string | null;
  origemLead: string;
  viaIa: boolean;
  situacao: SituacaoVenda;
  /** o que falta na pasta, anotado pelo Fechador ou pela Controladoria ao reprovar */
  pendencia: string | null;
  pastaFechadaEm: string | null;
  pastaFechadaPor: string | null;
  /** o setor devolveu a venda validada à Controladoria */
  devolucao: { setor: string; motivo: string; em: string; por: string | null } | null;
}

export interface DetalheVenda extends Venda {
  observacoes: string | null;
  motivo: string | null;
  entradaId: string | null;
  validadoEm: string | null;
  validadoPor: string | null;
  historico: Array<{ id: string; acao: string; em: string; autor: string | null; dados: Record<string, unknown> | null }>;
  /** a pasta fecha com os documentos recebidos e a Senha Gov informada */
  pasta: { documentos: number; senhaGov: boolean; govSituacao: string; completa: boolean };
  /** Fechador: fechar (pasta completa), anotar e desqualificar com a pasta aberta; Controladoria: validar ou reprovar */
  podeFechar: boolean;
  podeAnotar: boolean;
  podeDesqualificar: boolean;
  podeValidar: boolean;
  podeReprovar: boolean;
}

export interface QuadroPosVenda {
  vendas: Venda[];
  prazoDias: number;
}

export interface ListaVendas {
  vendas: Venda[];
  total: number;
  pagina: number;
  porPagina: number;
  contagem: Partial<Record<SituacaoVenda, number>>;
  /** valores nulos para quem não vê valores */
  totais: { setor: number | null; posVenda: number | null };
  closers: Array<{ id: string; nome: string }>;
}

export interface FiltrosVendas {
  /** '' = todos os meses */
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
    regiaoId: v.regiao_id ?? null,
    produtos: (Array.isArray(v.produtos) ? v.produtos : []).map((p: Record<string, any>) => ({
      produto: p.produto ?? '',
      produtoNome: p.produto_nome ?? p.produto ?? '',
      valor: numeroOuNulo(p.valor),
      setor: p.setor ?? '',
      servicoId: p.servico_id ?? null,
      servicoSetor: p.servico_setor ?? null,
      servicoSituacao: p.servico_situacao ?? null,
    })),
    valor: numeroOuNulo(v.valor),
    closerId: v.closer_id ?? null,
    closerNome: v.closer_nome ?? null,
    origemLead: v.origem_lead ?? '',
    viaIa: Boolean(v.via_ia),
    situacao: v.situacao in SITUACOES_VENDA ? v.situacao : 'pasta',
    pendencia: v.pendencia ?? null,
    pastaFechadaEm: v.pasta_fechada_em ?? null,
    pastaFechadaPor: v.pasta_fechada_por ?? null,
    devolucao: v.devolvida_em
      ? { setor: SETOR_DEVOLUCAO[v.devolvida_setor] ?? v.devolvida_setor ?? '', motivo: v.devolucao ?? '', em: v.devolvida_em, por: v.devolvida_por ?? null }
      : null,
  };
}

const SETOR_DEVOLUCAO: Record<string, string> = { judicial: 'Judicial' };

export const servicoVendasApi = {
  async listar(f: FiltrosVendas): Promise<ListaVendas> {
    const q = new URLSearchParams({ pagina: String(f.pagina) });
    if (f.mes) q.set('mes', f.mes);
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
      totais: { setor: numeroOuNulo(r.totais?.setor), posVenda: numeroOuNulo(r.totais?.pos_venda) },
      closers: Array.isArray(r.closers) ? r.closers : [],
    };
  },

  async obter(id: string): Promise<DetalheVenda> {
    const r = await requisitarApi<{
      venda: Record<string, any>;
      historico?: DetalheVenda['historico'];
      pasta?: Record<string, any>;
      [chave: string]: unknown;
    }>(
      `/closer/vendas/${encodeURIComponent(id)}`,
    );
    const v = r.venda;
    return {
      ...mapear(v),
      observacoes: v.observacoes ?? null,
      motivo: v.motivo ?? null,
      entradaId: v.entrada_id ?? null,
      validadoEm: v.validado_em ?? null,
      validadoPor: v.validado_por ?? null,
      historico: Array.isArray(r.historico) ? r.historico : [],
      pasta: {
        documentos: Number(r.pasta?.documentos) || 0,
        senhaGov: r.pasta?.senha_gov === true,
        govSituacao: String(r.pasta?.gov_situacao ?? 'aguardando'),
        completa: r.pasta?.completa === true,
      },
      podeFechar: r.pode_fechar === true,
      podeAnotar: r.pode_anotar === true,
      podeDesqualificar: r.pode_desqualificar === true,
      podeValidar: r.pode_validar === true,
      podeReprovar: r.pode_reprovar === true,
    };
  },

  /** a fila da Controladoria: pastas fechadas a validar, as devolvidas pelo setor primeiro */
  async controladoria(): Promise<Venda[]> {
    const r = await requisitarApi<Record<string, any>>('/closer/controladoria');
    return (r.vendas ?? []).map(mapear);
  },

  async quadro(): Promise<QuadroPosVenda> {
    const r = await requisitarApi<Record<string, any>>('/closer/pos-venda');
    return { vendas: (r.vendas ?? []).map(mapear), prazoDias: Number(r.prazo_dias) || 30 };
  },

  async fecharPasta(id: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/fechar-pasta`, { metodo: 'POST', corpo: {} });
  },

  async anotar(id: string, pendencia: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/pendencia`, { metodo: 'PUT', corpo: { pendencia } });
  },

  async validar(id: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/validar`, { metodo: 'POST', corpo: {} });
  },

  async reprovar(id: string, motivo: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/reprovar`, { metodo: 'POST', corpo: { motivo } });
  },

  async salvarPrazo(prazoDias: number): Promise<number> {
    const r = await requisitarApi<{ prazo_dias: number }>('/closer/pos-venda/prazo', { metodo: 'PUT', corpo: { prazo_dias: prazoDias } });
    return r.prazo_dias;
  },

  async desqualificar(id: string, motivo: string, detalhe: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/desqualificar`, { metodo: 'POST', corpo: { motivo, detalhe } });
  },
};
