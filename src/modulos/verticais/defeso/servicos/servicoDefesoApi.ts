import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarNumeroParaCampoMoeda, parsearMoedaBrl } from '../../../gerais/rh/servicos/regrasEquipe';
import type { TomSemantico } from '../../../../design-system';
import type {
  CobrancaServico,
  ConfiguracaoDefesoEditavel,
  NovoPagamento,
  EtapaRequerimento,
  EventoRequerimento,
  RequerimentoDefeso,
  FiltrosCicloDefeso,
  FiltrosTratamentoDefeso,
  ItemTratamentoDefeso,
  ListaCicloDefeso,
  ListaTratamentoDefeso,
  RespostaSalvarRgpDefeso,
  ServicoDefeso,
  SituacaoDefeso,
  TipoClienteDefeso,
} from '../tipos';
import {
  ROTULO_SITUACAO_RGP,
  SITUACOES_DEFESO,
  calcularDiasDesde,
  ehSetorTratamento,
  montarCorpoSalvarRgp,
  ordenarTratamentoMaisAntigo,
  type FormularioRgpTratamento,
  type SituacaoRgp,
} from './codigosDefeso';

interface ServicoDefesoDto {
  id: string;
  cliente_id: string;
  nome: string;
  cpf: string;
  rgp_situacao?: string | null;
  setor?: string | null;
  regiao_codigo?: number | null;
  regiao_nome?: string | null;
  localidade_nome?: string | null;
  situacao: string;
  tom?: string | null;
  tipo_cliente?: string | null;
  reap?: boolean | null;
  gps?: boolean | null;
  requerimento_em?: string | null;
  protocolo?: string | null;
  notificado_em?: string | null;
  prazo_notificacao?: string | null;
  exigencia?: string | null;
  deferido_em?: string | null;
  motivo?: string | null;
  gov_nivel?: string | null;
  gov_situacao?: string | null;
  deve?: boolean | null;
  saldo?: number | string | null;
}

interface ListaDto {
  servicos?: ServicoDefesoDto[];
  total?: number;
  pagina?: number;
  por_pagina?: number;
  contagem?: Record<string, number> | null;
  avisos?: { notificados?: number; vencidos?: number; devem?: number; saldo?: number | string | null } | null;
}

const TONS = ['neutro', 'info', 'sucesso', 'alerta', 'perigo'];

const numeroOuNulo = (v: unknown) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function mapearServicoDefeso(d: ServicoDefesoDto): ServicoDefeso {
  const situacao = (d.situacao in SITUACOES_DEFESO ? d.situacao : 'em_preparacao') as SituacaoDefeso;
  return {
    id: d.id,
    clienteId: d.cliente_id,
    nome: d.nome,
    cpf: d.cpf,
    regiaoCodigo: d.regiao_codigo ?? null,
    regiaoNome: d.regiao_nome ?? '',
    localidadeNome: d.localidade_nome ?? '',
    situacao,
    tom: (TONS.includes(d.tom ?? '') ? d.tom : SITUACOES_DEFESO[situacao].tom) as TomSemantico,
    tipoCliente: d.tipo_cliente === 'metade' || d.tipo_cliente === 'manutencao' ? (d.tipo_cliente as TipoClienteDefeso) : null,
    rgpSituacao: d.rgp_situacao && d.rgp_situacao in ROTULO_SITUACAO_RGP ? (d.rgp_situacao as SituacaoRgp) : null,
    setor: d.setor ?? null,
    reap: Boolean(d.reap),
    gps: Boolean(d.gps),
    requerimentoEm: d.requerimento_em ?? null,
    protocolo: d.protocolo ?? null,
    notificadoEm: d.notificado_em ?? null,
    prazoNotificacao: d.prazo_notificacao ?? null,
    exigencia: d.exigencia ?? null,
    deferidoEm: d.deferido_em ?? null,
    motivo: d.motivo ?? null,
    govNivel: d.gov_nivel ?? 'nao_identificado',
    govSituacao: d.gov_situacao ?? 'aguardando',
    deve: Boolean(d.deve),
    saldo: numeroOuNulo(d.saldo),
  };
}

