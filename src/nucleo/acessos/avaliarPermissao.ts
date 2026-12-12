import type { EscopoPermissao, UsuarioAtual } from '../tipos';

const PESO_ESCOPO: Record<EscopoPermissao, number> = {
  proprios: 1,
  'minhas-unidades': 2,
  todas: 3,
};

export function normalizarEscopo(escopo?: string | null): EscopoPermissao {
  if (!escopo) return 'todas';
  const limpo = escopo.trim().toLowerCase();
  if (
    limpo === 'todas' ||
    limpo === 'todos' ||
    limpo === 'tudo' ||
    limpo === 'escritorio' ||
    limpo === '*'
  ) {
    return 'todas';
  }
  if (
    limpo === 'minhas-unidades' ||
    limpo === 'minhas_unidades' ||
    limpo === 'minhas-regioes' ||
    limpo === 'minhas_regioes' ||
    limpo === 'regioes' ||
    limpo === 'unidades'
  ) {
    return 'minhas-unidades';
  }
  if (limpo === 'proprios' || limpo === 'proprio' || limpo === 'meus') {
    return 'proprios';
  }
  return 'todas';
}

export function chaveCorresponde(padrao: string, solicitada: string): boolean {
  const padraoLimpo = padrao.trim();
  const solicitadaLimpa = solicitada.trim();

  if (!padraoLimpo || !solicitadaLimpa) return false;
  if (padraoLimpo === '*' || padraoLimpo === '*:*:*') return true;
  if (padraoLimpo === solicitadaLimpa) return true;

  const partesPadrao = padraoLimpo.split(':');
  const partesSolicitada = solicitadaLimpa.split(':');

  if (partesPadrao.length === 2 && partesPadrao[1] === '*') {
    return partesPadrao[0] === '*' || partesPadrao[0] === partesSolicitada[0];
  }

  if (partesPadrao.length !== partesSolicitada.length) return false;

  return partesPadrao.every(
    (parte, indice) => parte === '*' || parte === partesSolicitada[indice],
  );
}

export function obterEscopoPermissao(
  usuario: UsuarioAtual | null,
  permissaoSolicitada: string,
): EscopoPermissao | null {
  if (!usuario) return null;

  let melhorEscopo: EscopoPermissao | null = null;

  for (const permissao of usuario.permissoes) {
    if (!chaveCorresponde(permissao.chave, permissaoSolicitada)) continue;
    const escopoNormalizado = normalizarEscopo(permissao.escopo);
    if (
      melhorEscopo === null ||
      PESO_ESCOPO[escopoNormalizado] > PESO_ESCOPO[melhorEscopo]
    ) {
      melhorEscopo = escopoNormalizado;
    }
  }

  return melhorEscopo;
}

export function escopoCobre(
  escopoUsuario: EscopoPermissao | null,
  escopoDesejado: EscopoPermissao,
): boolean {
  if (!escopoUsuario) return false;
  return PESO_ESCOPO[escopoUsuario] >= PESO_ESCOPO[escopoDesejado];
}

export function usuarioPodeConcederPermissao(
  usuario: UsuarioAtual | null,
  chave: string,
  escopoDesejado: EscopoPermissao = 'proprios',
): boolean {
  const escopoAtual = obterEscopoPermissao(usuario, chave);
  return escopoCobre(escopoAtual, escopoDesejado);
}

export function usuarioTemPermissao(
  usuario: UsuarioAtual | null,
  permissaoSolicitada: string,
): boolean {
  return obterEscopoPermissao(usuario, permissaoSolicitada) !== null;
}

export function usuarioTemAlgumaPermissaoNoModulo(
  usuario: UsuarioAtual | null,
  moduloId: string,
): boolean {
  if (!usuario) return false;
  return usuario.permissoes.some((permissao) => {
    const chave = permissao.chave.trim();
    if (chave === '*' || chave === '*:*:*') return true;
    return chave.split(':')[0] === moduloId;
  });
}

export function filtrarPorEscopo<T>(
  itens: T[],
  escopo: EscopoPermissao | null,
  usuario: UsuarioAtual | null,
  extratores: {
    unidadeId?: (item: T) => string | undefined;
    responsavelId?: (item: T) => string | undefined;
  },
): T[] {
  if (!escopo || !usuario) return [];
  if (escopo === 'todas') return itens;

  if (escopo === 'minhas-unidades') {
    if (!extratores.unidadeId) return itens;
    const unidadesPermitidas = new Set(usuario.unidades);
    return itens.filter((item) => {
      const unidade = extratores.unidadeId?.(item);
      return unidade ? unidadesPermitidas.has(unidade) : false;
    });
  }

  if (escopo === 'proprios') {
    if (!extratores.responsavelId) return itens;
    return itens.filter(
      (item) => extratores.responsavelId?.(item) === usuario.pessoaId,
    );
  }

  return [];
}
