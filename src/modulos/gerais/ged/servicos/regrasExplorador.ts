import type { PastaExplorador } from '../tipos';
import { combina, nomeArquivo, semAcento, tipoArquivo } from './regrasGed';

export type Categoria = 'imagem' | 'pdf' | 'video' | 'outro';
export const CATEGORIAS: Record<Categoria, { rotulo: string; icone: string }> = {
  imagem: { rotulo: 'Fotos', icone: 'image' },
  pdf: { rotulo: 'PDF', icone: 'file-text' },
  video: { rotulo: 'Vídeos', icone: 'video' },
  outro: { rotulo: 'Outros', icone: 'file' },
};
export function categoriaDe(caminho: string): Categoria {
  const t = tipoArquivo(caminho);
  return t.startsWith('image/') ? 'imagem' : t.startsWith('video/') ? 'video' : t === 'application/pdf' ? 'pdf' : 'outro';
}

export interface Resumo {
  arquivos: number;
  tamanho: number;
  modificado: string;
}
export interface ItemArquivo {
  especie: 'arquivo';
  id: string;
  pasta: PastaExplorador;
  caminho: string;
  nome: string;
  tamanho: number;
  modificado: string;
  categoria: Categoria;
}
export type ItemPasta = Resumo & { especie: 'cliente' | 'subpasta'; id: string; nome: string; pasta: PastaExplorador };
export type Item = ItemArquivo | ItemPasta;

export function resumir(lista: Array<Pick<ItemArquivo, 'tamanho' | 'modificado'>>): Resumo {
  return lista.reduce<Resumo>((r, a) => ({ arquivos: r.arquivos + 1, tamanho: r.tamanho + a.tamanho, modificado: a.modificado > r.modificado ? a.modificado : r.modificado }), {
    arquivos: 0,
    tamanho: 0,
    modificado: '',
  });
}

export const arquivosDe = (pastas: PastaExplorador[]): ItemArquivo[] =>
  pastas.flatMap((pasta) =>
    pasta.arquivos.map(([caminho, tamanho, modificado]) => ({
      especie: 'arquivo' as const, id: `${pasta.cliente_id}|${caminho}`, pasta, caminho, nome: nomeArquivo(caminho), tamanho, modificado, categoria: categoriaDe(caminho),
    })),
  );

export interface RegiaoExplorador extends Resumo {
  id: string;
  nome: string;
  pastas: number;
}
export function regioesDe(pastas: PastaExplorador[]): RegiaoExplorador[] {
  const por = new Map<string, PastaExplorador[]>();
  for (const p of pastas) por.set(p.regiao_id, [...(por.get(p.regiao_id) ?? []), p]);
  return [...por].map(([id, l]) => ({ id, nome: l[0].regiao_nome, pastas: l.length, ...resumir(arquivosDe(l)) })).sort((a, b) => b.pastas - a.pastas || a.nome.localeCompare(b.nome));
}

export interface Lugar {
  regiao: string;
  cliente: string;
  subpasta: string;
}
/** as pastas do lugar aberto e os arquivos que estão nelas, em qualquer nível */
export function noLugar(pastas: PastaExplorador[], l: Lugar) {
  const dentro = pastas.filter((p) => (l.cliente ? p.cliente_id === l.cliente : !l.regiao || p.regiao_id === l.regiao));
  const arquivos = arquivosDe(dentro).filter((a) => !l.subpasta || a.caminho.startsWith(`${l.subpasta}/`));
  return { pastas: dentro, arquivos };
}

const RECENTES = 60;
/**
 * O que a lista mostra: na raiz, o que mudou por último; na região, as pastas dos clientes; na pasta, o que está nela.
 * Com busca ou tipo de arquivo, procura em tudo o que está dentro do lugar aberto.
 */
export function itensDoLugar(pastas: PastaExplorador[], l: Lugar, busca: string, categoria: Categoria | ''): Item[] {
  const { pastas: dentro, arquivos } = noLugar(pastas, l);
  const cliente = (p: PastaExplorador): ItemPasta => ({ especie: 'cliente', id: p.cliente_id, nome: p.nome, pasta: p, ...resumir(arquivosDe([p])) });
  const termo = semAcento(busca.trim());
  if (termo || categoria) {
    const achados = arquivos.filter((a) => (!categoria || a.categoria === categoria) && (!termo || semAcento(a.nome).includes(termo) || (!l.cliente && combina(a.pasta, busca) && Boolean(categoria))));
    return [...(termo && !categoria && !l.cliente ? dentro.filter((p) => combina(p, busca)).map(cliente) : []), ...achados];
  }
  if (l.cliente) {
    const prefixo = l.subpasta ? `${l.subpasta}/` : '';
    const subs = new Map<string, ItemArquivo[]>();
    const soltos: ItemArquivo[] = [];
    for (const a of arquivos) {
      const resto = a.caminho.slice(prefixo.length);
      const corte = resto.indexOf('/');
      if (corte < 0) soltos.push(a);
      else subs.set(resto.slice(0, corte), [...(subs.get(resto.slice(0, corte)) ?? []), a]);
    }
    return [...[...subs].map(([nome, lista]): ItemPasta => ({ especie: 'subpasta', id: prefixo + nome, nome, pasta: lista[0].pasta, ...resumir(lista) })), ...soltos];
  }
  if (l.regiao) return dentro.map(cliente);
  return [...arquivos].sort((a, b) => b.modificado.localeCompare(a.modificado)).slice(0, RECENTES);
}

export type Ordem = 'nome' | 'tamanho' | 'modificado';
/** pastas antes dos arquivos, como no Explorador do Windows */
export function ordenar(itens: Item[], ordem: Ordem, inverso: boolean): Item[] {
  const compara = (a: Item, b: Item) =>
    (ordem === 'tamanho' ? a.tamanho - b.tamanho : ordem === 'modificado' ? a.modificado.localeCompare(b.modificado) : a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })) * (inverso ? -1 : 1);
  return [...itens].sort((a, b) => Number(a.especie === 'arquivo') - Number(b.especie === 'arquivo') || compara(a, b) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface Circulo {
  categoria: Categoria;
  arquivos: number;
  tamanho: number;
  x: number;
  y: number;
  r: number;
}
/** o espaço por tipo, em círculos que se encostam: a área é o tamanho */
export function circulos(arquivos: ItemArquivo[]): Circulo[] {
  const partes = (Object.keys(CATEGORIAS) as Categoria[])
    .map((categoria) => ({ categoria, ...resumir(arquivos.filter((a) => a.categoria === categoria)) }))
    .filter((p) => p.arquivos)
    .sort((a, b) => b.tamanho - a.tamanho);
  const maior = partes[0]?.tamanho || 1;
  const R = 50;
  const ANGULOS = [0, 205, 95, 150];
  return partes.map((p, i) => {
    const r = Math.max(9, R * Math.sqrt(p.tamanho / maior));
    const distancia = i ? R + r * 0.62 : 0;
    const a = (ANGULOS[i] * Math.PI) / 180;
    return { categoria: p.categoria, arquivos: p.arquivos, tamanho: p.tamanho, r, x: Math.cos(a) * distancia, y: Math.sin(a) * distancia };
  });
}
