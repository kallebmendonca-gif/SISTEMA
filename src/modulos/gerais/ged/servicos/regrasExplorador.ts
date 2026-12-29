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

/** o cliente com a lista de arquivos que acabou de ser relida; os outros ficam como estão */
export const comArquivos = (pastas: PastaExplorador[], clienteId: string, arquivos: PastaExplorador['arquivos']): PastaExplorador[] =>
  pastas.map((p) => (p.cliente_id === clienteId ? { ...p, arquivos } : p));

/** as subpastas de primeiro nível, para onde se pode enviar */
export const subpastasDe = (pasta: PastaExplorador): string[] =>
  [...new Set(pasta.arquivos.filter(([c]) => c.includes('/')).map(([c]) => c.slice(0, c.indexOf('/'))))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

export type Ordem = 'nome' | 'tamanho' | 'modificado';
/** pastas antes dos arquivos, como no Explorador do Windows */
export function ordenar(itens: Item[], ordem: Ordem, inverso: boolean): Item[] {
  const compara = (a: Item, b: Item) =>
    (ordem === 'tamanho' ? a.tamanho - b.tamanho : ordem === 'modificado' ? a.modificado.localeCompare(b.modificado) : a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })) * (inverso ? -1 : 1);
  return [...itens].sort((a, b) => Number(a.especie === 'arquivo') - Number(b.especie === 'arquivo') || compara(a, b) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface Parte {
  categoria: Categoria;
  arquivos: number;
  tamanho: number;
}
/** o espaço por tipo, do maior para o menor */
export const partesDe = (arquivos: ItemArquivo[]): Parte[] =>
  (Object.keys(CATEGORIAS) as Categoria[])
    .map((categoria) => {
      const { arquivos: n, tamanho } = resumir(arquivos.filter((a) => a.categoria === categoria));
      return { categoria, arquivos: n, tamanho };
    })
    .filter((p) => p.arquivos)
    .sort((a, b) => b.tamanho - a.tamanho);

/** reparte os raios do arco pelo tamanho: quem existe tem ao menos um, e a soma fecha */
export function raiosPorParte(partes: Array<Pick<Parte, 'tamanho'>>, raios: number): number[] {
  const total = partes.reduce((t, p) => t + p.tamanho, 0);
  const ideais = partes.map((p) => (total ? (p.tamanho / total) * raios : raios / partes.length));
  const saida = ideais.map((n) => Math.max(1, Math.floor(n)));
  if (!partes.length || partes.length > raios) return saida;
  let sobra = raios - saida.reduce((t, n) => t + n, 0);
  while (sobra !== 0) {
    const passo = Math.sign(sobra);
    let i = -1;
    saida.forEach((n, k) => {
      if ((passo > 0 || n > 1) && (i < 0 || (ideais[k] - n) * passo > (ideais[i] - saida[i]) * passo)) i = k;
    });
    saida[i] += passo;
    sobra -= passo;
  }
  return saida;
}
