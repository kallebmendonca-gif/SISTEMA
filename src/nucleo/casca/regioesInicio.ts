import type { MetasInicio, Unidade } from '../tipos';
import type { FilasDoModulo } from './useInicio';

/** os módulos informam a região pelo id, pelo código ou pelo nome */
export function acharRegiao(regiao: string | null | undefined, unidades: Unidade[]): string | null {
  if (!regiao) return null;
  return unidades.find((u) => u.id === regiao || u.codigo === regiao || u.nome === regiao)?.id ?? null;
}

/** o que há a tratar só na região; sem região, tudo */
export function filasDaRegiao(modulos: FilasDoModulo[], regiaoId: string | null, unidades: Unidade[]): FilasDoModulo[] {
  if (!regiaoId) return modulos;
  return modulos.flatMap((m) => {
    const filas = m.filas
      .map((f) => ({ ...f, total: (f.regioes ?? []).filter((r) => acharRegiao(r, unidades) === regiaoId).length }))
      .filter((f) => f.total > 0);
    return filas.length ? [{ ...m, filas, total: filas.reduce((n, f) => n + f.total, 0) }] : [];
  });
}

export const totalDasFilas = (modulos: FilasDoModulo[]) => modulos.reduce((n, m) => n + m.total, 0);

export function metaDaRegiao(metas: MetasInicio | null, regiaoId: string, unidades: Unidade[]) {
  return metas?.regioes.find((r) => acharRegiao(r.regiao, unidades) === regiaoId) ?? null;
}

/** "Algodoal / Curuçá / Marapanim" → "Algodoal" */
export const nomeCurto = (nome: string) => nome.split('/')[0].replace(/\(.*$/, '').trim() || nome;
