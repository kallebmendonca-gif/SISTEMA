import type { OcorrenciaDp, PessoaDp } from '../tipos';

const DIA = 86_400_000;
const paraIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export interface ForaNoDia {
  pessoa: PessoaDp;
  ocorrencia: OcorrenciaDp;
}

export interface DiaCalendario {
  data: string;
  /** dos meses vizinhos, só para completar a semana */
  vizinho: boolean;
  fora: ForaNoDia[];
  /** quem tem de sair de férias até este dia */
  limites: PessoaDp[];
}

/** AAAA-MM deslocado em meses */
export function somarMeses(mes: string, quantos: number) {
  const [ano, m] = mes.split('-').map(Number);
  return paraIso(Date.UTC(ano, m - 1 + quantos, 1)).slice(0, 7);
}

/** o mês em semanas inteiras, de domingo a sábado: quem está fora em cada dia e os limites que vencem nele */
export function montarMes(mes: string, pessoas: PessoaDp[]): DiaCalendario[] {
  const primeiro = Date.parse(`${mes}-01T00:00:00Z`);
  const ultimo = Date.parse(`${somarMeses(mes, 1)}-01T00:00:00Z`) - DIA;
  const comeco = primeiro - new Date(primeiro).getUTCDay() * DIA;
  const fim = ultimo + (6 - new Date(ultimo).getUTCDay()) * DIA;
  const ativas = pessoas.filter((p) => !p.desligamento);
  const dias: DiaCalendario[] = [];
  for (let ms = comeco; ms <= fim; ms += DIA) {
    const data = paraIso(ms);
    dias.push({
      data,
      vizinho: ms < primeiro || ms > ultimo,
      fora: foraEm(data, ativas),
      limites: ativas.filter((p) => p.ferias && p.ferias.situacao !== 'gozada' && p.ferias.limite === data),
    });
  }
  return dias;
}

function foraEm(data: string, pessoas: PessoaDp[]): ForaNoDia[] {
  return pessoas.flatMap((pessoa) => {
    const ocorrencia = pessoa.ocorrencias.find((o) => o.inicio <= data && data <= o.fim);
    return ocorrencia ? [{ pessoa, ocorrencia }] : [];
  });
}

export type RecorteFerias = 'todas' | 'fora' | 'vencida' | 'a_gozar' | 'em_aquisicao' | 'gozada' | 'desligadas';

/** em que recortes a pessoa entra; a desligada só aparece no dela e no total */
export function noRecorte(p: PessoaDp, recorte: RecorteFerias): boolean {
  if (recorte === 'todas') return true;
  if (recorte === 'desligadas') return Boolean(p.desligamento);
  if (p.desligamento) return false;
  return recorte === 'fora' ? Boolean(p.ausente) : p.ferias?.situacao === recorte;
}

/** primeiro o que pede providência: vencidas, depois o limite mais próximo; desligadas no fim */
export function ordenarPorUrgencia(pessoas: PessoaDp[]): PessoaDp[] {
  const peso = (p: PessoaDp) => (p.desligamento ? 3 : !p.ferias || p.ferias.situacao === 'gozada' ? 2 : p.ferias.situacao === 'vencida' ? 0 : 1);
  return [...pessoas].sort((a, b) => peso(a) - peso(b) || (a.ferias?.limite ?? '').localeCompare(b.ferias?.limite ?? '') || a.nome.localeCompare(b.nome, 'pt-BR'));
}
