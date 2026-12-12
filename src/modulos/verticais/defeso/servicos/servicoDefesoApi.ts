import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { TomSemantico } from '../../../../design-system';
import type {
  FiltrosCicloDefeso,
  ListaCicloDefeso,
  ServicoDefeso,
  SituacaoDefeso,
  TipoClienteDefeso,
} from '../tipos';
import { SITUACOES_DEFESO } from './codigosDefeso';

interface ServicoDefesoDto {
  id: string;
  cliente_id: string;
  nome: string;
  cpf: string;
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

export const servicoDefesoApi = {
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
};
