/** a primeira letra do primeiro e do último nome */
export function iniciais(nome: string): string {
  const partes = nome.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}
