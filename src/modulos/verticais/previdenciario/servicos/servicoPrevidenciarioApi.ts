import { useCallback, useEffect, useState } from 'react';
import { useMudancaServico } from '../../../../nucleo/servico/mudanca';
import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { TomSemantico } from '../../../../design-system';
import { ordenarPorVez } from './vezPrevidenciario';

export type SituacaoPrev =
  | 'em_preparacao'
  | 'em_analise'
  | 'exigencia'
  | 'pendente_cliente'
  | 'em_recurso'
  | 'concedido'
  | 'indeferido';

export const ORDEM_SITUACOES_PREV: SituacaoPrev[] = [
  'em_preparacao',
  'em_analise',
  'exigencia',
  'pendente_cliente',
  'em_recurso',
  'concedido',
  'indeferido',
];

export const SITUACOES_PREV: Record<SituacaoPrev, { rotulo: string; tom: TomSemantico }> = {
  em_preparacao: { rotulo: 'Aguardando requerimento', tom: 'neutro' },
  em_analise: { rotulo: 'Em análise', tom: 'info' },
  exigencia: { rotulo: 'Exigência', tom: 'alerta' },
  pendente_cliente: { rotulo: 'Pendente cliente', tom: 'alerta' },
  em_recurso: { rotulo: 'Em recurso', tom: 'info' },
  concedido: { rotulo: 'Concedido', tom: 'sucesso' },
  indeferido: { rotulo: 'Indeferido', tom: 'perigo' },
};

/** o que cada situação pede além da anterior */
export const PEDE_PREV: Record<SituacaoPrev, ('requerimento' | 'exigencia' | 'concessao' | 'motivo')[]> = {
  em_preparacao: [],
  em_analise: ['requerimento'],
  exigencia: ['requerimento', 'exigencia'],
  pendente_cliente: ['requerimento', 'exigencia'],
  em_recurso: ['requerimento'],
  concedido: ['requerimento', 'concessao'],
  indeferido: ['requerimento', 'motivo'],
};

export interface BeneficioPrev {
  id: string;
  clienteId: string;
  nome: string;
  cpf: string;
  regiaoId: string;
  regiaoCodigo: number | null;
  regiaoNome: string;
  localidadeNome: string;
  situacao: SituacaoPrev;
  titulo: string;
  abertoEm: string;
  prazoRequerimento: string;
  vencido: boolean;
  beneficio: string;
  categoria: string;
  provas: string[];
  /** AAAA-MM-DDTHH:MM, horário de Brasília */
  requerimentoEm: string | null;
  protocolo: string | null;
  exigencia: string | null;
  /** quando o INSS abriu a exigência, ou desde quando se espera o cliente */
  exigenciaEm: string | null;
  exigenciaPrazo: string | null;
  concedidoEm: string | null;
  motivo: string | null;
  encerradoEm: string | null;
  /** o envio ao Judicial em pé e o processo que nasceu dele */
  judicial: { enviadoEm: string | null; recebidoEm: string | null; processoId: string | null } | null;
  podeEditar: boolean;
  etapaTravada: boolean;
  recursoId: string | null;
}

export interface EventoBeneficio {
  id: string;
  acao: string;
  dados: Record<string, { de?: unknown; para?: unknown } | unknown> | null;
  em: string;
  autor: string | null;
}

export interface ListaPrev {
  servicos: BeneficioPrev[];
  total: number;
  pagina: number;
  porPagina: number;
  contagem: Partial<Record<SituacaoPrev, number>>;
  avisos: { vencidos: number; vencidosCliente: number };
}

export interface FiltrosPrev {
  /** uma situação ou várias, separadas por vírgula */
  situacao?: string;
  beneficio?: string;
  categoria?: string;
  regiaoId?: string;
  vencidos?: boolean;
  busca?: string;
  pagina?: number;
  porPagina?: number;
}

/** a etapa como a tela edita */
export interface EtapaPrev {
  situacao: SituacaoPrev;
  requerimentoData: string;
  requerimentoHora: string;
  protocolo: string;
  exigencia: string;
  exigenciaEm: string;
  exigenciaPrazo: string;
  concedidoEm: string;
  motivo: string;
  /** mudam só antes do requerimento */
  categoria: string;
  provas: string[];
}

const texto = (v: unknown) => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v));
const textoOuNulo = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));