export function parametrosCiclo(f: FiltrosCicloDefeso): URLSearchParams {
  const p = new URLSearchParams({ ciclo: f.ciclo });
  if (f.situacao) p.set('situacao', f.situacao);
  if (f.regiaoId) p.set('regiao_id', f.regiaoId);
  if (f.tipo) p.set('tipo', f.tipo);
  if (f.pendencia) p.set('pendencia', f.pendencia);
  if (f.saldo) p.set('saldo', '1');
  if (f.vencidos) p.set('vencidos', '1');
  if (f.busca?.trim()) p.set('busca', f.busca.trim());
  if (f.pagina && f.pagina > 1) p.set('pagina', String(f.pagina));
  return p;
}

interface ConfiguracaoDto {
  ciclos?: Array<{
    id: string;
    honorarios?: {
      metade?: number | null;
      metade_parcelas?: number[];
      manutencao?: number | null;
      metade_cobranca?: string;
      manutencao_cobranca?: string;
      taxas?: Array<{ descricao: string; valor: number; classificacao: 'metade' | 'manutencao' | 'todas'; parcela: number }>;
    };
    em_uso?: boolean;
    abertura?: string | null;
    fechamento?: string | null;
    situacao?: 'aguardando' | 'aberto' | 'fechado' | null;
    janelas_portarias?: Array<{ portaria: string; abertura: string; fechamento: string }>;
  }>;
  ciclo_entrada?: string | null;
  ciclo_atual?: string | null;
  abrir_dias?: number | null;
  fechar_dias?: number | null;
  portarias?: Array<{ id: string; numero: string; agua: string; inicio: string | null; fim: string | null; ativa?: boolean; periodos?: string[]; parcelas?: number | null; em_uso?: boolean }>;
}

export function mapearConfiguracaoDefeso(r: ConfiguracaoDto): ConfiguracaoDefesoEditavel {
  return {
    ciclos: (r.ciclos ?? []).map((c) => ({
      id: c.id,
      honorarios: {
        metade: c.honorarios?.metade ? formatarNumeroParaCampoMoeda(c.honorarios.metade) : '',
        metadeParcelas: (c.honorarios?.metade_parcelas ?? []).map((v) => formatarNumeroParaCampoMoeda(v)),
        manutencao: c.honorarios?.manutencao ? formatarNumeroParaCampoMoeda(c.honorarios.manutencao) : '',
        metadeCobranca: c.honorarios?.metade_cobranca === 'primeira' ? 'primeira' : 'dividir',
        manutencaoCobranca: c.honorarios?.manutencao_cobranca === 'dividir' ? 'dividir' : 'primeira',
        taxas: (c.honorarios?.taxas ?? []).map((t) => ({
          descricao: t.descricao,
          valor: formatarNumeroParaCampoMoeda(t.valor),
          classificacao: t.classificacao,
          parcela: String(t.parcela),
        })),
      },
      emUso: Boolean(c.em_uso),
      abertura: c.abertura ?? null,
      fechamento: c.fechamento ?? null,
      situacaoJanela: c.situacao ?? null,
      janelasPortarias: c.janelas_portarias ?? [],
    })),
    cicloEntrada: r.ciclo_entrada ?? '',
    cicloAtual: r.ciclo_atual ?? '',
    abrirDias: typeof r.abrir_dias === 'number' ? String(r.abrir_dias) : '',
    fecharDias: typeof r.fechar_dias === 'number' ? String(r.fechar_dias) : '',
    portarias: (r.portarias ?? []).map((p) => ({
      id: p.id,
      numero: p.numero,
      agua: p.agua === 'salgada' ? 'salgada' : 'doce',
      inicio: p.inicio ?? '',
      fim: p.fim ?? '',
      ativa: p.ativa !== false,
      periodos: Array.isArray(p.periodos) ? [...p.periodos].sort() : [],
      parcelas: p.parcelas ? String(p.parcelas) : '',
      emUso: Boolean(p.em_uso),
    })),
  };
}

