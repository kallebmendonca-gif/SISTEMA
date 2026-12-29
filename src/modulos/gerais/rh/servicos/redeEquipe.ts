import type { PessoaEquipe, SituacaoAcessoEquipe } from '../../../../nucleo/tipos';

export const SEM_REGIAO = 'sem-regiao';
export const CENTRO = 'centro';

type PessoaRede = Pick<PessoaEquipe, 'id' | 'nome' | 'regioes' | 'situacaoAcesso'>;

export interface GrupoRede<P extends PessoaRede = PessoaRede> {
  id: string;
  nome: string;
  pessoas: P[];
}

export interface RedeEquipe<P extends PessoaRede = PessoaRede> {
  /** quem atende mais da metade das regiões: fica no centro, e não repetido em cada uma */
  centro: P[];
  regioes: GrupoRede<P>[];
  semRegiao: P[];
}

/** cada pessoa no lugar dela: no centro, nas regiões que atende ou sem região */
export function montarRede<P extends PessoaRede>(pessoas: P[], unidades: Array<{ id: string; nome: string }>): RedeEquipe<P> {
  const ids = new Set(unidades.map((u) => u.id));
  const dela = new Map(pessoas.map((p) => [p.id, p.regioes.filter((r) => ids.has(r.id)).map((r) => r.id)]));
  // com uma ou duas regiões no escritório, atender todas não faz ninguém central
  const central = (p: P) => unidades.length > 2 && dela.get(p.id)!.length > unidades.length / 2;
  return {
    centro: pessoas.filter(central),
    regioes: unidades.map((u) => ({ id: u.id, nome: u.nome, pessoas: pessoas.filter((p) => !central(p) && dela.get(p.id)!.includes(u.id)) })),
    semRegiao: pessoas.filter((p) => dela.get(p.id)!.length === 0),
  };
}

/** quem aparece ao escolher um lugar da rede: os de lá e, na região, também quem está no centro mas a atende */
export function pessoasDoLugar<P extends PessoaRede>(rede: RedeEquipe<P>, lugar: string): { daqui: P[]; tambem: P[] } | null {
  if (lugar === CENTRO) return { daqui: rede.centro, tambem: [] };
  if (lugar === SEM_REGIAO) return { daqui: rede.semRegiao, tambem: [] };
  const grupo = rede.regioes.find((g) => g.id === lugar);
  return grupo ? { daqui: grupo.pessoas, tambem: rede.centro.filter((p) => p.regioes.some((r) => r.id === lugar)) } : null;
}

/** quantas pessoas em cada situação de acesso */
export function contarAcessos(pessoas: Array<Pick<PessoaRede, 'situacaoAcesso'>>): Map<SituacaoAcessoEquipe, number> {
  const contagem = new Map<SituacaoAcessoEquipe, number>();
  for (const p of pessoas) contagem.set(p.situacaoAcesso, (contagem.get(p.situacaoAcesso) ?? 0) + 1);
  return contagem;
}