function mapear(d: Record<string, unknown>): BeneficioPrev {
  const judicial = d.judicial as Record<string, unknown> | null | undefined;
  const situacao = (ORDEM_SITUACOES_PREV as string[]).includes(texto(d.situacao)) ? (d.situacao as SituacaoPrev) : 'em_preparacao';
  return {
    id: texto(d.id),
    clienteId: texto(d.cliente_id),
    nome: texto(d.nome),
    cpf: texto(d.cpf),
    regiaoId: texto(d.regiao_id),
    regiaoCodigo: d.regiao_codigo === null || d.regiao_codigo === undefined ? null : Number(d.regiao_codigo),
    regiaoNome: texto(d.regiao_nome),
    localidadeNome: texto(d.localidade_nome),
    situacao,
    titulo: texto(d.titulo),
    abertoEm: texto(d.aberto_em),
    prazoRequerimento: texto(d.prazo_requerimento),
    vencido: d.vencido === true,
    beneficio: texto(d.beneficio),
    categoria: texto(d.categoria),
    provas: Array.isArray(d.provas) ? d.provas.map(String) : d.provas ? [String(d.provas)] : [],
    requerimentoEm: textoOuNulo(d.requerimento_em),
    protocolo: textoOuNulo(d.protocolo),
    exigencia: textoOuNulo(d.exigencia),
    exigenciaEm: textoOuNulo(d.exigencia_em),
    exigenciaPrazo: textoOuNulo(d.exigencia_prazo),
    concedidoEm: textoOuNulo(d.concedido_em),
    motivo: textoOuNulo(d.motivo),
    encerradoEm: textoOuNulo(d.encerrado_em),
    judicial: judicial
      ? { enviadoEm: textoOuNulo(judicial.enviado_em), recebidoEm: textoOuNulo(judicial.recebido_em), processoId: textoOuNulo(judicial.processo_id) }
      : null,
    podeEditar: d.pode_editar === true,
    etapaTravada: d.etapa_travada === true,
    recursoId: textoOuNulo(d.recurso_id),
  };
}

export const etapaDe = (b: BeneficioPrev): EtapaPrev => ({
  situacao: b.situacao,
  requerimentoData: b.requerimentoEm?.slice(0, 10) ?? '',
  requerimentoHora: b.requerimentoEm?.slice(11, 16) ?? '',
  protocolo: b.protocolo ?? '',
  exigencia: b.exigencia ?? '',
  exigenciaEm: b.exigenciaEm ?? '',
  exigenciaPrazo: b.exigenciaPrazo ?? '',
  concedidoEm: b.concedidoEm ?? '',
  motivo: b.motivo ?? '',
  categoria: b.categoria,
  provas: b.provas,
});

