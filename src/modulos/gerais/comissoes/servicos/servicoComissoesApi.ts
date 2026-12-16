import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

/** quando a regra paga: na assinatura do contrato ou no fechamento da pasta (sai quando a Controladoria aprova a pasta) */
export type GatilhoComissao = 'assinatura' | 'pasta_fechada';
export const GATILHOS: Array<{ valor: GatilhoComissao; rotulo: string }> = [
  { valor: 'assinatura', rotulo: 'Assinatura' },
  { valor: 'pasta_fechada', rotulo: 'Fechamento da pasta' },
];

/** quem recebe a regra: quem vendeu, quem fechou a pasta ou todas as pessoas do cargo (ex.: Head) */
export type RecebeComissao = 'vendedor' | 'fechador' | 'cargo';
export const RECEBE: Array<{ valor: RecebeComissao; rotulo: string }> = [
  { valor: 'vendedor', rotulo: 'Quem vendeu' },
  { valor: 'fechador', rotulo: 'Quem fechou a pasta' },
  { valor: 'cargo', rotulo: 'Todos do cargo' },
];

/** sobre o que a meta do cargo é contada */
export type BaseMeta = 'produtos_proprios' | 'produtos_canal' | 'pastas_fechadas';
export const BASES: Array<{ valor: BaseMeta; rotulo: string }> = [
  { valor: 'produtos_proprios', rotulo: 'Produtos do próprio closer' },
  { valor: 'produtos_canal', rotulo: 'Produtos do Canal Closer' },
  { valor: 'pastas_fechadas', rotulo: 'Pastas fechadas' },
];

export interface RegraComissao {
  cargoId: string;
  /** nulo = todos os produtos */
  produto: string | null;
  gatilho: GatilhoComissao;
  recebe: RecebeComissao;
  tipo: 'valor' | 'percentual';
  valor: number;
  ativo: boolean;
}

export interface FaixaMeta {
  percentual: number;
  valor: number;
}

export interface MetaCargo {
  cargoId: string;
  base: BaseMeta;
  /** nulo quando a base é o próprio closer: a meta vem da tela de Metas */
  meta: number | null;
  faixas: FaixaMeta[];
  /** abaixo da 1ª faixa, o cargo não recebe as regras */
  soComFaixa: boolean;
}

export interface ConfigComissoes {
  /** 0 = último dia do mês */
  diaFechamento: number;
  /** no mês seguinte */
  diaPagamento: number;
  cancelamentoDesconta: boolean;
  cancelamentoMeta: boolean;
}

export interface ConfiguracaoComissoes {
  regras: RegraComissao[];
  metas: MetaCargo[];
  config: ConfigComissoes;
  cargos: Array<{ id: string; nome: string; ativo: boolean }>;
  produtos: Array<{ id: string; nome: string; valor: number; ativo: boolean }>;
}

function mapear(r: Record<string, any>): Omit<ConfiguracaoComissoes, 'cargos' | 'produtos'> {
  const c = r.config ?? {};
  return {
    regras: (r.regras ?? []).map((x: Record<string, any>) => ({
      cargoId: x.cargo_id,
      produto: x.produto ?? null,
      gatilho: x.gatilho,
      recebe: x.recebe ?? 'vendedor',
      tipo: x.tipo === 'percentual' ? 'percentual' : 'valor',
      valor: Number(x.valor) || 0,
      ativo: x.ativo !== false,
    })),
    metas: (r.metas ?? []).map((m: Record<string, any>) => ({
      cargoId: m.cargo_id,
      base: m.base,
      meta: m.meta === null || m.meta === undefined ? null : Number(m.meta),
      faixas: (Array.isArray(m.faixas) ? m.faixas : []).map((f: Record<string, any>) => ({ percentual: Number(f.percentual), valor: Number(f.valor) })),
      soComFaixa: m.so_com_faixa === true,
    })),
    config: {
      diaFechamento: Number(c.dia_fechamento ?? 0),
      diaPagamento: Number(c.dia_pagamento ?? 10),
      cancelamentoDesconta: c.cancelamento_desconta !== false,
      cancelamentoMeta: c.cancelamento_meta !== false,
    },
  };
}

export const servicoComissoesApi = {
  async obter(): Promise<ConfiguracaoComissoes> {
    const r = await requisitarApi<Record<string, any>>('/comissoes/configuracao');
    return { ...mapear(r), cargos: r.cargos ?? [], produtos: r.produtos ?? [] };
  },

  async salvar(c: Omit<ConfiguracaoComissoes, 'cargos' | 'produtos'>) {
    const r = await requisitarApi<Record<string, any>>('/comissoes/configuracao', {
      metodo: 'PUT',
      corpo: {
        regras: c.regras.map((x) => ({ cargo_id: x.cargoId, produto: x.produto, gatilho: x.gatilho, recebe: x.recebe, tipo: x.tipo, valor: x.valor, ativo: x.ativo })),
        metas: c.metas.map((m) => ({ cargo_id: m.cargoId, base: m.base, meta: m.meta, faixas: m.faixas, so_com_faixa: m.soComFaixa })),
        config: {
          dia_fechamento: c.config.diaFechamento,
          dia_pagamento: c.config.diaPagamento,
          cancelamento_desconta: c.config.cancelamentoDesconta,
          cancelamento_meta: c.config.cancelamentoMeta,
        },
      },
    });
    return mapear(r);
  },
};

