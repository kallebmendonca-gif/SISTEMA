/** gênero do nome do item, para "ativo/ativa" */
export type GeneroItem = 'm' | 'f';

export function contarAtivos(itens: ReadonlyArray<{ ativo: boolean }>): number {
  return itens.filter((i) => i.ativo).length;
}

export function formatarContagemAtivos(total: number, genero: GeneroItem): string {
  const palavra = genero === 'm' ? 'ativo' : 'ativa';
  return total === 1 ? `1 ${palavra}` : `${total} ${palavra}s`;
}

/** ativos primeiro, inativos no fim (a ordem entre eles fica) */
export function ordenarInativosNoFim<T extends { ativo: boolean }>(itens: T[]): T[] {
  return [...itens.filter((i) => i.ativo), ...itens.filter((i) => !i.ativo)];
}