export function mapearRequerimento(d: Record<string, any>): RequerimentoDefeso {
  const situacao = (d.situacao in SITUACOES_DEFESO ? d.situacao : 'em_preparacao') as SituacaoDefeso;
  return {
    id: d.id,
    clienteId: d.cliente_id,
    nome: d.nome,
    cpf: d.cpf,
    regiaoCodigo: d.regiao_codigo ?? null,
    regiaoNome: d.regiao_nome ?? '',
    localidadeNome: d.localidade_nome ?? '',
    ciclo: d.ciclo,
    situacao,
    tipoCliente: d.tipo_cliente === 'metade' || d.tipo_cliente === 'manutencao' ? d.tipo_cliente : null,
    portaria: d.portaria ?? null,
    primeiroRecebimento: d.primeiro_recebimento ?? null,
    rgpSituacao: d.rgp_situacao && d.rgp_situacao in ROTULO_SITUACAO_RGP ? (d.rgp_situacao as SituacaoRgp) : null,
    rgpTipo: d.rgp_tipo ?? null,
    rgpData: d.rgp_data ?? null,
    rgpNumero: d.rgp_numero ?? null,
    setor: d.setor ?? null,
    tratamento:
      d.tratamento && typeof d.tratamento === 'object'
        ? {
            setor: ehSetorTratamento(d.tratamento.setor) ? d.tratamento.setor : null,
            desde: String(d.tratamento.desde ?? ''),
            observacao: d.tratamento.observacao ?? null,
          }
        : null,
    reap: Boolean(d.reap),
    gps: Boolean(d.gps),
    requerimentoEm: d.requerimento_em ?? null,
    protocolo: d.protocolo ?? null,
    notificadoEm: d.notificado_em ?? null,
    prazoNotificacao: d.prazo_notificacao ?? null,
    exigencia: d.exigencia ?? null,
    deferidoEm: d.deferido_em ?? null,
    motivo: d.motivo ?? null,
    saldo: numeroOuNulo(d.saldo),
    podeEditar: Boolean(d.pode_editar),
    podeEditarServidor: typeof d.pode_editar === 'boolean' ? d.pode_editar : undefined,
    podeReceber: Boolean(d.pode_receber),
    podeBaixar: Boolean(d.pode_baixar),
    etapaTravada: Boolean(d.etapa_travada),
    recursoId: typeof d.recurso_id === 'string' && d.recurso_id ? d.recurso_id : null,
  };
}

interface ItemTratamentoDto {
  servico_id: string;
  cliente_id: string;
  nome: string;
  cpf: string;
  regiao?: { id: string; nome: string } | null;
  localidade?: string | null;
  ciclo: string;
  rgp?: {
    situacao?: string | null;
    tipo?: string | null;
    data?: string | null;
  } | null;
  setor?: string | null;
  desde: string;
  dias?: number | null;
}

interface ListaTratamentoDto {
  total?: number;
  pagina?: number;
  por_pagina?: number;
  contagem?: { sucesso_cliente?: number; judicial?: number } | null;
  itens?: ItemTratamentoDto[];
}

export function parametrosTratamento(f: FiltrosTratamentoDefeso): URLSearchParams {
  const p = new URLSearchParams({ ciclo: f.ciclo });
  if (f.busca?.trim()) p.set('busca', f.busca.trim());
  if (f.setor) p.set('setor', f.setor);
  if (f.rgp) p.set('rgp', f.rgp);
  if (f.regiaoId) p.set('regiao', f.regiaoId);
  if (f.pagina && f.pagina > 1) p.set('pagina', String(f.pagina));
  return p;
}

export function mapearItemTratamento(d: ItemTratamentoDto): ItemTratamentoDefeso {
  const situacaoBruta = d.rgp?.situacao ?? '';
  const situacao = (
    situacaoBruta in ROTULO_SITUACAO_RGP ? situacaoBruta : 'sem_registro'
  ) as SituacaoRgp;
  const setor = ehSetorTratamento(d.setor) ? d.setor : 'sucesso_cliente';
  const dias =
    typeof d.dias === 'number' && Number.isFinite(d.dias)
      ? d.dias
      : (calcularDiasDesde(d.desde) ?? 0);

  return {
    servicoId: d.servico_id,
    clienteId: d.cliente_id,
    nome: d.nome,
    cpf: d.cpf,
    regiao: d.regiao ? { id: d.regiao.id, nome: d.regiao.nome } : null,
    localidade: d.localidade ?? null,
    ciclo: d.ciclo,
    rgp: {
      situacao,
      tipo: d.rgp?.tipo ?? null,
      data: d.rgp?.data ?? null,
    },
    setor,
    desde: d.desde,
    dias,
  };
}

