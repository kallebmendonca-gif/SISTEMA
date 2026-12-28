/** um município de public/mapas: cada anel é x, y, x, y… em milésimos de grau */
export interface Municipio {
  nome: string;
  aneis: number[][];
}

const simples = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/**
 * Os municípios que o nome da região cita ("São Miguel / Irituia"): pelo nome inteiro ou, quando só um
 * município começa assim, pelo começo ("São Miguel" → São Miguel do Guamá).
 */
export function municipiosDaRegiao<T extends { nome: string }>(regiao: string, municipios: T[]): T[] {
  const achados = regiao
    .replace(/\(.*?\)/g, '')
    .split('/')
    .map((p) => simples(p.replace(/^\s*[A-Z]{2}\s*-\s*/, '')))
    .filter(Boolean)
    .flatMap((parte) => {
      const igual = municipios.filter((m) => simples(m.nome) === parte);
      if (igual.length) return igual;
      const comeca = municipios.filter((m) => simples(m.nome).startsWith(`${parte} `));
      return comeca.length === 1 ? comeca : [];
    });
  return [...new Set(achados)];
}

export interface Limites {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function limitesDe(municipios: Municipio[]): Limites | null {
  const l = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const m of municipios)
    for (const a of m.aneis)
      for (let i = 0; i < a.length; i += 2) {
        l.x0 = Math.min(l.x0, a[i]);
        l.x1 = Math.max(l.x1, a[i]);
        l.y0 = Math.min(l.y0, a[i + 1]);
        l.y1 = Math.max(l.y1, a[i + 1]);
      }
  return l.x0 === Infinity ? null : l;
}

export type Projecao = (x: number, y: number) => [number, number];

/** encaixa os limites na área que sobra das margens (topo, direita, base, esquerda) */
export function projetar(l: Limites, largura: number, altura: number, [topo, direita, base, esquerda]: [number, number, number, number]): Projecao {
  const w = Math.max(1, largura - direita - esquerda);
  const h = Math.max(1, altura - topo - base);
  const k = Math.min(w / (l.x1 - l.x0 || 1), h / (l.y1 - l.y0 || 1));
  const ox = esquerda + (w - (l.x1 - l.x0) * k) / 2;
  const oy = topo + (h - (l.y1 - l.y0) * k) / 2;
  return (x, y) => [ox + (x - l.x0) * k, oy + (l.y1 - y) * k];
}

export const tracado = (municipios: Municipio[], p: Projecao) =>
  municipios
    .flatMap((m) => m.aneis)
    .map((a) => {
      let d = '';
      for (let i = 0; i < a.length; i += 2) {
        const [x, y] = p(a[i], a[i + 1]);
        d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      return `${d}Z`;
    })
    .join('');

/** o centro do maior anel */
export function centroDe(municipios: Municipio[]): [number, number] {
  let melhor: [number, number] = [0, 0];
  let maior = 0;
  for (const a of municipios.flatMap((m) => m.aneis)) {
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < a.length; i += 2) {
      const j = (i + 2) % a.length;
      const f = a[i] * a[j + 1] - a[j] * a[i + 1];
      area += f;
      cx += (a[i] + a[j]) * f;
      cy += (a[i + 1] + a[j + 1]) * f;
    }
    if (Math.abs(area) > maior) {
      maior = Math.abs(area);
      melhor = [cx / (3 * area), cy / (3 * area)];
    }
  }
  return melhor;
}

export interface Etiqueta {
  id: string;
  /** o ponto da base */
  x: number;
  y: number;
  largura: number;
}

/** põe cada etiqueta perto da sua base, sem uma cobrir a outra nem o ponto de outra base */
export function arrumarEtiquetas(etiquetas: Etiqueta[], largura: number, alturaEtiqueta = 30): Map<string, { x: number; y: number }> {
  const postas: Array<{ x: number; y: number; l: number }> = [];
  const saida = new Map<string, { x: number; y: number }>();
  for (const e of [...etiquetas].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const meio = e.largura / 2;
    let melhor = { x: e.x, y: e.y - 34, custo: Infinity };
    for (let dy = 34; dy <= 220; dy += 6)
      for (let dx = -160; dx <= 160; dx += 16) {
        const x = Math.min(largura - meio - 8, Math.max(meio + 8, e.x + dx));
        const y = e.y - dy;
        if (y < alturaEtiqueta) continue;
        const cobre =
          postas.some((p) => Math.abs(p.x - x) < (p.l + e.largura) / 2 + 6 && Math.abs(p.y - y) < alturaEtiqueta + 5) ||
          etiquetas.some((o) => o.id !== e.id && Math.abs(o.x - x) < meio + 6 && Math.abs(o.y - y) < alturaEtiqueta / 2 + 6);
        const custo = dy + Math.abs(x - e.x) * 0.9;
        if (!cobre && custo < melhor.custo) melhor = { x, y, custo };
      }
    postas.push({ x: melhor.x, y: melhor.y, l: e.largura });
    saida.set(e.id, { x: melhor.x, y: melhor.y });
  }
  return saida;
}
