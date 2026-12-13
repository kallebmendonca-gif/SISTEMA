export type ComparadorEdicao<T> = (a: T, b: T) => boolean;

export interface EstadoModoEdicao<T> {
  editando: boolean;
  salvo: T;
  rascunho: T;
  salvando: boolean;
  erros: Record<string, string>;
  erroGeral: string | null;
}

export function clonarValorEdicao<T>(valor: T): T {
  if (valor === null || typeof valor !== 'object') return valor;
  if (typeof structuredClone === 'function') {
    return structuredClone(valor);
  }
  return JSON.parse(JSON.stringify(valor)) as T;
}

export function valoresIguaisEdicao(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (
    typeof a === 'number' &&
    typeof b === 'number' &&
    a === 0 &&
    b === 0
  ) {
    return true;
  }
  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object'
  ) {
    return false;
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i += 1) {
      if (!valoresIguaisEdicao(a[i], b[i])) return false;
    }
    return true;
  }

  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const chavesA = Object.keys(objA);
  const chavesB = Object.keys(objB);
  if (chavesA.length !== chavesB.length) return false;

  for (const chave of chavesA) {
    if (!Object.prototype.hasOwnProperty.call(objB, chave)) return false;
    if (!valoresIguaisEdicao(objA[chave], objB[chave])) return false;
  }
  return true;
}

export function criarEstadoModoEdicao<T>(valorSalvo: T): EstadoModoEdicao<T> {
  const copia = clonarValorEdicao(valorSalvo);
  return {
    editando: false,
    salvo: copia,
    rascunho: clonarValorEdicao(copia),
    salvando: false,
    erros: {},
    erroGeral: null,
  };
}

export function rascunhoMudou<T>(
  estado: EstadoModoEdicao<T>,
  comparador: ComparadorEdicao<T> = valoresIguaisEdicao,
): boolean {
  if (!estado.editando) return false;
  return !comparador(estado.rascunho, estado.salvo);
}

export function iniciarEdicaoEstado<T>(
  estado: EstadoModoEdicao<T>,
): EstadoModoEdicao<T> {
  return {
    ...estado,
    editando: true,
    rascunho: clonarValorEdicao(estado.salvo),
    salvando: false,
    erros: {},
    erroGeral: null,
  };
}

export function atualizarRascunhoEstado<T>(
  estado: EstadoModoEdicao<T>,
  proximo: T | ((atual: T) => T),
): EstadoModoEdicao<T> {
  const valor =
    typeof proximo === 'function'
      ? (proximo as (atual: T) => T)(estado.rascunho)
      : proximo;
  return {
    ...estado,
    rascunho: valor,
  };
}

export function cancelarEdicaoEstado<T>(
  estado: EstadoModoEdicao<T>,
): EstadoModoEdicao<T> {
  return {
    ...estado,
    editando: false,
    rascunho: clonarValorEdicao(estado.salvo),
    salvando: false,
    erros: {},
    erroGeral: null,
  };
}

export function iniciarSalvamentoEstado<T>(
  estado: EstadoModoEdicao<T>,
): EstadoModoEdicao<T> {
  return {
    ...estado,
    salvando: true,
    erros: {},
    erroGeral: null,
  };
}

export function concluirEdicaoEstado<T>(
  estado: EstadoModoEdicao<T>,
  novoSalvo?: T,
): EstadoModoEdicao<T> {
  const salvoFinal = clonarValorEdicao(
    novoSalvo !== undefined ? novoSalvo : estado.rascunho,
  );
  return {
    editando: false,
    salvo: salvoFinal,
    rascunho: clonarValorEdicao(salvoFinal),
    salvando: false,
    erros: {},
    erroGeral: null,
  };
}

export function falharEdicaoEstado<T>(
  estado: EstadoModoEdicao<T>,
  opcoes: { erros?: Record<string, string>; erroGeral?: string | null },
): EstadoModoEdicao<T> {
  return {
    ...estado,
    editando: true,
    salvando: false,
    erros: opcoes.erros ?? estado.erros,
    erroGeral: opcoes.erroGeral ?? null,
  };
}

export function sincronizarSalvoEstado<T>(
  estado: EstadoModoEdicao<T>,
  valorSalvo: T,
  comparador: ComparadorEdicao<T> = valoresIguaisEdicao,
): EstadoModoEdicao<T> {
  if (comparador(estado.salvo, valorSalvo)) {
    return estado;
  }
  const copia = clonarValorEdicao(valorSalvo);
  if (estado.editando) {
    return {
      ...estado,
      salvo: copia,
    };
  }
  return {
    ...estado,
    salvo: copia,
    rascunho: clonarValorEdicao(copia),
  };
}
