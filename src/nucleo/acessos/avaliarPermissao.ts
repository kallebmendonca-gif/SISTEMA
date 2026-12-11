import type { Escopo, Perfil, UsuarioAtual } from '../tipos';

const PESO_ESCOPO: Record<Escopo, number> = {
  proprios: 1,
  'minhas-unidades': 2,
  todas: 3,
};

export function chaveCorresponde(padrao: string, solicitada: string): boolean {
  if (padrao === '*:*:*' || padrao === '*') return true;
  const partesPadrao = padrao.split(':');
  const partesSolicitada = solicitada.split(':');
  if (partesPadrao.length !== 3 || partesSolicitada.length !== 3) {
    return padrao === solicitada;
  }
  return partesPadrao.every(
    (parte, idx) => parte === '*' || parte === partesSolicitada[idx],
  );
}

export function obterEscopoPermissao(
  usuario: UsuarioAtual | null,
  perfisDisponiveis: Perfil[],
  permissaoSolicitada: string,
): Escopo | null {
  if (!usuario) return null;

  const perfisDoUsuario = perfisDisponiveis.filter((perfil) =>
    usuario.perfis.includes(perfil.id),
  );

  let melhorEscopo: Escopo | null = null;

  for (const perfil of perfisDoUsuario) {
    for (const item of perfil.permissoes) {
      if (chaveCorresponde(item.chave, permissaoSolicitada)) {
        if (
          !melhorEscopo ||
          PESO_ESCOPO[item.escopo] > PESO_ESCOPO[melhorEscopo]
        ) {
          melhorEscopo = item.escopo;
        }
      }
    }
  }

  return melhorEscopo;
}

export function usuarioTemPermissao(
  usuario: UsuarioAtual | null,
  perfisDisponiveis: Perfil[],
  permissaoSolicitada?: string,
): boolean {
  if (!permissaoSolicitada) return true;
  return (
    obterEscopoPermissao(usuario, perfisDisponiveis, permissaoSolicitada) !==
    null
  );
}