export function mapearCobranca(c: Record<string, any> | undefined): CobrancaServico {
  const parcelas = Array.isArray(c?.parcelas) ? c.parcelas : [];
  return {
    parcelas: parcelas.map((p: Record<string, any>) => ({
      numero: Number(p.numero),
      valor: numeroOuNulo(p.valor),
      recebidoEm: p.recebido_em ?? null,
      vencimento: p.vencimento ?? null,
      previstoEm: p.previsto_em ?? null,
      situacao: ['aguardando', 'a_vencer', 'atrasada', 'paga'].includes(p.situacao) ? p.situacao : 'aguardando',
      diasAtraso: Number(p.dias_atraso) || 0,
      multa: numeroOuNulo(p.multa),
      juros: numeroOuNulo(p.juros),
      total: numeroOuNulo(p.total),
      pago: numeroOuNulo(p.pago),
      saldo: numeroOuNulo(p.saldo),
      itens: Array.isArray(p.itens) ? p.itens : [],
    })),
    pagamentos: (Array.isArray(c?.pagamentos) ? c.pagamentos : []).map((g: Record<string, any>) => ({
      id: g.id,
      parcela: g.parcela ?? null,
      valor: Number(g.valor),
      pagoEm: g.pago_em,
      forma: g.forma,
      registradoPor: g.registrado_por ?? null,
    })),
    saldoAnterior: numeroOuNulo(c?.saldo_anterior),
    deve: numeroOuNulo(c?.deve),
    veValores: parcelas.some((p: Record<string, unknown>) => 'valor' in p) || c?.saldo_anterior !== null,
  };
}

