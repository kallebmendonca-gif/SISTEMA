/**
 * Alfabeto de traço único (A–Z) para animar letras desenhando o contorno.
 * Cada letra cabe numa caixa de LARGURA_LETRA × ALTURA_LETRA; os traços são caminhos SVG abertos.
 */
export const LARGURA_LETRA = 40;
export const ALTURA_LETRA = 56;

export const TRACOS_LETRAS: Record<string, string[]> = {
  A: ['M0 56 L20 0 L40 56', 'M7 36 H33'],
  B: ['M0 56 V0 H22 A13 13 0 0 1 22 26 H0', 'M22 26 A15 15 0 0 1 22 56 H0'],
  C: ['M38 10 A22 28 0 1 0 38 46'],
  D: ['M0 0 V56 H14 A26 28 0 0 0 14 0 Z'],
  E: ['M40 0 H0 V56 H40', 'M0 28 H30'],
  F: ['M40 0 H0 V56', 'M0 28 H30'],
  G: ['M38 10 A22 28 0 1 0 40 40 V30 H24'],
  H: ['M0 0 V56', 'M40 0 V56', 'M0 28 H40'],
  I: ['M8 0 H32', 'M20 0 V56', 'M8 56 H32'],
  J: ['M40 0 V38 A18 18 0 0 1 4 38'],
  K: ['M0 0 V56', 'M38 0 L0 34', 'M14 22 L40 56'],
  L: ['M0 0 V56 H38'],
  M: ['M0 56 V0 L20 34 L40 0 V56'],
  N: ['M0 56 V0 L40 56 V0'],
  O: ['M20 0 A20 28 0 1 0 20 56 A20 28 0 1 0 20 0'],
  P: ['M0 56 V0 H22 A14 14 0 0 1 22 28 H0'],
  Q: ['M20 0 A20 28 0 1 0 20 56 A20 28 0 1 0 20 0', 'M24 40 L40 58'],
  R: ['M0 56 V0 H22 A14 14 0 0 1 22 28 H0', 'M20 28 L40 56'],
  S: ['M37 10 A18 14 0 1 0 20 28 A19 14 0 1 1 3 46'],
  T: ['M0 0 H40', 'M20 0 V56'],
  U: ['M0 0 V36 A20 20 0 0 0 40 36 V0'],
  V: ['M0 0 L20 56 L40 0'],
  W: ['M0 0 L10 56 L20 18 L30 56 L40 0'],
  X: ['M0 0 L40 56', 'M40 0 L0 56'],
  Y: ['M0 0 L20 28 L40 0', 'M20 28 V56'],
  Z: ['M0 0 H40 L0 56 H40'],
};

/** só as letras que o alfabeto desenha, sem acento, em maiúsculas */
export function letrasDesenhaveis(texto: string): string[] {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .split('')
    .filter((l) => l in TRACOS_LETRAS);
}
