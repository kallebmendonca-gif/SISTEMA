import type { ReactNode } from 'react';
import { CabecalhoPagina } from '../../../../design-system';

export function CabecalhoAtendimento({ titulo, acoes }: { titulo: string; acoes?: ReactNode }) {
  return <CabecalhoPagina titulo={titulo} trilha={['Início', 'Atendimento', titulo]} acoes={acoes} />;
}
