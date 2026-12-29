import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { GastoMes,
  ConfiguracaoFinanceiro,
  ParcelaExtrato,
  RespostaExtrato,
  SituacaoExtrato,
  FiltrosLancamentos,
  Lancamento,
  PayloadLancamento,
  PayloadTransferencia,
  ProcessoFinanceiro,
  RespostaTesouraria,
  RespostaFluxo,
  RespostaLancamentos,
  CortesDre,
  RegimeDre,
  RespostaDre,
} from '../tipos';

const paraParcela = (t: Record<string, any>): ParcelaExtrato => ({
  id: t.id,
  cliente: t.cliente,
  pagador: t.pagador ?? null,
  descricao: t.descricao,
  vencimento: t.vencimento ?? null,
  saldo: t.saldo,
  nomeConfere: Boolean(t.nome_confere),
});

export const servicoFinanceiroApi = {
  listarLancamentos(filtros: FiltrosLancamentos, porPagina = 50) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filtros)) if (v) params.set(k, String(v));
    params.set('por_pagina', String(porPagina));
    return requisitarApi<RespostaLancamentos>(`/financeiro/lancamentos?${params}`);
  },
  criarLancamento(payload: PayloadLancamento) {
    return requisitarApi<Lancamento>('/financeiro/lancamentos', { metodo: 'POST', corpo: payload });
  },
  atualizarLancamento(id: string, payload: PayloadLancamento) {
    return requisitarApi<Lancamento>(`/financeiro/lancamentos/${id}`, { metodo: 'PATCH', corpo: payload });
  },
  async excluirLancamento(id: string) {
    await requisitarApi(`/financeiro/lancamentos/${id}`, { metodo: 'DELETE' });
  },
  obterTesouraria(de: string, ate: string) {
    return requisitarApi<RespostaTesouraria>(`/financeiro/transferencias?${new URLSearchParams({ de, ate })}`);
  },
  criarTransferencia(payload: PayloadTransferencia) {
    return requisitarApi<{ id: string }>('/financeiro/transferencias', { metodo: 'POST', corpo: payload });
  },
  async excluirTransferencia(id: string) {
    await requisitarApi(`/financeiro/transferencias/${id}`, { metodo: 'DELETE' });
  },
  async buscarProcessos(busca: string) {
    const r = await requisitarApi<{ itens: ProcessoFinanceiro[] }>(`/financeiro/processos?${new URLSearchParams({ busca })}`);
    return r.itens;
  },
  obterFluxo(de: string, ate: string) {
    return requisitarApi<RespostaFluxo>(`/financeiro/fluxo?${new URLSearchParams({ de, ate })}`);
  },
  obterDre(ano: number, regime: RegimeDre, cortes: CortesDre) {
    const params = new URLSearchParams({ ano: String(ano), regime });
    for (const [k, v] of Object.entries(cortes)) if (v) params.set(k, v);
    return requisitarApi<RespostaDre>(`/financeiro/dre?${params}`);
  },
  obterGastos(mes: string) {
    return requisitarApi<{ mes: string; itens: GastoMes[] }>(`/financeiro/gastos?mes=${mes}`);
  },
  async listarExtrato(situacao: SituacaoExtrato, conta: string): Promise<RespostaExtrato> {
    const params = new URLSearchParams({ situacao });
    if (conta) params.set('conta', conta);
    const r = await requisitarApi<{ itens: Record<string, any>[]; pendentes: number; pode_editar: boolean; pode_receber?: boolean }>(`/financeiro/extrato?${params}`);
    return {
      itens: r.itens.map((x) => ({
        id: x.id,
        conta: x.conta,
        data: x.data,
        valor: x.valor,
        descricao: x.descricao,
        situacao: x.situacao,
        lancamentoDescricao: x.lancamento_descricao ?? null,
        sugestoes: (x.sugestoes ?? []).map((l: Record<string, any>) => ({
          id: l.id,
          tipo: l.tipo,
          descricao: l.descricao,
          beneficiario: l.beneficiario ?? null,
          valor: l.valor,
          vencimento: l.vencimento,
          pagoEm: l.pago_em ?? null,
        })),
        parcelas: (x.parcelas ?? []).map(paraParcela),
        daBaixa: Boolean(x.da_baixa),
      })),
      pendentes: r.pendentes,
      podeEditar: r.pode_editar,
      podeReceber: Boolean(r.pode_receber),
    };
  },
  /** as parcelas em aberto de quem tem o nome ou o CPF, com o saldo do dia do depósito */
  async buscarParcelas(busca: string, data: string): Promise<ParcelaExtrato[]> {
    const r = await requisitarApi<{ itens: Record<string, any>[] }>(`/financeiro/extrato/parcelas?${new URLSearchParams({ busca, data })}`);
    return r.itens.map(paraParcela);
  },
  importarExtrato(conta: string, conteudo: string) {
    return requisitarApi<{ importados: number; repetidos: number; conciliados: number }>('/financeiro/extrato', {
      metodo: 'POST',
      corpo: { conta, conteudo },
    });
  },
  async tratarExtrato(
    id: string,
    acao: 'conciliar' | 'receber' | 'lancar' | 'ignorar' | 'desfazer',
    corpo: Record<string, unknown> = {},
  ) {
    await requisitarApi(`/financeiro/extrato/${id}/${acao}`, { metodo: 'POST', corpo });
  },
  obterConfiguracao() {
    return requisitarApi<ConfiguracaoFinanceiro>('/financeiro/configuracao');
  },
  salvarConfiguracao(cfg: ConfiguracaoFinanceiro) {
    return requisitarApi<ConfiguracaoFinanceiro>('/financeiro/configuracao', { metodo: 'PUT', corpo: cfg });
  },
};
