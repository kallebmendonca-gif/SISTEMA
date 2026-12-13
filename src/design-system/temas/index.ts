import gkmBruto from './gkm.json';
import demoBruto from './demo.json';
import type { TemaEscritorio } from './tipos';

export const TEMAS_DISPONIVEIS: Record<string, TemaEscritorio> = {
  gkm: gkmBruto as unknown as TemaEscritorio,
  demo: demoBruto as unknown as TemaEscritorio,
};

export const LISTA_TEMAS: TemaEscritorio[] = Object.values(TEMAS_DISPONIVEIS);

export function obterTemaPorId(temaId: string): TemaEscritorio {
  return TEMAS_DISPONIVEIS[temaId] ?? TEMAS_DISPONIVEIS.gkm;
}

export type { TemaEscritorio, ModoTema, DensidadeTema, LogoTema, TracadoLogo } from './tipos';
