import { essencia, quaseIgual, simples } from './mapa';
import type { PontoLugar } from './mapa';

/** public/mapas/lugares: do IBGE (nome, x, y, endereços; sem x e y quando o nome está espalhado) e do OpenStreetMap */
export interface ArquivoLugares {
  ibge: Array<[string, number | null, number | null, number]>;
  osm: Array<[string, number, number]>;
}

/** public/mapas/enderecos: cada lugar aponta para os CEP e as ruas dele, do mais usado ao menos */
export interface ArquivoEnderecos {
  ceps: string[];
  ruas: string[];
  lugares: Array<[string, number[], number[]]>;
}

export function pontosDe(a: ArquivoLugares): PontoLugar[] {
  return [
    ...a.ibge.map(([nome, x, y]) => ({ nome, x, y })),
    ...a.osm.map(([nome, x, y]) => ({ nome, x, y, osm: true })),
  ];
}

/** as letras digitadas estão no começo de alguma palavra do nome */
const contem = (nome: string, termo: string) => ` ${simples(nome)}`.includes(` ${simples(termo)}`);

/**
 * Lugares do município que a lista do escritório ainda não tem. O mesmo lugar escrito de dois jeitos
 * aparece uma vez, com o nome de mais endereços.
 */
export function sugerirLugares(termo: string, fontes: Array<{ municipio: string; lugares: ArquivoLugares }>, jaTem: string[], quantos = 6) {
  if (simples(termo).length < 2) return [];
  const vistos = new Set(jaTem.map(essencia));
  const saida: Array<{ nome: string; municipio: string; peso: number }> = [];
  for (const { municipio, lugares } of fontes) {
    const aqui = new Set<string>();
    for (const [nome, peso] of [...lugares.ibge.map((l) => [l[0], l[3]] as const), ...lugares.osm.map((l) => [l[0], 0] as const)]) {
      const e = essencia(nome);
      if (!e || vistos.has(e) || aqui.has(e) || !contem(nome, termo)) continue;
      aqui.add(e);
      saida.push({ nome: nome.toLocaleUpperCase('pt-BR'), municipio, peso });
    }
  }
  return saida.sort((a, b) => b.peso - a.peso || a.nome.localeCompare(b.nome)).slice(0, quantos);
}

/** a localidade da lista que parece ser a digitada: "VILA DO TREME" e TREME, ou uma letra trocada */
export function parecidas<T extends { nome: string }>(termo: string, lista: T[]): T[] {
  const e = essencia(termo);
  return e.length < 4 ? [] : lista.filter((l) => essencia(l.nome) === e || quaseIgual(essencia(l.nome), e));
}

const doLugar = (a: ArquivoEnderecos, nome?: string) => {
  const e = essencia(nome ?? '');
  return e ? a.lugares.filter((l) => essencia(l[0]) === e) : [];
};

/** os lugares do endereço: o bairro, se for conhecido; se não, a localidade */
export function lugaresDoEndereco(a: ArquivoEnderecos, bairro?: string, localidade?: string) {
  const doBairro = doLugar(a, bairro);
  return doBairro.length ? doBairro : doLugar(a, localidade);
}

export function sugerirCeps(a: ArquivoEnderecos, bairro?: string, localidade?: string): string[] {
  return [...new Set(lugaresDoEndereco(a, bairro, localidade).flatMap((l) => l[1].map((i) => a.ceps[i])))];
}

/** as ruas do lugar antes; sem lugar conhecido, as do município, a partir de duas letras */
export function sugerirRuas(a: ArquivoEnderecos, termo: string, bairro?: string, localidade?: string, quantas = 8): string[] {
  const lugares = lugaresDoEndereco(a, bairro, localidade);
  const texto = simples(termo);
  if (!lugares.length && texto.length < 2) return [];
  const perto = [...new Set(lugares.flatMap((l) => l[2]))].map((i) => a.ruas[i]);
  const todas = texto.length < 2 ? perto : [...new Set([...perto, ...a.ruas])].filter((r) => contem(r, termo));
  return todas.filter((r) => simples(r) !== texto).slice(0, quantas);
}

export function sugerirBairros(a: ArquivoEnderecos, termo: string, localidade?: string, quantos = 8): string[] {
  const texto = simples(termo);
  const nomes = [...(localidade ? [localidade] : []), ...(texto.length < 2 ? [] : a.lugares.map((l) => l[0]))].map((n) => n.toLocaleUpperCase('pt-BR'));
  return [...new Set(nomes)].filter((n) => simples(n) !== texto && (!texto || contem(n, termo))).slice(0, quantos);
}
