import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarNumeroParaCampoMoeda, parsearMoedaBrl } from '../../../gerais/rh/servicos/regrasEquipe';
import type { TomSemantico } from '../../../../design-system';
import type {
  CobrancaServico,
  ConfiguracaoDefesoEditavel,
  EntradaDefeso,
  EtapaRequerimento,
  EventoRequerimento,
  RequerimentoDefeso,
  FiltrosCicloDefeso,
  FiltrosTratamentoDefeso,
  ItemTratamentoDefeso,
  ListaCicloDefeso,
  ListaTratamentoDefeso,
  PainelMetasDefeso,
  RespostaSalvarRgpDefeso,
  ServicoDefeso,
  SituacaoDefeso,
  TipoClienteDefeso,
} from '../tipos';
import {
  ROTULO_SITUACAO_RGP,
  SITUACOES_DEFESO,
  SITUACOES_META,
  calcularDiasDesde,
  ehSetorTratamento,
  montarCorpoSalvarRgp,
  ordenarFilaDefeso,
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
}

interface ListaDto {
  servicos?: ServicoDefesoDto[];
  total?: number;
  pagina?: number;
  por_pagina?: number;
  contagem?: Record<string, number> | null;
  avisos?: { notificados?: number; vencidos?: number } | null;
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
  };
}

export function parametrosCiclo(f: FiltrosCicloDefeso): URLSearchParams {
  const p = new URLSearchParams({ ciclo: f.ciclo });
  if (f.situacao) p.set('situacao', f.situacao);
  if (f.regiaoId) p.set('regiao_id', f.regiaoId);
  if (f.tipo) p.set('tipo', f.tipo);
  if (f.pendencia) p.set('pendencia', f.pendencia);
  if (f.vencidos) p.set('vencidos', '1');
  if (f.busca?.trim()) p.set('busca', f.busca.trim());
  if (f.pagina && f.pagina > 1) p.set('pagina', String(f.pagina));
  if (f.porPagina) p.set('por_pagina', String(f.porPagina));
  return p;
}

