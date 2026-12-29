import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { TomSemantico } from '../../../../design-system';
import type { SetorProduto } from '../../../../nucleo/tipos';
import type { ProdutoEntrada } from '../../clientes/tipos';

/** Closer → Sucesso do Cliente (pasta) → Controladoria → setor; quem completa a pasta também pode desqualificar */
export type EtapaVenda = 'pasta' | 'controladoria' | 'setor';
/** o produto também pode esperar como alternativa ou não ter sido possível */
export type EtapaProduto = EtapaVenda | 'reserva' | 'inviavel';
export type SituacaoVenda = EtapaVenda | 'desqualificada';

export const SITUACOES_VENDA: Record<SituacaoVenda, { rotulo: string; tom: TomSemantico }> = {
  pasta: { rotulo: 'Pasta a completar', tom: 'alerta' },
  controladoria: { rotulo: 'Na Controladoria', tom: 'info' },
  setor: { rotulo: 'No setor', tom: 'sucesso' },
  desqualificada: { rotulo: 'Desqualificada', tom: 'perigo' },
};

/** quem cuida de cada etapa */
export const ROTULO_ETAPA: Record<EtapaVenda, string> = {
  pasta: 'Sucesso do Cliente',
  controladoria: 'Controladoria',
  setor: 'Setor responsável',
};

/** para onde a venda vai depois de cada momento; o escritório escolhe */
export interface CaminhoVenda {
  venda: EtapaVenda;
  pasta_completa: EtapaVenda;
  devolvida: EtapaVenda;
  encaminhada: EtapaVenda;
  alternativa: EtapaVenda;
  encaminhada_falta: EtapaVenda;
}
export const CAMINHO_PADRAO: CaminhoVenda = {
  venda: 'pasta',
  pasta_completa: 'controladoria',
  devolvida: 'controladoria',
  encaminhada: 'setor',
  alternativa: 'setor',
  encaminhada_falta: 'pasta',
};

/** os destinos que cada momento aceita: a venda nunca fica sem saída */
export const OPCOES_CAMINHO: Record<keyof CaminhoVenda, EtapaVenda[]> = {
  venda: ['pasta', 'controladoria', 'setor'],
  pasta_completa: ['controladoria', 'setor'],
  devolvida: ['controladoria', 'pasta'],
  encaminhada: ['setor', 'controladoria', 'pasta'],
  alternativa: ['setor', 'controladoria', 'pasta'],
  encaminhada_falta: ['pasta', 'controladoria', 'setor'],
};

/** por que o produto voltou */
export interface RetornoProduto {
  motivo: string;
  /** 'controladoria' ou o setor */
  de: string;
  por: string | null;
  em: string;
}

/** um produto da venda: cada um anda sozinho */
export interface ProdutoVenda {
  id: string;
  /** o que foi vendido */
  produto: string;
  produtoNome: string;
  valor: number | null;
  /** o que ele é hoje e em que setor, depois de encaminhado */
  nome: string;
  setor: string;
  encaminhado: boolean;
  /** só começa se o anterior não for possível */
  alternativa: boolean;
  /** o anterior teve êxito: esta não será utilizada */
  dispensada: boolean;
  etapa: EtapaProduto;
  etapaEm: string;
  retorno: RetornoProduto | null;
  podeEncaminhar: boolean;
  /** quem está com o produto diz que ele não é possível e a alternativa segue */
  podeAlternativa: boolean;
  servicoId: string | null;
  servicoSetor: string | null;
  servicoSituacao: string | null;
}

export interface ExigenciaPasta {
  nome: string;
  situacao: 'ok' | 'ausente' | 'vencido' | 'nao_conferido';
}

/** a pasta do cliente diante do que cada produto pede, lida na hora */
export interface PastaVenda {
  documentos: number;
  aviso: string | null;
  govSituacao: string;
  govNivel: string;
  senhaVale: boolean;
  /** por produto da venda */
  itens: Record<string, { exige: ExigenciaPasta[]; completa: boolean }>;
}

export interface Venda {
  id: string;
  assinadoEm: string;
  clienteId: string | null;
  clienteNome: string;
  clienteCpf: string;
  regiaoNome: string | null;
  produtos: ProdutoVenda[];
  /** a soma do que é executado */
  valor: number | null;
  closerId: string | null;
  closerNome: string | null;
  origemLead: string;
  viaIa: boolean;
  situacao: SituacaoVenda;
  /** o que falta, anotado por quem completa a pasta */
  pendencia: string | null;
  pastaFechadaEm: string | null;
  pastaFechadaPor: string | null;
}

