import type { ConexaoAoVivo } from '../../../nucleo/servicos/aoVivo';
import { obterUrlBaseApiPublica } from '../cadastro-express/servicos/servicoCadastroExpress';

export interface ChamadaPainel {
  id: number;
  /** o nome de quem autorizou, ou a senha */
  rotulo: string;
  codigo: string;
  porNome: boolean;
  setor: string;
  guiche: string;
  atendente: string;
}
export interface DadosPainel {
  escritorio: { nome: string; tema: string | null };
  frase: string;
  /** a mais nova primeiro, uma por cliente */
  chamadas: ChamadaPainel[];
  guiches: Array<{ id: string; rotulo: string; clientes: Array<{ rotulo: string; atendente: string; situacao: 'chamando' | 'atendendo' }> }>;
  videos: Array<{ id: string; url: string }>;
  aoVivo: ConexaoAoVivo | null;
}
export type ResultadoPainel = { tipo: 'sucesso'; dados: DadosPainel } | { tipo: 'invalido' } | { tipo: 'erro' };

export const linkPainel = (token: string, origem = window.location.origin) => `${origem.replace(/\/+$/, '')}/painel/${token}`;

export async function consultarPainel(token: string): Promise<ResultadoPainel> {
  try {
    const r = await fetch(`${obterUrlBaseApiPublica()}/painel/${encodeURIComponent(token)}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (r.status === 404) return { tipo: 'invalido' };
    return r.ok ? { tipo: 'sucesso', dados: (await r.json()) as DadosPainel } : { tipo: 'erro' };
  } catch {
    return { tipo: 'erro' };
  }
}

/** as chamadas ainda não anunciadas, da mais antiga para a mais nova; ao abrir a TV nada é anunciado */
export function chamadasNovas(chamadas: ChamadaPainel[], ultima: number | null): ChamadaPainel[] {
  return ultima === null ? [] : chamadas.filter((c) => c.id > ultima).sort((a, b) => a.id - b.id);
}

/** o que a voz diz: "Senha N, 0 0 1." e a frase da configuração */
export function textoFalado(c: ChamadaPainel, frase: string): string[] {
  const quem = c.porNome ? c.rotulo.toLocaleLowerCase('pt-BR') : `Senha ${c.codigo[0]}, ${c.codigo.slice(1).split('').join(' ')}`;
  return [
    `${quem}.`,
    frase.replaceAll('{guiche}', c.guiche.toLocaleLowerCase('pt-BR')).replaceAll('{atendente}', c.atendente.toLocaleLowerCase('pt-BR')),
  ];
}

const FEMININAS = /francisca|thalita|maria|luciana|leticia|let[ií]cia|google/i;
const MASCULINAS = /daniel|ant[oô]nio|felipe|ricardo|fabio|f[aá]bio|donato|humberto|julio|valerio|nicolau|male/i;
/** a mais natural em português do Brasil: neural ou on-line primeiro, depois feminina */
export function escolherVoz<T extends { name: string; lang: string }>(vozes: T[], preferida?: string): T | undefined {
  const portugues = vozes.filter((v) => /^pt/i.test(v.lang));
  const nota = (v: T) =>
    (v.name === preferida ? 100 : 0) +
    (/^pt[-_]br/i.test(v.lang) ? 8 : 0) +
    (/natural|neural|online/i.test(v.name) ? 4 : 0) +
    (FEMININAS.test(v.name) ? 2 : 0) -
    (MASCULINAS.test(v.name) ? 3 : 0);
  return [...portugues].sort((a, b) => nota(b) - nota(a))[0];
}
