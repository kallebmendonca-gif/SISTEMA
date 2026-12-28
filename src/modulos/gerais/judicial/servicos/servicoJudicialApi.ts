import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import { ordenarListaJudicial } from './codigosJudicial';
import type {
  ComunicacaoDjen,
  ConfiguracaoJudicial,
  FiltrosListaJudicial,
  ItemPosicaoMensal,
  MeioContatoJudicial,
  OpcaoAdvogado,
  OpcaoClienteBusca,
  PayloadAtualizarExito,
  PayloadHonorarios,
  PayloadAtualizarProcesso,
  PayloadNovaNotificacao,
  PayloadNovoContatoExito,
  PayloadNovoPrazo,
  PayloadNovoProcesso,
  PayloadTratarNotificacao,
  ProcessoJudicialDetalhe,
  RespostaListaJudicial,
  RespostaUrgencias,
  PreenchimentoEncontrado,
  ProcessoEncontrado,
} from '../tipos';

export interface ServicoJudicial {
  listarProcessos(filtros: FiltrosListaJudicial): Promise<RespostaListaJudicial>;
  /** a aba inteira em ordem de trabalho */
  listarFila(filtros: FiltrosListaJudicial): Promise<RespostaListaJudicial>;
  receberEncaminhamento(encaminhamentoId: string): Promise<{ processoId: string }>;
  /** a venda do closer volta à Controladoria, com o motivo */
  devolverEncaminhamento(encaminhamentoId: string, motivo: string): Promise<void>;
  obterProcesso(id: string): Promise<ProcessoJudicialDetalhe>;
  criarProcesso(payload: PayloadNovoProcesso): Promise<{ processoId: string }>;
  atualizarProcesso(
    id: string,
    payload: PayloadAtualizarProcesso,
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarAndamento(
    processoId: string,
    dados: { data: string; texto: string },
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarPrazo(
    processoId: string,
    payload: PayloadNovoPrazo,
  ): Promise<ProcessoJudicialDetalhe>;
  alternarPrazoCumprido(
    processoId: string,
    prazoId: string,
    cumprido: boolean,
  ): Promise<ProcessoJudicialDetalhe>;
  removerPrazo(
    processoId: string,
    prazoId: string,
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarNotificacao(
    processoId: string,
    payload: PayloadNovaNotificacao,
  ): Promise<ProcessoJudicialDetalhe>;
  marcarNotificacaoLida(
    processoId: string,
    notificacaoId: string,
  ): Promise<ProcessoJudicialDetalhe>;
  tratarNotificacao(
    processoId: string,
    notificacaoId: string,
    payload: PayloadTratarNotificacao,
  ): Promise<ProcessoJudicialDetalhe>;
  atualizarExito(
    processoId: string,
    payload: PayloadAtualizarExito,
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarContatoExito(
    processoId: string,
    payload: PayloadNovoContatoExito,
  ): Promise<ProcessoJudicialDetalhe>;
  salvarHonorarios(
    processoId: string,
    payload: PayloadHonorarios,
  ): Promise<ProcessoJudicialDetalhe>;
  consultarDataJud(processoId: string): Promise<ProcessoJudicialDetalhe>;
  listarComunicacoes(): Promise<{ comunicacoes: ComunicacaoDjen[]; podeTratar: boolean }>;
  vincularComunicacao(id: string, numero: string): Promise<void>;
  descartarComunicacao(id: string): Promise<void>;
  listarEncontrados(): Promise<ProcessoEncontrado[]>;
  contarEncontrados(): Promise<number>;
  obterEncontrado(numero: string): Promise<PreenchimentoEncontrado>;
  descartarEncontrado(numero: string): Promise<void>;
  /** o fim de um prazo em dias úteis, para a pessoa conferir */
  calcularFimPrazo(inicio: string, dias?: number): Promise<{ inicio: string; dias: number; fim: string }>;
  listarUrgencias(dias: number, advogadoId?: string): Promise<RespostaUrgencias>;
  listarPosicaoMensal(
    mes: string,
    somentePendentes: boolean,
  ): Promise<ItemPosicaoMensal[]>;
  marcarPosicaoEnviada(
    processoId: string,
    mes: string,
    meio: MeioContatoJudicial,
  ): Promise<void>;
  desmarcarPosicaoEnviada(processoId: string, mes: string): Promise<void>;
  obterConfiguracao(): Promise<ConfiguracaoJudicial>;
  salvarConfiguracao(
    cfg: ConfiguracaoJudicial,
  ): Promise<ConfiguracaoJudicial>;
  listarAdvogados(): Promise<OpcaoAdvogado[]>;
  buscarClientes(busca: string): Promise<OpcaoClienteBusca[]>;
}

/**
 * Implementação HTTP pronta para ser ligada à API real do Judicial
 * (basta trocar a exportação `servicoJudicialApi` no fim do arquivo).
 */
function converterEncontrado(r: Record<string, any>): ProcessoEncontrado {
  return {
    numero: r.numero,
    tribunal: r.tribunal ?? null,
    orgao: r.orgao ?? null,
    classe: r.classe ?? null,
    oab: r.oab,
    publicacoes: r.publicacoes,
    primeira: r.primeira,
    ultima: r.ultima,
    autores: r.autores ?? [],
    reus: r.reus ?? [],
    clientes: r.clientes ?? [],
  };
}

export const servicoJudicialHttp: ServicoJudicial = {
  async listarProcessos(filtros) {
    const params = new URLSearchParams();
    params.set('aba', filtros.aba);
    if (filtros.busca) params.set('busca', filtros.busca);
    if (filtros.fase) params.set('fase', filtros.fase);
    if (filtros.origem) params.set('origem', filtros.origem);
    if (filtros.regiao) params.set('regiao', filtros.regiao);
    if (filtros.advogado) params.set('advogado', filtros.advogado);
    if (filtros.prazo) params.set('prazo', filtros.prazo);
    params.set('pagina', String(filtros.pagina ?? 1));
    if (filtros.porPagina) params.set('por_pagina', String(filtros.porPagina));
    return requisitarApi<RespostaListaJudicial>(`/judicial/processos?${params}`);
  },
  async listarFila(filtros) {
    const porPagina = 200;
    const primeira = await servicoJudicialApi.listarProcessos({ ...filtros, pagina: 1, porPagina });
    const outras = await Promise.all(
      Array.from({ length: Math.max(0, Math.ceil(primeira.total / porPagina) - 1) }, (_, i) =>
        servicoJudicialApi.listarProcessos({ ...filtros, pagina: i + 2, porPagina }),
      ),
    );
    return { ...primeira, itens: ordenarListaJudicial([primeira, ...outras].flatMap((p) => p.itens), filtros.aba) };
  },
  async receberEncaminhamento(encaminhamentoId) {
    const r = await requisitarApi<{ processo_id: string }>(
      `/judicial/encaminhamentos/${encaminhamentoId}/receber`,
      { metodo: 'POST' },
    );
    return { processoId: r.processo_id };
  },
  async devolverEncaminhamento(encaminhamentoId, motivo) {
    await requisitarApi(`/judicial/encaminhamentos/${encaminhamentoId}/devolver`, { metodo: 'POST', corpo: { motivo } });
  },
  obterProcesso(id) {
    return requisitarApi<ProcessoJudicialDetalhe>(`/judicial/processos/${id}`);
  },
  async criarProcesso(payload) {
    const r = await requisitarApi<{ processo_id: string }>(
      '/judicial/processos',
      { metodo: 'POST', corpo: payload },
    );
    return { processoId: r.processo_id };
  },
  atualizarProcesso(id, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(`/judicial/processos/${id}`, {
      metodo: 'PATCH',
      corpo: payload,
    });
  },
  adicionarAndamento(processoId, dados) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/andamentos`,
      { metodo: 'POST', corpo: dados },
    );
  },
  adicionarPrazo(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/prazos`,
      { metodo: 'POST', corpo: payload },
    );
  },
  alternarPrazoCumprido(processoId, prazoId, cumprido) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/prazos/${prazoId}`,
      { metodo: 'PATCH', corpo: { cumprido } },
    );
  },
  removerPrazo(processoId, prazoId) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/prazos/${prazoId}`,
      { metodo: 'DELETE' },
    );
  },
  adicionarNotificacao(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/notificacoes`,
      { metodo: 'POST', corpo: payload },
    );
  },
  marcarNotificacaoLida(processoId, notificacaoId) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/notificacoes/${notificacaoId}`,
      { metodo: 'PATCH', corpo: { situacao: 'lida' } },
    );
  },
  tratarNotificacao(processoId, notificacaoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/notificacoes/${notificacaoId}`,
      { metodo: 'PATCH', corpo: { situacao: 'tratada', ...payload } },
    );
  },
  atualizarExito(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/exito`,
      { metodo: 'PATCH', corpo: payload },
    );
  },
  adicionarContatoExito(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/exito/contatos`,
      { metodo: 'POST', corpo: payload },
    );
  },
  salvarHonorarios(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/honorarios`,
      { metodo: 'PUT', corpo: payload },
    );
  },
  consultarDataJud(processoId) {
    return requisitarApi<ProcessoJudicialDetalhe>(`/judicial/processos/${processoId}/datajud`, { metodo: 'POST' });
  },
  async listarComunicacoes() {
    const r = await requisitarApi<{ comunicacoes: Record<string, any>[]; pode_tratar: boolean }>('/judicial/comunicacoes');
    return {
      comunicacoes: r.comunicacoes.map((c) => ({
        id: c.id,
        data: c.data,
        oab: c.oab,
        tribunal: c.tribunal ?? null,
        tipo: c.tipo ?? null,
        orgao: c.orgao ?? null,
        numero: c.numero ?? null,
        texto: c.texto ?? '',
        link: c.link ?? null,
      })),
      podeTratar: r.pode_tratar,
    };
  },
  async vincularComunicacao(id, numero) {
    await requisitarApi(`/judicial/comunicacoes/${id}/vincular`, { metodo: 'POST', corpo: { numero } });
  },
  async descartarComunicacao(id) {
    await requisitarApi(`/judicial/comunicacoes/${id}/descartar`, { metodo: 'POST' });
  },
  async listarEncontrados() {
    const r = await requisitarApi<{ encontrados: Record<string, any>[] }>('/judicial/encontrados');
    return r.encontrados.map(converterEncontrado);
  },
  async contarEncontrados() {
    return (await requisitarApi<{ total: number }>('/judicial/encontrados?contagem=1')).total;
  },
  async obterEncontrado(numero) {
    const r = await requisitarApi<Record<string, any>>(`/judicial/encontrados/${numero}`);
    return {
      ...converterEncontrado(r),
      vara: r.vara ?? null,
      distribuidoEm: r.distribuido_em ?? null,
      assuntos: r.assuntos ?? [],
      cliente: r.cliente ?? null,
      polo: r.polo === 'reu' ? 'reu' : 'autor',
      parteContraria: r.parte_contraria ?? null,
    };
  },
  async descartarEncontrado(numero) {
    await requisitarApi(`/judicial/encontrados/${numero}/descartar`, { metodo: 'POST' });
  },
  calcularFimPrazo(inicio, dias) {
    const params = new URLSearchParams({ inicio });
    if (dias) params.set('dias', String(dias));
    return requisitarApi(`/judicial/prazos/fim?${params}`);
  },
  listarUrgencias(dias, advogadoId) {
    const params = new URLSearchParams({ dias: String(dias) });
    if (advogadoId) params.set('advogado', advogadoId);
    return requisitarApi<RespostaUrgencias>(`/judicial/urgencias?${params}`);
  },
  listarPosicaoMensal(mes, somentePendentes) {
    const params = new URLSearchParams({ mes });
    if (somentePendentes) params.set('pendentes', 'true');
    return requisitarApi<{ itens: ItemPosicaoMensal[] }>(
      `/judicial/posicao-mensal?${params}`,
    ).then((r) => r.itens);
  },
  async marcarPosicaoEnviada(processoId, mes, meio) {
    await requisitarApi('/judicial/posicao-mensal', {
      metodo: 'POST',
      corpo: { processo_id: processoId, mes, meio },
    });
  },
  async desmarcarPosicaoEnviada(processoId, mes) {
    await requisitarApi(`/judicial/posicao-mensal/${processoId}?mes=${mes}`, {
      metodo: 'DELETE',
    });
  },
  obterConfiguracao() {
    return requisitarApi<ConfiguracaoJudicial>('/judicial/configuracao');
  },
  salvarConfiguracao(cfg) {
    return requisitarApi<ConfiguracaoJudicial>('/judicial/configuracao', {
      metodo: 'PUT',
      corpo: cfg,
    });
  },
  listarAdvogados() {
    return requisitarApi<{ advogados: OpcaoAdvogado[] }>('/judicial/advogados').then(
      (r) => r.advogados,
    );
  },
  buscarClientes(busca) {
    const params = new URLSearchParams({ busca: busca.trim() });
    return requisitarApi<{ clientes: OpcaoClienteBusca[] }>(
      `/judicial/clientes?${params}`,
    ).then((r) => r.clientes);
  },
};

export const servicoJudicialApi: ServicoJudicial = servicoJudicialHttp;
