import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { FormaRecebimento } from './servicoCobrancaApi';

/** as duas formas de registro; o histórico é o que veio da importação, fora do caixa */
export type RegistroRecebido = 'automatico' | 'manual' | 'historico';

export interface Recebido {
  id: string;
  /** nulo: outra receita, que não é parcela de cliente */
  clienteId: string | null;
  clienteNome: string | null;
  descricao: string;
  valor: number;
  pagoEm: string;
  forma: FormaRecebimento | null;
  registro: RegistroRecebido;
  registradoPor: string | null;
  conta: string | null;
  /** pago, com o crédito na conta previsto para este dia */
  creditoEm: string | null;
  /** os lançamentos dele que ainda não têm conta */
  semConta: string[];
}

export interface SomaRecebidos {
  quantos: number;
  valor: number;
}
export interface MesHistorico extends SomaRecebidos {
  /** AAAA-MM */
  mes: string;
}

export interface ListaRecebidos {
  itens: Recebido[];
  total: number;
  pagina: number;
  porPagina: number;
  automatico: SomaRecebidos;
  manual: SomaRecebidos;
  historico: SomaRecebidos & { meses: MesHistorico[] };
  /** onde o pagamento sem conta pode entrar; vazio: não pode escolher */
  contas: Array<{ id: string; rotulo: string }>;
}

export interface FiltroRecebidos {
  /** vazio: automático e manual */
  registro: RegistroRecebido | '';
  /** AAAA-MM; vazio só no histórico: todos os meses */
  mes: string;
  modulo: string;
  regiaoId: string;
  busca: string;
  pagina: number;
}

export async function listarRecebidos(f: FiltroRecebidos): Promise<ListaRecebidos> {
  const q = new URLSearchParams({ pagina: String(f.pagina) });
  if (f.registro) q.set('registro', f.registro);
  if (f.mes) q.set('mes', f.mes);
  if (f.modulo) q.set('modulo', f.modulo);
  if (f.regiaoId) q.set('regiao_id', f.regiaoId);
  if (f.busca.trim()) q.set('busca', f.busca.trim());
  const r = await requisitarApi<Record<string, any>>(`/cobranca/recebidos?${q}`);
  return {
    itens: r.itens.map((x: Record<string, any>) => ({
      id: x.id,
      clienteId: x.cliente_id ?? null,
      clienteNome: x.cliente_nome ?? null,
      descricao: x.descricao,
      valor: x.valor,
      pagoEm: x.pago_em,
      forma: x.forma ?? null,
      registro: x.registro,
      registradoPor: x.registrado_por ?? null,
      conta: x.conta ?? null,
      creditoEm: x.credito_em ?? null,
      semConta: x.sem_conta ?? [],
    })),
    total: r.total,
    pagina: r.pagina,
    porPagina: r.por_pagina,
    automatico: r.automatico,
    manual: r.manual,
    historico: r.historico,
    contas: r.contas ?? [],
  };
}

/** o mês (AAAA-MM) tantos meses depois */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** do primeiro ao último mês com pagamento, sem pular os vazios */
export function mesesSeguidos(meses: MesHistorico[]): MesHistorico[] {
  if (!meses.length) return [];
  const porMes = new Map(meses.map((m) => [m.mes, m]));
  const chaves = [...porMes.keys()].sort();
  const saida: MesHistorico[] = [];
  for (let m = chaves[0]; m <= chaves[chaves.length - 1]; m = somarMeses(m, 1)) saida.push(porMes.get(m) ?? { mes: m, quantos: 0, valor: 0 });
  return saida;
}
