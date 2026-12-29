/** a sala desenhada: o disco no meio, quem espera em volta e, à direita, o arco */
export interface Lugar {
  x: number;
  y: number;
  r: number;
}
export interface Sala {
  disco: Lugar;
  /** de onde até onde vai o arco, a partir do centro do disco */
  arco: { dentro: number; fora: number };
  /** na ordem recebida; pode vir menos do que se pediu quando não cabe mais ninguém */
  lugares: Lugar[];
}

export const ABERTURA_ARCO = 54;
const FOLGA = 8;
const MARGEM = 6;
const rad = (graus: number) => (graus * Math.PI) / 180;

/** a bolha cresce com a espera, até o limite */
const raioDe = (peso: number, escala: number) => (35 + 27 * Math.sqrt(Math.min(1, Math.max(0, peso)))) * escala;

/**
 * Cada um ocupa o primeiro lugar livre mais perto do disco, do alto à esquerda para baixo: a ordem da volta é a
 * ordem da chamada. Quando não cabe, todos diminuem juntos; no menor tamanho, sobram os últimos.
 */
export function montarSala(largura: number, altura: number, pesos: number[], comArco: boolean): Sala {
  const r = Math.max(96, Math.min(altura * 0.35, largura * 0.21));
  const disco = { x: largura * 0.53, y: altura * 0.47, r };
  const arco = { dentro: r + 14, fora: r + 14 + Math.min(104, Math.max(72, r * 0.44)) };

  const tentar = (escala: number) => {
    const lugares: Lugar[] = [];
    for (const peso of pesos) {
      const lugar = achar(raioDe(peso, escala), lugares);
      if (!lugar) break;
      lugares.push(lugar);
    }
    return lugares;
  };
  const achar = (raio: number, postos: Lugar[]): Lugar | null => {
    const longe = Math.hypot(largura, altura);
    for (let d = r + raio + 14; d < longe; d += 10) {
      for (let g = 232; g >= -112; g -= 3) {
        const x = disco.x + d * Math.cos(rad(g));
        const y = disco.y + d * Math.sin(rad(g));
        if (x - raio < MARGEM || y - raio < MARGEM || x + raio > largura - MARGEM || y + raio > altura - MARGEM) continue;
        if (comArco && Math.abs(g) < ABERTURA_ARCO + 12 && d - raio < arco.fora + FOLGA) continue;
        if (postos.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + raio + FOLGA)) return { x, y, r: raio };
      }
    }
    return null;
  };

  let melhor: Lugar[] = [];
  for (const escala of [1.2, 1.05, 0.95, 0.86]) {
    const lugares = tentar(escala);
    if (lugares.length > melhor.length) melhor = lugares;
    if (lugares.length === pesos.length) break;
  }
  return { disco, arco, lugares: melhor };
}

/** um gomo do arco à direita do disco, com o centro em 0,0; e onde fica o meio dele */
export function gomoArco(indice: number, total: number, dentro: number, fora: number): { caminho: string; meio: { x: number; y: number } } {
  const folga = 3;
  // poucos gomos não se esticam: ficam no meio do arco
  const passo = Math.min(38, (ABERTURA_ARCO * 2) / total);
  const de = (-passo * total) / 2 + indice * passo + folga / 2;
  const ate = de + passo - folga;
  const ponto = (raio: number, g: number) => `${(raio * Math.cos(rad(g))).toFixed(1)} ${(raio * Math.sin(rad(g))).toFixed(1)}`;
  // o traço de 14 arredonda as pontas: a forma fica 7 para dentro
  const [i, f] = [dentro + 7, fora - 7];
  const recuo = (raio: number) => (7 / raio) * (180 / Math.PI);
  const meio = (de + ate) / 2;
  return {
    caminho: `M${ponto(i, de + recuo(i))}L${ponto(f, de + recuo(f))}A${f} ${f} 0 0 1 ${ponto(f, ate - recuo(f))}L${ponto(i, ate - recuo(i))}A${i} ${i} 0 0 0 ${ponto(i, de + recuo(i))}Z`,
    meio: { x: ((dentro + fora) / 2) * Math.cos(rad(meio)), y: ((dentro + fora) / 2) * Math.sin(rad(meio)) },
  };
}
