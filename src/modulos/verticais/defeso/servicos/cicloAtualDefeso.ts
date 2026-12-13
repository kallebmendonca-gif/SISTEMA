// o ciclo que a pessoa escolheu por último: o menu lateral leva a ele (/defeso?aba=tratar)
const CHAVE = 'defeso:ciclo';

export function lerCicloAtualDefeso(): string | null {
  try {
    return window.sessionStorage.getItem(CHAVE);
  } catch {
    return null;
  }
}

export function guardarCicloAtualDefeso(id: string) {
  try {
    window.sessionStorage.setItem(CHAVE, id);
  } catch {
    // sem armazenamento, o menu abre o ciclo mais novo
  }
}