export const servicoDefesoApi = {
  async obterConfiguracao(): Promise<ConfiguracaoDefesoEditavel> {
    return mapearConfiguracaoDefeso(await requisitarApi<ConfiguracaoDto>('/defeso/configuracao'));
  },

  async salvarConfiguracao(c: ConfiguracaoDefesoEditavel): Promise<void> {
    await requisitarApi('/defeso/configuracao', {
      metodo: 'PUT',
      corpo: {
        ciclos: c.ciclos.map(({ id, honorarios: h }) => ({
          id: id.trim(),
          honorarios: {
            metade: h.metadeCobranca === 'primeira' && h.metade.trim() ? parsearMoedaBrl(h.metade) : null,
            metade_parcelas: h.metadeCobranca === 'dividir'
              ? h.metadeParcelas.map((v) => (v.trim() ? parsearMoedaBrl(v) : null))
              : [],
            manutencao: h.manutencao.trim() ? parsearMoedaBrl(h.manutencao) : null,
            metade_cobranca: h.metadeCobranca,
            manutencao_cobranca: h.manutencaoCobranca,
            taxas: h.taxas.map((t) => ({
              descricao: t.descricao.trim(),
              valor: t.valor.trim() ? parsearMoedaBrl(t.valor) : null,
              classificacao: t.classificacao,
              parcela: Number(t.parcela) || 1,
            })),
          },
        })),
        ciclo_entrada: c.cicloEntrada || null,
        ciclo_atual: c.cicloAtual || null,
        abrir_dias: c.abrirDias.trim() === '' ? null : Number(c.abrirDias),
        fechar_dias: c.fecharDias.trim() === '' ? null : Number(c.fecharDias),
        portarias: c.portarias.map(({ id, numero, agua, inicio, fim, ativa, periodos, parcelas }) => ({
          id, numero: numero.trim(), agua, inicio, fim, ativa, periodos, parcelas: Number(parcelas) || null,
        })),
      },
    });
  },

  async obterRequerimento(
    id: string,
  ): Promise<{ requerimento: RequerimentoDefeso; historico: EventoRequerimento[]; cobranca: CobrancaServico }> {
    const r = await requisitarApi<{
      servico: Record<string, unknown>;
      historico?: EventoRequerimento[];
      cobranca?: Record<string, unknown>;
    }>(`/defeso/servicos/${encodeURIComponent(id)}`);
    return {
      requerimento: mapearRequerimento(r.servico),
      historico: Array.isArray(r.historico) ? r.historico : [],
      cobranca: mapearCobranca(r.cobranca),
    };
  },

  async salvarParcela(id: string, numero: number, dados: { recebidoEm?: string | null; valor?: number | null }): Promise<void> {
    const corpo: Record<string, unknown> = {};
    if ('recebidoEm' in dados) corpo.recebido_em = dados.recebidoEm || null;
    if ('valor' in dados) corpo.valor = dados.valor;
    await requisitarApi(`/defeso/servicos/${encodeURIComponent(id)}/parcelas/${numero}`, { metodo: 'PATCH', corpo });
  },

  async registrarPagamento(id: string, p: NovoPagamento): Promise<void> {
    await requisitarApi(`/defeso/servicos/${encodeURIComponent(id)}/pagamentos`, {
      metodo: 'POST',
      corpo: { parcela: Number(p.parcela), valor: parsearMoedaBrl(p.valor), pago_em: p.pagoEm, forma: p.forma },
    });
  },

  async excluirPagamento(id: string, pagamentoId: string): Promise<void> {
    await requisitarApi(
      `/defeso/servicos/${encodeURIComponent(id)}/pagamentos/${encodeURIComponent(pagamentoId)}`,
      { metodo: 'DELETE' },
    );
  },

  async salvarEtapa(id: string, e: EtapaRequerimento): Promise<void> {
    await requisitarApi(`/defeso/servicos/${encodeURIComponent(id)}`, {
      metodo: 'PATCH',
      corpo: {
        ciclo: e.ciclo || null,
        tipo_cliente: e.tipoCliente || null,
        portaria: e.portaria || null,
        primeiro_recebimento: e.primeiroRecebimento || null,
        situacao: e.situacao,
        reap: e.reap,
        gps: e.gps,
        requerimento_em: e.requerimentoEm || null,
        protocolo: e.protocolo.trim() || null,
        notificado_em: e.notificadoEm || null,
        exigencia: e.exigencia.trim() || null,
        deferido_em: e.deferidoEm || null,
        motivo: e.motivo.trim() || null,
      },
    });
  },

  async listarCiclo(filtros: FiltrosCicloDefeso): Promise<ListaCicloDefeso> {
    const r = await requisitarApi<ListaDto>(`/defeso/servicos?${parametrosCiclo(filtros).toString()}`);
    return {
      servicos: Array.isArray(r?.servicos) ? r.servicos.map(mapearServicoDefeso) : [],
      total: r?.total ?? 0,
      pagina: r?.pagina ?? 1,
      porPagina: r?.por_pagina ?? 50,
      contagem: (r?.contagem ?? {}) as ListaCicloDefeso['contagem'],
      avisos: {
        notificados: r?.avisos?.notificados ?? 0,
        vencidos: r?.avisos?.vencidos ?? 0,
        devem: r?.avisos?.devem ?? 0,
        saldo: numeroOuNulo(r?.avisos?.saldo),
      },
    };
  },

  async listarTratamento(filtros: FiltrosTratamentoDefeso): Promise<ListaTratamentoDefeso> {
    const r = await requisitarApi<ListaTratamentoDto>(
      `/defeso/tratamento?${parametrosTratamento(filtros).toString()}`,
    );
    const itens = Array.isArray(r?.itens)
      ? ordenarTratamentoMaisAntigo(r.itens.map(mapearItemTratamento))
      : [];
    return {
      itens,
      total: r?.total ?? itens.length,
      pagina: r?.pagina ?? filtros.pagina ?? 1,
      porPagina: r?.por_pagina ?? 50,
      contagem: r?.contagem
        ? {
            sucesso_cliente: r.contagem.sucesso_cliente ?? 0,
            judicial: r.contagem.judicial ?? 0,
          }
        : null,
    };
  },

  async salvarRgp(
    servicoId: string,
    dados: FormularioRgpTratamento,
  ): Promise<RespostaSalvarRgpDefeso> {
    const r = await requisitarApi<{ setor?: string | null }>(
      `/defeso/servicos/${encodeURIComponent(servicoId)}/rgp`,
      {
        metodo: 'PATCH',
        corpo: montarCorpoSalvarRgp(dados),
      },
    );
    return {
      setor: ehSetorTratamento(r?.setor) ? r.setor : null,
    };
  },
};
