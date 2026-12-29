/** um município de public/mapas: cada anel é x, y, x, y… em milésimos de grau */
export interface Municipio {
  nome: string;
  aneis: number[][];
}

/**
 * Os arquivos guardam o primeiro ponto do anel e, dali em diante, só a diferença para o anterior: um terço do
 * tamanho. `passo` é a unidade, em milésimos de grau.
 */
export function abrirAneis<T extends { aneis: number[][] }>(formas: T[], passo = 1): T[] {
  return formas.map((f) => ({
    ...f,
    aneis: f.aneis.map((a) => {
      const saida = new Array<number>(a.length);
      let x = 0;
      let y = 0;
      for (let i = 0; i < a.length; i += 2) {
        saida[i] = (x += a[i]) * passo;
        saida[i + 1] = (y += a[i + 1]) * passo;
      }
      return saida;
    }),
  }));
}

/** a unidade das malhas de public/mapas/setores */
export const PASSO_SETORES = 0.25;

export const simples = (t: string) =>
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

/** o mapa é visto de cima e um pouco de frente, como sobre uma mesa */
export const INCLINACAO = 0.78;

/** encaixa os limites na área que sobra das margens (topo, direita, base, esquerda) */
export function projetar(l: Limites, largura: number, altura: number, [topo, direita, base, esquerda]: [number, number, number, number]): Projecao {
  const w = Math.max(1, largura - direita - esquerda);
  const h = Math.max(1, altura - topo - base);
  const k = Math.min(w / (l.x1 - l.x0 || 1), h / ((l.y1 - l.y0 || 1) * INCLINACAO));
  const ox = esquerda + (w - (l.x1 - l.x0) * k) / 2;
  const oy = topo + (h - (l.y1 - l.y0) * k * INCLINACAO) / 2;
  return (x, y) => [ox + (x - l.x0) * k, oy + (l.y1 - y) * k * INCLINACAO];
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

/** "MA - ALCÂNTARA" → a sigla do estado e o município, sem acento */
export function lerLocalidade(nome: string): { uf: string; municipio: string } | null {
  const m = /^\s*([A-Z]{2})\s*-\s*(.+)$/.exec(nome);
  return m ? { uf: m[1], municipio: simples(m[2]) } : null;
}

export const mesmoLugar = (a: string, b: string) => simples(a) === simples(b);

/** quanto ampliar e deslocar um desenho feito em `de` para ele cair em cima do feito em `para` */
export function aproximacao(de: Projecao, para: Projecao): { x: number; y: number; escala: number } {
  const [a0, b0] = de(0, 0);
  const [a1] = de(1000, 0);
  const [c0, d0] = para(0, 0);
  const [c1] = para(1000, 0);
  const escala = (c1 - c0) / (a1 - a0);
  return { x: c0 - a0 * escala, y: d0 - b0 * escala, escala };
}

/** um setor censitário: `l` são os lugares (bairro, vila, comunidade) a que ele pertence */
export interface Setor {
  u: number;
  l: number[];
  aneis: number[][];
}

/** a malha de um município, de public/mapas/setores */
export interface Malha {
  nome: string;
  lugares: string[];
  setores: Setor[];
  /** de public/mapas/lugares: completam os nomes que a malha não tem */
  pontos?: PontoLugar[];
}

/** um lugar conhecido por um ponto; sem x e y quando o mesmo nome está espalhado pelo município */
export interface PontoLugar {
  nome: string;
  x: number | null;
  y: number | null;
  /** veio do OpenStreetMap, que precisa ser citado onde aparece */
  osm?: boolean;
}

/** "São Domingos do Capim" → sao-domingos-do-capim */
export const nomeDeArquivo = (nome: string) =>
  simples(nome)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const LIGACOES = /\b(comunidade|comun|quilombola|vilarejo|vila|ilha|povoado|bairro|residencial|distrito|de|do|da|dos|das)\b/g;
export const essencia = (t: string) =>
  simples(t)
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(LIGACOES, ' ')
    .replace(/th/g, 't')
    .replace(/\s+/g, ' ')
    .trim();

/** uma letra trocada, a mais ou a menos */
export function quaseIgual(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 8) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const resto = (t: string, de: number) => t.slice(de);
  return a.length === b.length ? resto(a, i + 1) === resto(b, i + 1) : a.length > b.length ? resto(a, i + 1) === resto(b, i) : resto(a, i) === resto(b, i + 1);
}

