import type { NotificacaoUrgente } from '../tipos';
import { TIPOS_NOTIFICACAO } from './codigosJudicial';

/** o que há por ler num processo, da mais nova para a mais antiga */
export interface MudancaProcesso {
  processoId: string;
  clienteNome: string;
  numero: string | null;
  advogadoNome: string | null;
  tipoAcaoRotulo: string;
  faseRotulo: string;
  novas: NotificacaoUrgente[];
  intimacoes: number;
}

/** com intimação primeiro, porque dela corre prazo; depois, o que se moveu por último */
export function agruparMudancas(notificacoes: NotificacaoUrgente[]): MudancaProcesso[] {
  const porProcesso = new Map<string, NotificacaoUrgente[]>();
  for (const n of notificacoes) porProcesso.set(n.processoId, [...(porProcesso.get(n.processoId) ?? []), n]);
  return [...porProcesso.values()]
    .map((lista) => {
      const novas = [...lista].sort((a, b) => b.data.localeCompare(a.data));
      const { processoId, clienteNome, numero, advogadoNome, tipoAcaoRotulo, faseRotulo } = novas[0];
      return { processoId, clienteNome, numero, advogadoNome, tipoAcaoRotulo, faseRotulo, novas, intimacoes: novas.filter((n) => n.tipo === 'intimacao').length };
    })
    .sort(
      (a, b) =>
        Number(b.intimacoes > 0) - Number(a.intimacoes > 0) ||
        b.novas[0].data.localeCompare(a.novas[0].data) ||
        a.clienteNome.localeCompare(b.clienteNome, 'pt-BR'),
    );
}

export interface MesMudanca {
  /** AAAA-MM */
  mes: string;
  total: number;
  /** o primeiro mês também soma o que veio antes dele */
  eAntes: boolean;
}

const somarMes = (mes: string, n: number) => {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

/** um por mês, sem pular os vazios, até o mês atual; o que passa de `maximo` meses soma no primeiro */
export function mesesDasMudancas(notificacoes: Array<Pick<NotificacaoUrgente, 'data'>>, hoje: string, maximo = 13): MesMudanca[] {
  if (!notificacoes.length) return [];
  const doMes = notificacoes.map((n) => n.data.slice(0, 7)).sort();
  const ultimo = [hoje.slice(0, 7), doMes[doMes.length - 1]].sort()[1];
  const limite = somarMes(ultimo, 1 - maximo);
  // com poucos meses, a onda ainda precisa de vizinhos
  const primeiro = doMes[0] < limite ? limite : [doMes[0], somarMes(ultimo, -5)].sort()[0];
  const meses: MesMudanca[] = [];
  for (let mes = primeiro; mes <= ultimo; mes = somarMes(mes, 1)) meses.push({ mes, total: 0, eAntes: false });
  for (const m of doMes) meses[Math.max(0, meses.findIndex((x) => x.mes === m))].total += 1;
  meses[0].eAntes = doMes[0] < primeiro;
  return meses;
}

export const noMes = (data: string, m: MesMudanca) => data.slice(0, 7) === m.mes || (m.eAntes && data.slice(0, 7) < m.mes);

/** o título às vezes já começa pelo tipo */
export function tituloSemTipo(n: Pick<NotificacaoUrgente, 'tipo' | 'titulo'>): string {
  const tipo = TIPOS_NOTIFICACAO[n.tipo] ?? '';
  return n.titulo.replace(new RegExp(`^${tipo}\\s*·\\s*`, 'i'), '') || n.titulo;
}
