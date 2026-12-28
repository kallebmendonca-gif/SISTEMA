import type { ReactNode } from 'react';
import { CabecalhoPagina } from '../../../../design-system';

export function CabecalhoAtendimento({ titulo, seletores }: { titulo: string; seletores?: ReactNode }) {
  return <CabecalhoPagina titulo={titulo} trilha={['Início', 'Atendimento', titulo]} seletores={seletores} />;
}
