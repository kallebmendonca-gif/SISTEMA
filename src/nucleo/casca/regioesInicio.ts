import type { Unidade } from '../tipos';
import type { FilasDoModulo } from './useInicio';

/** os módulos informam a região pelo id, pelo código ou pelo nome */
export function acharRegiao(regiao: string | null | undefined, unidades: Unidade[]): string | null {
  if (!regiao) return null;
  return unidades.find((u) => u.id === regiao || u.codigo === regiao || u.nome === regiao)?.id ?? null;
}

/** o que há a tratar nas regiões aceitas; `null` é o que ainda não tem região */
export function filasDe(modulos: FilasDoModulo[], aceita: (regiaoId: string | null) => boolean, unidades: Unidade[]): FilasDoModulo[] {
  return modulos.flatMap((m) => {
    const filas = m.filas
      .map((f) => ({ ...f, total: f.regioes ? f.regioes.filter((r) => aceita(acharRegiao(r, unidades))).length : aceita(null) ? f.total : 0 }))
      .filter((f) => f.total > 0);
    return filas.length ? [{ ...m, filas, total: filas.reduce((n, f) => n + f.total, 0) }] : [];
  });
}

export const totalDasFilas = (modulos: FilasDoModulo[]) => modulos.reduce((n, m) => n + m.total, 0);

/** "Algodoal / Curuçá / Marapanim" → "Algodoal" */
export const nomeCurto = (nome: string) => nome.split('/')[0].replace(/\(.*$/, '').trim() || nome;
