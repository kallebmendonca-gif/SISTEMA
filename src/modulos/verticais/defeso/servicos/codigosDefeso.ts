import type { TomSemantico } from '../../../../design-system';
import type { SituacaoDefeso, TipoClienteDefeso } from '../tipos';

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
  manutencao: 'Manutenção',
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