export type SituacaoLancamento = 'aguardando' | 'liberado' | 'cancelado' | 'pago';

export interface Lancamento {
  id: string;
  vendaId: string;
  data: string;
  clienteNome: string;
  produtoNome: string;
  gatilho: GatilhoComissao | 'cancelamento';
  recebe: RecebeComissao;
  tipo: 'comissao' | 'desconto';
  valor: number;
  situacao: SituacaoLancamento;
}

export interface FaixaDoMes {
  percentual: number;
  valor: number;
  marco: number;
  atingida: boolean;
  total: number;
}

export interface Ganhos {
  pessoa: { id: string; nome: string; cargo: string | null };
  /** quem a pessoa logada pode consultar (vazio = só os próprios) */
  pessoas: Array<{ id: string; nome: string }>;
  mes: string;
  pagamentoEm: string;
  /** o Financeiro já autorizou o pagamento do mês */
  autorizado: boolean;
  totais: { comissoes: number; descontos: number; faixas: number; saldoAnterior: number; receber: number; aguardando: number; aguardandoQtd: number };
  faixa: { base: BaseMeta; meta: number; realizado: number; faixas: FaixaDoMes[]; soComFaixa: boolean; abaixo: boolean } | null;
  lancamentos: Lancamento[];
}

export async function obterGanhos(mes: string, pessoaId: string): Promise<Ganhos> {
  const q = new URLSearchParams({ mes });
  if (pessoaId) q.set('pessoa_id', pessoaId);
  const r = await requisitarApi<Record<string, any>>(`/comissoes/ganhos?${q}`);
  const t = r.totais ?? {};
  return {
    pessoa: r.pessoa,
    pessoas: r.pessoas ?? [],
    mes: r.mes,
    pagamentoEm: r.pagamento_em ?? '',
    autorizado: r.autorizado === true,
    totais: {
      comissoes: Number(t.comissoes) || 0,
      descontos: Number(t.descontos) || 0,
      faixas: Number(t.faixas) || 0,
      saldoAnterior: Number(t.saldo_anterior) || 0,
      receber: Number(t.receber) || 0,
      aguardando: Number(t.aguardando) || 0,
      aguardandoQtd: Number(t.aguardando_qtd) || 0,
    },
    faixa: r.faixa
      ? {
          base: r.faixa.base,
          meta: Number(r.faixa.meta) || 0,
          realizado: Number(r.faixa.realizado) || 0,
          faixas: r.faixa.faixas ?? [],
          soComFaixa: r.faixa.so_com_faixa === true,
          abaixo: r.faixa.abaixo === true,
        }
      : null,
    lancamentos: (r.lancamentos ?? []).map((l: Record<string, any>) => ({
      id: l.id,
      vendaId: l.venda_id,
      data: l.data ?? '',
      clienteNome: l.cliente_nome ?? '',
      produtoNome: l.produto_nome ?? '',
      gatilho: l.gatilho,
      recebe: l.recebe,
      tipo: l.tipo,
      valor: Number(l.valor) || 0,
      situacao: l.situacao,
    })),
  };
}

export type SituacaoFechamento = 'aberto' | 'anterior_aberto' | 'pode_fechar' | 'fechado';

export interface ItemFechamento {
  pessoaId: string;
  nome: string;
  cargo: string | null;
  comissoes: number;
  descontos: number;
  faixas: number;
  saldoAnterior: number;
  total: number;
  pagar: number;
  abaixo: boolean;
  lancamentos: number;
}

export interface Fechamento {
  mes: string;
  periodo: { inicio: string; fim: string };
  situacao: SituacaoFechamento;
  pagamentoEm: string;
  autorizacao: { por: string; em: string } | null;
  total: number;
  itens: ItemFechamento[];
}

function paraFechamento(r: Record<string, any>): Fechamento {
  return {
    mes: r.mes,
    periodo: r.periodo,
    situacao: r.situacao,
    pagamentoEm: r.pagamento_em ?? '',
    autorizacao: r.autorizacao ?? null,
    total: Number(r.total) || 0,
    itens: (r.itens ?? []).map((i: Record<string, any>) => ({
      pessoaId: i.pessoa_id,
      nome: i.nome,
      cargo: i.cargo ?? null,
      comissoes: Number(i.comissoes) || 0,
      descontos: Number(i.descontos) || 0,
      faixas: Number(i.faixas) || 0,
      saldoAnterior: Number(i.saldo_anterior) || 0,
      total: Number(i.total) || 0,
      pagar: Number(i.pagar) || 0,
      abaixo: i.abaixo === true,
      lancamentos: Number(i.lancamentos) || 0,
    })),
  };
}

export async function obterFechamento(mes: string): Promise<Fechamento> {
  return paraFechamento(await requisitarApi<Record<string, any>>(`/comissoes/fechamento?mes=${mes}`));
}

export async function autorizarFechamento(mes: string): Promise<Fechamento> {
  return paraFechamento(await requisitarApi<Record<string, any>>('/comissoes/fechamento', { metodo: 'POST', corpo: { mes } }));
}