export const servicoPrevidenciarioApi = {
  /** a lista inteira em ordem de trabalho */
  async listarFila(filtros: FiltrosPrev): Promise<ListaPrev> {
    const porPagina = 200;
    const primeira = await servicoPrevidenciarioApi.listar({ ...filtros, pagina: 1, porPagina });
    const outras = await Promise.all(
      Array.from({ length: Math.max(0, Math.ceil(primeira.total / porPagina) - 1) }, (_, i) =>
        servicoPrevidenciarioApi.listar({ ...filtros, pagina: i + 2, porPagina }),
      ),
    );
    return { ...primeira, servicos: ordenarPorVez([primeira, ...outras].flatMap((p) => p.servicos)) };
  },

  async listar(f: FiltrosPrev): Promise<ListaPrev> {
    const p = new URLSearchParams();
    if (f.situacao) p.set('situacao', f.situacao);
    if (f.beneficio) p.set('beneficio', f.beneficio);
    if (f.categoria) p.set('categoria', f.categoria);
    if (f.regiaoId) p.set('regiao_id', f.regiaoId);
    if (f.vencidos) p.set('vencidos', '1');
    if (f.busca?.trim()) p.set('busca', f.busca.trim());
    p.set('pagina', String(f.pagina ?? 1));
    if (f.porPagina) p.set('por_pagina', String(f.porPagina));
    const r = await requisitarApi<{
      servicos?: Record<string, unknown>[];
      total?: number;
      pagina?: number;
      por_pagina?: number;
      contagem?: Record<string, number> | null;
      avisos?: { vencidos?: number; vencidos_cliente?: number } | null;
    }>(`/previdenciario/servicos?${p.toString()}`);
    return {
      servicos: Array.isArray(r?.servicos) ? r.servicos.map(mapear) : [],
      total: r?.total ?? 0,
      pagina: r?.pagina ?? 1,
      porPagina: r?.por_pagina ?? 50,
      contagem: r?.contagem ?? {},
      avisos: { vencidos: r?.avisos?.vencidos ?? 0, vencidosCliente: r?.avisos?.vencidos_cliente ?? 0 },
    };
  },

  async obter(id: string): Promise<{ beneficio: BeneficioPrev; historico: EventoBeneficio[] }> {
    const r = await requisitarApi<{ servico: Record<string, unknown>; historico?: EventoBeneficio[] }>(
      `/previdenciario/servicos/${encodeURIComponent(id)}`,
    );
    return { beneficio: mapear(r.servico), historico: Array.isArray(r.historico) ? r.historico : [] };
  },

  async salvarEtapa(id: string, e: EtapaPrev, antes: EtapaPrev): Promise<void> {
    const pede = PEDE_PREV[e.situacao];
    const data = e.requerimentoData.trim();
    await requisitarApi(`/previdenciario/servicos/${encodeURIComponent(id)}`, {
      metodo: 'PATCH',
      corpo: {
        situacao: e.situacao,
        requerimento_em: data ? `${data}T${e.requerimentoHora.trim() || '00:00'}` : null,
        protocolo: e.protocolo.trim() || null,
        exigencia: pede.includes('exigencia') ? e.exigencia.trim() || null : null,
        exigencia_em: pede.includes('exigencia') ? e.exigenciaEm || null : null,
        exigencia_prazo: pede.includes('exigencia') ? e.exigenciaPrazo || null : null,
        concedido_em: pede.includes('concessao') ? e.concedidoEm || null : null,
        motivo: pede.includes('motivo') ? e.motivo.trim() || null : null,
        ...(e.categoria !== antes.categoria || e.provas.join('|') !== antes.provas.join('|') ? { categoria: e.categoria || null, provas: e.provas } : {}),
      },
    });
  },

  async enviarAoJudicial(id: string): Promise<void> {
    await requisitarApi(`/previdenciario/servicos/${encodeURIComponent(id)}/judicial`, { metodo: 'POST' });
  },

  async cancelarEnvioAoJudicial(id: string): Promise<void> {
    await requisitarApi(`/previdenciario/servicos/${encodeURIComponent(id)}/judicial`, { metodo: 'DELETE' });
  },
};

const VAZIA: ListaPrev = { servicos: [], total: 0, pagina: 1, porPagina: 50, contagem: {}, avisos: { vencidos: 0, vencidosCliente: 0 } };

/** benefícios em andamento, com contagem por situação e avisos; a busca espera o usuário parar de digitar */
export function useListaPrev(filtros: FiltrosPrev & { busca: string }) {
  const [lista, definirLista] = useState<ListaPrev>(VAZIA);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState(filtros.busca);

  useEffect(() => {
    const t = window.setTimeout(() => definirBusca(filtros.busca), 300);
    return () => window.clearTimeout(t);
  }, [filtros.busca]);

  const { situacao, beneficio, categoria, regiaoId, vencidos } = filtros;
  const carregar = useCallback(
    async (sinal?: { cancelado: boolean }) => {
      definirCarregando(true);
      definirErro(null);
      try {
        const r = await servicoPrevidenciarioApi.listarFila({ situacao, beneficio, categoria, regiaoId, vencidos, busca });
        if (!sinal?.cancelado) definirLista(r);
      } catch (e) {
        if (!sinal?.cancelado) definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
      } finally {
        if (!sinal?.cancelado) definirCarregando(false);
      }
    },
    [situacao, beneficio, categoria, regiaoId, vencidos, busca],
  );

  useEffect(() => {
    const sinal = { cancelado: false };
    void carregar(sinal);
    return () => {
      sinal.cancelado = true;
    };
  }, [carregar]);

  useMudancaServico(() => void carregar());

  return { ...lista, carregando, erro, recarregar: () => void carregar() };
}

/** "Faltam 5h" / "Vencido há 3h": tempo até (ou desde) o fim do prazo do requerimento */
export function tempoPrazo(prazoIso: string, agora = Date.now()): string {
  const ms = new Date(prazoIso).getTime() - agora;
  if (Number.isNaN(ms)) return '';
  const horas = Math.ceil(Math.abs(ms) / 3_600_000);
  const quanto = horas >= 48 ? `${Math.round(horas / 24)} dias` : `${horas}h`;
  return ms >= 0 ? `${horas === 1 ? 'Falta' : 'Faltam'} ${quanto}` : `Vencido há ${quanto}`;
}
