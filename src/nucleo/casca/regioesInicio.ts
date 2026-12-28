import type { Unidade } from '../tipos';

/** os módulos informam a região pelo id, pelo código ou pelo nome */
export function acharRegiao(regiao: string | null | undefined, unidades: Unidade[]): Unidade | null {
  if (!regiao) return null;
  return unidades.find((u) => u.id === regiao || u.codigo === regiao || u.nome === regiao) ?? null;
}

/** "Algodoal / Curuçá / Marapanim" → "Algodoal" */
export const nomeCurto = (nome: string) => nome.split('/')[0].replace(/\(.*$/, '').trim() || nome;