export interface LugarAchado {
  nome: string;
  municipio: string;
  setores: Setor[];
  /** onde ele fica, quando quem o conhece não é a malha */
  ponto?: [number, number];
  osm?: boolean;
}

const dentroDe = (x: number, y: number, aneis: number[][]) => {
  let dentro = false;
  for (const a of aneis)
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2)
      if (a[i + 1] > y !== a[j + 1] > y && x < ((a[j] - a[i]) * (y - a[i + 1])) / (a[j + 1] - a[i + 1]) + a[i]) dentro = !dentro;
  return dentro;
};

/** cerca de 3 km, em milésimos de grau: dois pontos de mesmo nome a menos que isso são o mesmo lugar */
const PERTO = 27;

/** o lugar entre os pontos de uma região: o nome igual ou, sem ele, o de uma letra diferente */
function acharPonto(chave: string, malhas: Malha[]): LugarAchado | null {
  const todos = malhas.flatMap((m) => (m.pontos ?? []).map((p) => ({ m, p, e: essencia(p.nome) })));
  const iguais = todos.filter((t) => t.e === chave);
  const achados = iguais.length ? iguais : todos.filter((t) => quaseIgual(t.e, chave));
  const a = achados[0];
  if (!a) return null;
  const { x, y } = a.p;
  if (x === null || y === null || achados.some((o) => o.m !== a.m || o.p.x === null || o.p.y === null || Math.hypot(o.p.x - x, o.p.y - y) > PERTO)) return null;
  return { nome: a.p.nome, municipio: a.m.nome, setores: a.m.setores.filter((s) => dentroDe(x, y, s.aneis)), ponto: [x, y], osm: a.p.osm };
}

/**
 * Onde fica a localidade do cadastro dentro da malha. Na dúvida entre dois lugares, nenhum: um ponto no
 * lugar errado é pior que a localidade sem ponto.
 */
export function acharLugar(localidade: string, malhas: Malha[]): LugarAchado | null {
  const lida = lerLocalidade(localidade);
  // "PA - TRACUATEUA" é outro município: só vale se for um dos que estão no mapa
  const chave = essencia(lida ? lida.municipio : localidade.split(' - ')[0]);
  if (!chave) return null;
  const sede = malhas.find((m) => essencia(m.nome) === chave);
  if (sede) {
    const urbanos = sede.setores.filter((s) => s.u && (s.l.length === 0 || s.l.some((i) => mesmoLugar(sede.lugares[i], sede.nome))));
    return { nome: sede.nome, municipio: sede.nome, setores: urbanos.length ? urbanos : sede.setores };
  }
  if (lida) return null;
  const todos = malhas.flatMap((m) => m.lugares.map((nome, i) => ({ m, nome, i, e: essencia(nome) })));
  const unico = (r: typeof todos) => (r.length === 1 ? r[0] : null);
  const iguais = todos.filter((t) => t.e === chave);
  if (!iguais.length) {
    const ponto = acharPonto(chave, malhas);
    if (ponto) return ponto;
  }
  const a = iguais.length ? unico(iguais) : (unico(todos.filter((t) => quaseIgual(t.e, chave))) ?? unico(chave.length > 4 ? todos.filter((t) => t.e.startsWith(`${chave} `)) : []));
  if (!a) return null;
  const setores = a.m.setores.filter((s) => s.l.includes(a.i));
  // o distrito cobre muita área rural; a vila é a parte urbana dele
  const urbanos = setores.filter((s) => s.u);
  return { nome: a.nome, municipio: a.m.nome, setores: urbanos.length ? urbanos : setores };
}

/** onde pôr a luz do lugar */
export const pontoDoLugar = (l: LugarAchado): [number, number] => l.ponto ?? meioDoLugar(l.setores);

/** o meio do lugar, sempre dentro de um dos seus setores */
export function meioDoLugar(setores: Setor[]): [number, number] {
  const centros = setores.map((s) => centroDe([{ nome: '', aneis: s.aneis }]));
  const mx = centros.reduce((n, c) => n + c[0], 0) / centros.length;
  const my = centros.reduce((n, c) => n + c[1], 0) / centros.length;
  return centros.reduce((a, b) => ((a[0] - mx) ** 2 + (a[1] - my) ** 2 <= (b[0] - mx) ** 2 + (b[1] - my) ** 2 ? a : b));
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
