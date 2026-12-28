import type { EntradaDefeso } from '../tipos';

/** ao mudar o ciclo, o 1º recebimento que era o do ciclo anterior acompanha; o de outro ano fica como está */
export function mudarCiclo(entrada: EntradaDefeso, ciclo: string, periodos: string[]): Partial<EntradaDefeso> {
  if (!entrada.primeiroRecebimento.endsWith(entrada.ciclo) || !entrada.ciclo) return { ciclo };
  const novo = periodos.find((p) => p.endsWith(ciclo));
  return novo ? { ciclo, primeiroRecebimento: novo } : { ciclo };
}
