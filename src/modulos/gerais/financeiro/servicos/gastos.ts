import type { ParteFlor } from '../../../../design-system';
import type { GastoMes } from '../tipos';

export type CorteGastos = 'grupo' | 'centro';
export const PETALAS = 8;
export const OUTROS = 'outros';
const SEM = 'sem';

const idDe = (g: GastoMes, corte: CorteGastos) => g[corte] ?? SEM;

/** soma os gastos pelo corte, do maior para o menor; empate pelo mês anterior */
export function somarGastos(itens: GastoMes[], corte: CorteGastos): ParteFlor[] {
  const por = new Map<string, ParteFlor>();
  for (const g of itens) {
    const id = idDe(g, corte);
    const p = por.get(id) ?? { id, rotulo: corte === 'grupo' ? g.grupoRotulo : g.centroRotulo, atual: 0, anterior: 0 };
    por.set(id, { ...p, atual: p.atual + g.atual, anterior: p.anterior + g.anterior });
  }
  return [...por.values()].filter((p) => p.atual || p.anterior).sort((a, b) => b.atual - a.atual || b.anterior - a.anterior);
}

/** uma pétala por parte; o que passa do limite fica junto na última */
export function petalasDe(itens: GastoMes[], corte: CorteGastos): ParteFlor[] {
  const partes = somarGastos(itens, corte);
  if (partes.length <= PETALAS) return partes;
  const resto = partes.slice(PETALAS - 1);
  return [...partes.slice(0, PETALAS - 1), { id: OUTROS, rotulo: 'Outros', atual: resto.reduce((s, p) => s + p.atual, 0), anterior: resto.reduce((s, p) => s + p.anterior, 0) }];
}

/** de que se compõe a pétala: o grupo se abre nos centros, o centro nos grupos, e Outros em quem ficou nela */
export function dentroDaPetala(itens: GastoMes[], corte: CorteGastos, id: string): ParteFlor[] {
  if (id === OUTROS) return somarGastos(itens, corte).slice(PETALAS - 1);
  return somarGastos(itens.filter((g) => idDe(g, corte) === id), corte === 'grupo' ? 'centro' : 'grupo');
}

/** a variação em porcentagem inteira; sem mês anterior não há o que comparar */
export const variacao = (atual: number, anterior: number) => (anterior > 0 ? Math.round((atual / anterior - 1) * 100) : null);
