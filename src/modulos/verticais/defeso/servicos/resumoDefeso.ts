import type { ServicoDefeso, SituacaoDefeso } from '../tipos';

const DIA = 86_400_000;
const LIMITE_SEMANAS = 40;
const ms = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
const iso = (v: number) => new Date(v).toISOString().slice(0, 10);
const segundaDe = (d: string) => ms(d) - ((new Date(ms(d)).getUTCDay() + 6) % 7) * DIA;

/** os deferidos somados semana a semana, do primeiro ao último; num ciclo longo, as semanas mais recentes */
export function deferidosPorSemana(servicos: Array<Pick<ServicoDefeso, 'situacao' | 'deferidoEm'>>): Array<{ semana: string; total: number }> {
  const deferidos = servicos.filter((s) => s.situacao === 'deferido');
  const semanas = deferidos.flatMap((s) => (s.deferidoEm ? [segundaDe(s.deferidoEm)] : [])).sort((a, b) => a - b);
  if (!semanas.length) return [];
  const semData = deferidos.length - semanas.length;
  const pontos: Array<{ semana: string; total: number }> = [];
  for (let s = semanas[0]; s <= semanas[semanas.length - 1]; s += 7 * DIA) {
    pontos.push({ semana: iso(s), total: semData + semanas.filter((x) => x <= s).length });
  }
  return pontos.slice(-LIMITE_SEMANAS);
}

/** as quatro paradas do caminho: preparação, requerimento pronto, análise e resultado */
export const PARADAS = 4;
export const PARADA_DA_SITUACAO: Record<SituacaoDefeso, number> = {
  em_preparacao: 1,
  preparado: 2,
  em_analise: 3,
  notificado: 3,
  deferido: 4,
  indeferido: 4,
};

/** o primeiro lugar do nome, para o arco: "São Miguel / Irituia" → "São Miguel"; "Santa Bárbara (Genipaúba)" → "Santa Bárbara" */
export const nomeCurtoRegiao = (nome: string) => nome.split('/')[0].replace(/\(.*$/, '').trim() || nome;