interface ConfiguracaoDto {
  ciclos?: Array<{
    id: string;
    honorarios?: {
      parcela_beneficio?: number | null;
      metade_percentual?: number | null;
      manutencao?: number | null;
      metade_cobranca?: string;
      manutencao_cobranca?: string;
      taxas?: Array<{ descricao: string; valor: number; classificacao: 'metade' | 'manutencao' | 'todas'; parcela: number }>;
    };
    metas_ativas?: boolean;
    metas?: Array<{ regiao_id: string; meta: number; prazo: string | null }>;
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
  prazo_notificacao_dias?: number | null;
  metas_limites?: { no_ritmo: number; atencao: number; semanas: number };
  portarias?: Array<{ id: string; numero: string; agua: string; inicio: string | null; fim: string | null; ativa?: boolean; periodos?: string[]; parcelas?: number | null; em_uso?: boolean }>;
}

export function mapearConfiguracaoDefeso(r: ConfiguracaoDto): ConfiguracaoDefesoEditavel {
  return {
    ciclos: (r.ciclos ?? []).map((c) => ({
      id: c.id,
      honorarios: {
        parcelaBeneficio: c.honorarios?.parcela_beneficio ? formatarNumeroParaCampoMoeda(c.honorarios.parcela_beneficio) : '',
        metadePercentual: typeof c.honorarios?.metade_percentual === 'number' ? String(c.honorarios.metade_percentual).replace('.', ',') : '',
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
      metasAtivas: Boolean(c.metas_ativas),
      metas: (c.metas ?? []).map((m) => ({
        regiaoId: m.regiao_id,
        meta: m.meta ? String(m.meta) : '',
        prazo: m.prazo ?? '',
      })),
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
    prazoNotificacaoDias: typeof r.prazo_notificacao_dias === 'number' ? String(r.prazo_notificacao_dias) : '',
    metasLimites: {
      noRitmo: String(r.metas_limites?.no_ritmo ?? ''),
      atencao: String(r.metas_limites?.atencao ?? ''),
      semanas: String(r.metas_limites?.semanas ?? ''),
    },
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
    podeEditar: Boolean(d.pode_editar),
    podeEditarServidor: typeof d.pode_editar === 'boolean' ? d.pode_editar : undefined,
    podeCobranca: Boolean(d.pode_cobranca),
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
  if (f.porPagina) p.set('por_pagina', String(f.porPagina));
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

export function mapearMetasDefeso(r: Record<string, any>): PainelMetasDefeso {
  const t = r.total ?? {};
  const comMeta = (r.regioes ?? []).filter((x: Record<string, any>) => x.meta > 0);
  const batidas = comMeta.filter((x: Record<string, any>) => x.falta === 0).length;
  return {
    global: r.global ?? { regioes: comMeta.length, batidas, batida: comMeta.length > 0 && batidas === comMeta.length },
    total: { meta: t.meta ?? 0, validados: t.validados ?? 0, semRgp: t.sem_rgp ?? null, emValidacao: t.em_validacao ?? 0, falta: t.falta ?? 0, percentual: t.percentual ?? null },
    regioes: (r.regioes ?? []).map((x: Record<string, any>) => ({
      id: x.id,
      codigo: x.codigo,
      nome: x.nome,
      meta: x.meta,
      prazo: x.prazo ?? null,
      validados: x.validados,
      semRgp: x.sem_rgp ?? null,
      emValidacao: x.em_validacao,
      falta: x.falta,
      percentual: x.percentual ?? null,
      necessario: x.necessario ?? null,
      media: x.media,
      situacao: x.situacao in SITUACOES_META ? x.situacao : 'sem_meta',
    })),
    caminho: r.caminho ?? [],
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
        ciclos: c.ciclos.map(({ id, metasAtivas, metas, honorarios: h }) => ({
          id: id.trim(),
          metas_ativas: metasAtivas,
          metas: metas.map((m) => ({
            regiao_id: m.regiaoId,
            meta: Number(m.meta) || 0,
            prazo: m.prazo || null,
          })),
          honorarios: {
            parcela_beneficio: h.parcelaBeneficio.trim() ? parsearMoedaBrl(h.parcelaBeneficio) : null,
            metade_percentual: h.metadePercentual.trim() ? Number(h.metadePercentual.replace(',', '.')) : null,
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
        prazo_notificacao_dias: c.prazoNotificacaoDias.trim() === '' ? null : Number(c.prazoNotificacaoDias),
        metas_limites: {
          no_ritmo: Number(c.metasLimites.noRitmo),
          atencao: Number(c.metasLimites.atencao),
          semanas: Number(c.metasLimites.semanas),
        },
        portarias: c.portarias.map(({ id, numero, agua, inicio, fim, ativa, periodos, parcelas }) => ({
          id, numero: numero.trim(), agua, inicio, fim, ativa, periodos, parcelas: Number(parcelas) || null,
        })),
      },
    });
  },

  async obterMetas(ciclo: string): Promise<PainelMetasDefeso> {
    return mapearMetasDefeso(await requisitarApi<Record<string, any>>(`/defeso/metas?ciclo=${encodeURIComponent(ciclo)}`));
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

  /** a data prevista da parcela (a do MTE); o resto da parcela é da Cobrança */
  async salvarPrevisto(id: string, numero: number, previstoEm: string): Promise<void> {
    await requisitarApi(`/defeso/servicos/${encodeURIComponent(id)}/parcelas/${numero}`, {
      metodo: 'PATCH',
      corpo: { previsto_em: previstoEm || null },
    });
  },

  /** corrige a entrada no ciclo sem mexer na etapa nem no RGP */
  async salvarEntrada(id: string, e: EntradaDefeso): Promise<void> {
    await requisitarApi(`/defeso/servicos/${encodeURIComponent(id)}`, {
      metodo: 'PATCH',
      corpo: {
        ciclo: e.ciclo || null,
        tipo_cliente: e.tipoCliente || null,
        portaria: e.portaria || null,
        primeiro_recebimento: e.primeiroRecebimento || null,
      },
    });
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
      },
    };
  },

  /** o ciclo inteiro em ordem de trabalho: a API pagina por nome, então a ordem por prazo pede todos */
  async listarFila(filtros: FiltrosCicloDefeso): Promise<ListaCicloDefeso> {
    const porPagina = 200;
    const primeira = await servicoDefesoApi.listarCiclo({ ...filtros, pagina: 1, porPagina });
    const outras = await Promise.all(
      Array.from({ length: Math.max(0, Math.ceil(primeira.total / porPagina) - 1) }, (_, i) =>
        servicoDefesoApi.listarCiclo({ ...filtros, pagina: i + 2, porPagina }),
      ),
    );
    return { ...primeira, servicos: ordenarFilaDefeso([primeira, ...outras].flatMap((p) => p.servicos)) };
  },

  /** todos os que aguardam tratamento, os mais antigos primeiro */
  async listarFilaTratamento(filtros: FiltrosTratamentoDefeso): Promise<ItemTratamentoDefeso[]> {
    const porPagina = 200;
    const primeira = await servicoDefesoApi.listarTratamento({ ...filtros, pagina: 1, porPagina });
    const outras = await Promise.all(
      Array.from({ length: Math.max(0, Math.ceil(primeira.total / porPagina) - 1) }, (_, i) =>
        servicoDefesoApi.listarTratamento({ ...filtros, pagina: i + 2, porPagina }),
      ),
    );
    return ordenarTratamentoMaisAntigo([primeira, ...outras].flatMap((p) => p.itens));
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
