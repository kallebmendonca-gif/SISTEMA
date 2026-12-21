import type { TomSemantico } from '../../../../design-system';
import type { EncargoDp, SituacaoFerias, TipoFolha } from '../tipos';

export const TIPOS_FOLHA: Record<TipoFolha, string> = {
  mensal: 'Folha do mês',
  decimo_1: '13º · 1ª parcela',
  decimo_2: '13º · 2ª parcela',
};

/** as guias dos encargos e o mês de onde o vencimento conta */
export const ENCARGOS: Record<EncargoDp, { rotulo: string; base: string }> = {
  inss: { rotulo: 'INSS', base: 'da folha' },
  inssDecimo: { rotulo: 'INSS do 13º', base: 'da folha' },
  irrf: { rotulo: 'IRRF', base: 'do pagamento' },
  fgts: { rotulo: 'FGTS', base: 'da folha' },
};

/** "mês da folha", "mês seguinte ao do pagamento", "2 meses após o da folha" */
export function mesDoVencimento(encargo: EncargoDp, meses: number) {
  const { base } = ENCARGOS[encargo];
  if (meses === 0) return `mês ${base}`;
  return meses === 1 ? `mês seguinte ao ${base}` : `${meses} meses após o ${base}`;
}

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
