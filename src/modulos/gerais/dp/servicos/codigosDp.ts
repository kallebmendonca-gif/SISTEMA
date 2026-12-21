import type { TomSemantico } from '../../../../design-system';
import type { SituacaoFerias, TipoFolha } from '../tipos';

export const TIPOS_FOLHA: Record<TipoFolha, string> = {
  mensal: 'Folha do mês',
  decimo_1: '13º · 1ª parcela',
  decimo_2: '13º · 2ª parcela',
};

export const SITUACAO_FERIAS: Record<SituacaoFerias, { rotulo: string; tom: TomSemantico }> = {
  em_aquisicao: { rotulo: 'Em aquisição', tom: 'neutro' },
  a_gozar: { rotulo: 'A gozar', tom: 'alerta' },
  vencida: { rotulo: 'Vencida', tom: 'perigo' },
  gozada: { rotulo: 'Gozada', tom: 'sucesso' },
};

export const TIPO_OCORRENCIA = { ferias: 'Férias', afastamento: 'Afastamento' } as const;

/** o título de uma folha: "Folha do mês · 06/2027" ou "13º · 1ª parcela · 2027" */
export function tituloFolha(tipo: TipoFolha, mes: string) {
  return tipo === 'mensal' ? `${TIPOS_FOLHA[tipo]} · ${mes.slice(5)}/${mes.slice(0, 4)}` : `${TIPOS_FOLHA[tipo]} · ${mes.slice(0, 4)}`;
}

/** dias corridos entre duas datas ISO, contando as duas */
export function diasEntre(inicio: string, fim: string) {
  return Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86_400_000) + 1;
}