export interface DetalheVenda extends Venda {
  observacoes: string | null;
  motivo: string | null;
  entradaId: string | null;
  validadoEm: string | null;
  validadoPor: string | null;
  historico: Array<{ id: string; acao: string; em: string; autor: string | null; dados: Record<string, unknown> | null }>;
  caminho: CaminhoVenda;
  /** Sucesso do Cliente: completar, anotar e desqualificar; Controladoria: liberar ou devolver */
  podeCompletar: boolean;
  podeDesqualificar: boolean;
  podeValidar: boolean;
  podeCorrigir: boolean;
}

export interface QuadroPosVenda {
  vendas: Venda[];
  prazoDias: number;
  caminho: CaminhoVenda;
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

/** o setor devolveu algum produto que a Controladoria tem nas mãos */
export const voltouDoSetor = (v: Venda) => v.produtos.some((p) => p.etapa === 'controladoria' && p.retorno && p.retorno.de !== 'controladoria');

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** pelo nome, sem acento, ou por 3 ou mais dígitos do CPF */
export function filtrarVendas(vendas: Venda[], busca: string): Venda[] {
  const termo = semAcento(busca.trim());
  const digitos = busca.replace(/\D/g, '');
  return vendas.filter((v) => !termo || semAcento(v.clienteNome).includes(termo) || (digitos.length >= 3 && v.clienteCpf.includes(digitos)));
}

const numeroOuNulo = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

function mapear(v: Record<string, any>): Venda {
  return {
    id: v.id,
    assinadoEm: v.assinado_em ?? '',
    clienteId: v.cliente_id ?? null,
    clienteNome: v.cliente_nome ?? '',
    clienteCpf: v.cliente_cpf ?? '',
    regiaoNome: v.regiao_nome ?? null,
    produtos: (Array.isArray(v.produtos) ? v.produtos : []).map((p: Record<string, any>) => ({
      id: p.id ?? p.produto ?? '',
      produto: p.produto ?? '',
      produtoNome: p.produto_nome ?? p.produto ?? '',
      valor: numeroOuNulo(p.valor),
      nome: p.nome ?? p.produto_nome ?? '',
      encaminhado: p.encaminhado === true,
      alternativa: p.alternativa === true,
      dispensada: p.dispensada === true,
      etapa: p.etapa in ROTULO_ETAPA || p.etapa === 'reserva' || p.etapa === 'inviavel' ? p.etapa : 'pasta',
      etapaEm: p.etapa_em ?? '',
      retorno: p.retorno ? { motivo: p.retorno.motivo ?? '', de: p.retorno.de ?? '', por: p.retorno.por ?? null, em: p.retorno.em ?? '' } : null,
      podeEncaminhar: p.pode_encaminhar === true,
      podeAlternativa: p.pode_alternativa === true,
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
  };
}

const mapearPasta = (p: Record<string, any>): PastaVenda => ({
  documentos: Number(p.documentos) || 0,
  aviso: p.aviso ?? null,
  govSituacao: p.gov_situacao ?? 'aguardando',
  govNivel: p.gov_nivel ?? 'nao_identificado',
  senhaVale: p.senha_vale === true,
  itens: p.itens ?? {},
});

export interface ProdutoDestino {
  id: string;
  nome: string;
  setor: SetorProduto;
}
export interface Encaminhamento {
  nome: string;
  setor: string;
  /** por que não dá para encaminhar agora */
  impedimento: string | null;
  produtos: ProdutoDestino[];
  beneficios: Array<{ id: string; nome: string }>;
}
export interface PedidoEncaminhamento {
  /** segue a alternativa do contrato: o destino já está dito */
  alternativa?: boolean;
  produto: string;
  beneficio: string;
  falta: string;
}
export interface ItemDoServico {
  id: string;
  vendaId: string;
  nome: string;
  alternativa: AlternativaDoContrato | null;
  impedimento: string | null;
}
export interface AlternativaDoContrato {
  nome: string;
  setor: string;
}
/** a alternativa que o contrato prevê para o lugar do produto */
export function alternativaDe(produtos: ProdutoVenda[], id: string): AlternativaDoContrato | null {
  for (const p of produtos.slice(produtos.findIndex((x) => x.id === id) + 1)) {
    if (!p.alternativa) return null;
    if (p.etapa === 'reserva') return { nome: p.nome, setor: p.setor };
  }
  return null;
}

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
      caminho: { ...CAMINHO_PADRAO, ...(r.caminho as Partial<CaminhoVenda> | undefined) },
      podeCompletar: r.pode_completar === true,
      podeDesqualificar: r.pode_desqualificar === true,
      podeValidar: r.pode_validar === true,
      podeCorrigir: r.pode_corrigir === true,
    };
  },

  /** as pastas de uma venda, ou de todas as que ainda não chegaram ao setor */
  async pastas(vendaId?: string): Promise<Record<string, PastaVenda>> {
    const r = await requisitarApi<{ pastas?: Record<string, Record<string, any>> }>(`/closer/pastas${vendaId ? `?venda=${encodeURIComponent(vendaId)}` : ''}`);
    return Object.fromEntries(Object.entries(r.pastas ?? {}).map(([id, p]) => [id, mapearPasta(p)]));
  },

  /** a fila da Controladoria: pastas fechadas a validar, as devolvidas pelo setor primeiro */
  async controladoria(): Promise<Venda[]> {
    const r = await requisitarApi<Record<string, any>>('/closer/controladoria');
    return (r.vendas ?? []).map(mapear);
  },

  async quadro(): Promise<QuadroPosVenda> {
    const r = await requisitarApi<Record<string, any>>('/closer/pos-venda');
    return { vendas: (r.vendas ?? []).map(mapear), prazoDias: Number(r.prazo_dias) || 30, caminho: { ...CAMINHO_PADRAO, ...r.caminho } };
  },

  async completarPasta(id: string, itens: string[]): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/fechar-pasta`, { metodo: 'POST', corpo: { itens } });
  },

  async anotar(id: string, pendencia: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/pendencia`, { metodo: 'PUT', corpo: { pendencia } });
  },

  async liberar(id: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/validar`, { metodo: 'POST', corpo: {} });
  },

  async devolver(id: string, itens: string[], motivo: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/reprovar`, { metodo: 'POST', corpo: { itens, motivo } });
  },

  /** os produtos da venda que correm neste serviço e que quem está na tela encaminha */
  async itensDoServico(servicoId: string): Promise<ItemDoServico[]> {
    const r = await requisitarApi<{ itens?: Array<Record<string, any>> }>(`/closer/itens?servico=${encodeURIComponent(servicoId)}`);
    return (r.itens ?? []).map((i) => ({ id: i.id, vendaId: i.venda_id, nome: i.nome, alternativa: i.alternativa ?? null, impedimento: i.impedimento ?? null }));
  },

  async destinos(itemId: string, alternativa: boolean): Promise<Encaminhamento> {
    return requisitarApi<Encaminhamento>(`/closer/itens/${encodeURIComponent(itemId)}/encaminhar${alternativa ? '?alternativa=1' : ''}`);
  },

  /** para onde o produto vai e o que falta na pasta para ele */
  async conferirDestino(itemId: string, p: PedidoEncaminhamento): Promise<{ para: EtapaVenda; falta: string[]; aviso: string | null } | null> {
    const q = new URLSearchParams(p.alternativa ? { alternativa: '1' } : { produto: p.produto });
    if (p.beneficio) q.set('beneficio', p.beneficio);
    if (p.falta.trim()) q.set('falta', p.falta.trim());
    const r = await requisitarApi<{ destino?: { para: EtapaVenda; falta: string[]; aviso: string | null } | null }>(`/closer/itens/${encodeURIComponent(itemId)}/encaminhar?${q}`);
    return r.destino ?? null;
  },

  async encaminhar(itemId: string, p: PedidoEncaminhamento & { motivo: string }): Promise<{ para: EtapaVenda }> {
    const r = await requisitarApi<{ situacao: EtapaVenda }>(`/closer/itens/${encodeURIComponent(itemId)}/encaminhar`, {
      metodo: 'POST',
      corpo: { ...(p.alternativa ? { alternativa: true } : { produto: p.produto, beneficio: p.beneficio || undefined }), falta: p.falta.trim() || undefined, motivo: p.motivo.trim() },
    });
    return { para: r.situacao };
  },

  async corrigirProdutos(id: string, produtos: ProdutoEntrada[]): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/produtos`, { metodo: 'PUT', corpo: { produtos } });
  },

  async obterCaminho(): Promise<{ caminho: CaminhoVenda }> {
    return requisitarApi('/closer/caminho');
  },

  async salvarCaminho(caminho: CaminhoVenda): Promise<void> {
    await requisitarApi('/closer/caminho', { metodo: 'PUT', corpo: { caminho } });
  },

  async salvarPrazo(prazoDias: number): Promise<number> {
    const r = await requisitarApi<{ prazo_dias: number }>('/closer/pos-venda/prazo', { metodo: 'PUT', corpo: { prazo_dias: prazoDias } });
    return r.prazo_dias;
  },

  async desqualificar(id: string, motivo: string, detalhe: string): Promise<void> {
    await requisitarApi(`/closer/vendas/${encodeURIComponent(id)}/desqualificar`, { metodo: 'POST', corpo: { motivo, detalhe } });
  },
};
