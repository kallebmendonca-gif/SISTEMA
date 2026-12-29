import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

export type TipoRestricao = 'negativacao' | 'protesto';
export const ROTULO_RESTRICAO: Record<TipoRestricao, string> = { negativacao: 'Negativação', protesto: 'Protesto' };
export const ROTULO_ORGAO: Record<TipoRestricao, string> = { negativacao: 'Serviço de crédito', protesto: 'Cartório' };

/** dispensada: a dívida acabou antes de a restrição existir */
export type EtapaRestricao = 'a_aprovar' | 'a_registrar' | 'ativa' | 'a_retirar' | 'encerrada' | 'dispensada';

export interface Restricao {
  id: string;
  clienteId: string;
  clienteNome: string;
  tituloId: string | null;
  descricao: string;
  tipo: TipoRestricao;
  situacao: 'pedida' | 'aprovada' | 'ativa' | 'retirada' | 'recusada';
  etapa: EtapaRestricao;
  /** por que a dívida acabou */
  fim: 'paga' | 'acordo' | 'sem_parcela' | null;
  valor: number;
  motivo: string | null;
  vencimento: string | null;
  diasAtraso: number;
  pedidaEm: string;
  pedidaPor: string | null;
  decididaEm: string | null;
  decididaPor: string | null;
  orgao: string | null;
  protocolo: string | null;
  ativaEm: string | null;
  registradaPor: string | null;
  retiradaEm: string | null;
  retiradaPor: string | null;
  /** até quando a negativação tem de sair depois de paga */
  retirarAte: string | null;
  /** corre no recebimento automático: a situação vem de lá */
  automatica: boolean;
  podeDecidir: boolean;
  podeRegistrar: boolean;
  podeRetirar: boolean;
  podeDesistir: boolean;
}

export const paraRestricao = (r: Record<string, any>): Restricao => ({
  id: r.id,
  clienteId: r.cliente_id,
  clienteNome: r.cliente_nome,
  tituloId: r.titulo_id ?? null,
  descricao: r.descricao,
  tipo: r.tipo,
  situacao: r.situacao,
  etapa: r.etapa,
  fim: r.fim ?? null,
  valor: r.valor,
  motivo: r.motivo ?? null,
  vencimento: r.vencimento ?? null,
  diasAtraso: r.dias_atraso ?? 0,
  pedidaEm: r.pedida_em,
  pedidaPor: r.pedida_por ?? null,
  decididaEm: r.decidida_em ?? null,
  decididaPor: r.decidida_por ?? null,
  orgao: r.orgao ?? null,
  protocolo: r.protocolo ?? null,
  ativaEm: r.ativa_em ?? null,
  registradaPor: r.registrada_por ?? null,
  retiradaEm: r.retirada_em ?? null,
  retiradaPor: r.retirada_por ?? null,
  retirarAte: r.retirar_ate ?? null,
  automatica: Boolean(r.automatica),
  podeDecidir: Boolean(r.pode_decidir),
  podeRegistrar: Boolean(r.pode_registrar),
  podeRetirar: Boolean(r.pode_retirar),
  podeDesistir: Boolean(r.pode_desistir),
});

export interface FiltroRestricoes {
  modulo: string;
  regiaoId: string;
  busca: string;
}

export async function listarRestricoes(f: FiltroRestricoes): Promise<Restricao[]> {
  const q = new URLSearchParams();
  if (f.modulo) q.set('modulo', f.modulo);
  if (f.regiaoId) q.set('regiao_id', f.regiaoId);
  if (f.busca.trim()) q.set('busca', f.busca.trim());
  return (await requisitarApi<{ itens: Record<string, any>[] }>(`/cobranca/restricoes?${q}`)).itens.map(paraRestricao);
}

export type AcaoRestricao = 'aprovar' | 'recusar' | 'registrar' | 'retirar';
export function agirNaRestricao(id: string, acao: AcaoRestricao, dados: { data?: string; orgao?: string; protocolo?: string } = {}) {
  return requisitarApi<Record<string, any>>(`/cobranca/restricoes/${id}/${acao}`, { metodo: 'POST', corpo: dados });
}
export function desistirDaRestricao(id: string) {
  return requisitarApi<Record<string, any>>(`/cobranca/restricoes/${id}`, { metodo: 'DELETE' });
}

export type GrupoRestricoes = 'resolver' | 'ativas' | 'encerradas';
export const ROTULO_GRUPO: Record<GrupoRestricoes, string> = { resolver: 'A resolver', ativas: 'Ativas', encerradas: 'Encerradas' };

const ORDEM: Record<EtapaRestricao, number> = { a_retirar: 0, a_aprovar: 1, a_registrar: 2, ativa: 3, dispensada: 4, encerrada: 5 };
export const grupoDa = (e: EtapaRestricao): GrupoRestricoes => (e === 'ativa' ? 'ativas' : e === 'encerrada' || e === 'dispensada' ? 'encerradas' : 'resolver');

/** cada grupo com o mais urgente primeiro: o que tem de sair, pelo prazo; o resto, do mais antigo */
export function agruparRestricoes(lista: Restricao[]): Record<GrupoRestricoes, Restricao[]> {
  const grupos: Record<GrupoRestricoes, Restricao[]> = { resolver: [], ativas: [], encerradas: [] };
  for (const r of lista) grupos[grupoDa(r.etapa)].push(r);
  const dia = (r: Restricao) => r.retirarAte ?? r.pedidaEm;
  for (const g of [grupos.resolver, grupos.ativas]) g.sort((a, b) => ORDEM[a.etapa] - ORDEM[b.etapa] || dia(a).localeCompare(dia(b)) || a.clienteNome.localeCompare(b.clienteNome));
  grupos.encerradas.sort((a, b) => (b.retiradaEm ?? b.pedidaEm).localeCompare(a.retiradaEm ?? a.pedidaEm));
  return grupos;
}

export interface PassoRestricao {
  icone: string;
  nome: string;
  estado: 'feito' | 'atual' | 'falta' | 'parou';
  data: string | null;
  quem: string | null;
}

/** o caminho de cada restrição; a automática não passa pela aprovação daqui */
export function passosDaRestricao(r: Restricao): PassoRestricao[] {
  const recusada = r.situacao === 'recusada';
  const ativa = r.situacao === 'ativa' || r.situacao === 'retirada';
  const parada = recusada || r.etapa === 'dispensada';
  const seguinte = (feito: boolean, vez: boolean): PassoRestricao['estado'] => (feito ? 'feito' : vez && !parada ? 'atual' : 'falta');
  return [
    { icone: 'file-text', nome: 'Pedido', estado: 'feito', data: r.pedidaEm, quem: r.pedidaPor },
    ...(r.automatica
      ? []
      : [
          {
            icone: recusada ? 'x' : 'check',
            nome: recusada ? 'Recusado' : 'Aprovação',
            estado: recusada ? ('parou' as const) : seguinte(Boolean(r.decididaEm), true),
            data: r.decididaEm,
            quem: r.decididaPor,
          },
        ]),
    {
      icone: r.tipo === 'protesto' ? 'gavel' : 'lock',
      nome: ROTULO_RESTRICAO[r.tipo],
      estado: seguinte(ativa, r.situacao === 'aprovada'),
      data: r.ativaEm,
      quem: r.registradaPor,
    },
    { icone: 'check-circle', nome: 'Retirada', estado: seguinte(r.situacao === 'retirada', r.etapa === 'a_retirar'), data: r.retiradaEm, quem: r.retiradaPor },
  ];
}
