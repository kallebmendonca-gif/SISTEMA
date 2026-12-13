import type { TomSemantico } from '../../../../design-system';
import type { PortariaDefeso } from '../../../../nucleo/tipos';
import type { FormaPagamento, SituacaoDefeso, SituacaoParcela, TipoClienteDefeso } from '../tipos';

/** a ordem é a do caminho do cliente no ciclo */
export const SITUACOES_DEFESO: Record<SituacaoDefeso, { rotulo: string; tom: TomSemantico }> = {
  em_preparacao: { rotulo: 'Em preparação', tom: 'neutro' },
  preparado: { rotulo: 'Preparado', tom: 'info' },
  em_analise: { rotulo: 'Em análise', tom: 'info' },
  notificado: { rotulo: 'Notificado', tom: 'alerta' },
  deferido: { rotulo: 'Deferido', tom: 'sucesso' },
  indeferido: { rotulo: 'Indeferido', tom: 'perigo' },
};

export const ORDEM_SITUACOES = Object.keys(SITUACOES_DEFESO) as SituacaoDefeso[];

export const ROTULO_TIPO_CLIENTE: Record<TipoClienteDefeso, string> = {
  metade: 'Metade',
  manutencao: 'Aditivo/Manutenção',
};

/** a notificação venceu? (prazo em AAAA-MM-DD, comparado com a data de hoje) */
export function notificacaoVencida(prazo: string | null, hoje = new Date()): boolean {
  if (!prazo) return false;
  const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  return prazo < dia;
}

/** o que falta para o cliente em preparação ficar preparado */
export function pendenciasPreparacao(s: { situacao: SituacaoDefeso; reap: boolean; gps: boolean }): string[] {
  if (s.situacao !== 'em_preparacao') return [];
  return [...(s.reap ? [] : ['REAP']), ...(s.gps ? [] : ['GPS'])];
}

export const ROTULO_AGUA: Record<PortariaDefeso['agua'], string> = { doce: 'Água Doce', salgada: 'Água Salgada' };

export const rotuloPortaria = (p: Pick<PortariaDefeso, 'numero' | 'agua'>) => `${p.numero} - ${ROTULO_AGUA[p.agua]}`;

const mmdd = (d: string) => d.slice(3, 5) + d.slice(0, 2);

/** o fim cai antes do início no calendário: o defeso atravessa o ano e se conta em biênio */
export function portariaBienio(p: Pick<PortariaDefeso, 'inicio' | 'fim'>): boolean {
  return !!p.inicio && !!p.fim && mmdd(p.fim) < mmdd(p.inicio);
}

/** um ano digitado vira o período no formato da portaria: 2028 → "2028" ou "2028-2029" */
export function periodoDoAno(p: Pick<PortariaDefeso, 'inicio' | 'fim'>, ano: number): string {
  return portariaBienio(p) ? `${ano}-${ano + 1}` : String(ano);
}

/** "1502" ou "15/2" → "15/02"; o que não for dia/mês válido volta null */
export function normalizarDiaMes(v: string): string | null {
  const m = /^(\d{1,2})\/?(\d{2})$/.exec(v.trim()) ?? /^(\d{1,2})\/(\d{1,2})$/.exec(v.trim());
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
  if (!max || dia < 1 || dia > max) return null;
  return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`;
}

export type SituacaoRgp = 'ativo' | 'suspenso' | 'cancelado' | 'rascunho' | 'sem_registro';
export type TipoRgp = 'recadastramento' | 'protocolo' | 'inicial';

export const ROTULO_SITUACAO_RGP: Record<SituacaoRgp, string> = {
  ativo: 'Ativo',
  suspenso: 'Suspenso',
  cancelado: 'Cancelado',
  rascunho: 'Em rascunho',
  sem_registro: 'Sem registro',
};

export const TOM_SITUACAO_RGP: Record<SituacaoRgp, TomSemantico> = {
  ativo: 'sucesso',
  suspenso: 'perigo',
  cancelado: 'perigo',
  rascunho: 'alerta',
  sem_registro: 'alerta',
};

export const ROTULO_TIPO_RGP: Record<TipoRgp, string> = {
  recadastramento: 'Recadastramento',
  protocolo: 'Protocolo',
  inicial: 'Inicial',
};

/** o RGP como a API recebe: ativo e em rascunho levam tipo e data */
export interface DadosRgp {
  situacao: SituacaoRgp | '';
  tipo: TipoRgp | '';
  data: string;
}

export const RGP_VAZIO: DadosRgp = { situacao: '', tipo: '', data: '' };

export const rgpPedeTipoEData = (s: SituacaoRgp | '') => s === 'ativo' || s === 'rascunho';

/** o que falta preencher, com as chaves de erro da API */
export function faltasRgp(r: DadosRgp): Record<string, string> {
  const f: Record<string, string> = {};
  if (!r.situacao) f['rgp.situacao'] = 'Escolha a situação do RGP.';
  else if (rgpPedeTipoEData(r.situacao)) {
    if (!r.tipo) f['rgp.tipo'] = 'Escolha o tipo.';
    if (!r.data) f['rgp.data'] = r.situacao === 'ativo' ? 'Informe a data do RGP.' : 'Informe a data da solicitação.';
  }
  return f;
}

export function corpoRgp(r: DadosRgp) {
  return rgpPedeTipoEData(r.situacao) ? { situacao: r.situacao, tipo: r.tipo, data: r.data } : { situacao: r.situacao };
}

export const ROTULO_SITUACAO_PARCELA: Record<SituacaoParcela, string> = {
  aguardando: 'Aguardando',
  a_vencer: 'A vencer',
  atrasada: 'Atrasada',
  paga: 'Paga',
};

export const TOM_SITUACAO_PARCELA: Record<SituacaoParcela, TomSemantico> = {
  aguardando: 'neutro',
  a_vencer: 'alerta',
  atrasada: 'perigo',
  paga: 'sucesso',
};

export const ROTULO_FORMA_PAGAMENTO: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  boleto: 'Boleto',
};

/** a etapa só mostra o que ela pede e o que veio antes */
export const ETAPA_PEDE: Record<SituacaoDefeso, Array<'requerimento' | 'notificacao' | 'deferimento' | 'motivo'>> = {
  em_preparacao: [],
  preparado: [],
  em_analise: ['requerimento'],
  notificado: ['requerimento', 'notificacao'],
  deferido: ['requerimento', 'deferimento'],
  indeferido: ['requerimento', 'motivo'],
};
