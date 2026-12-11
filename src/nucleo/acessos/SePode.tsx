import type { ReactNode } from 'react';
import { usePermissao } from './ContextoAcessos';

export interface PropriedadesSePode {
  permissao: string;
  alternativa?: ReactNode;
  children: ReactNode;
}

export function SePode({
  permissao,
  alternativa = null,
  children,
}: PropriedadesSePode) {
  const autorizado = usePermissao(permissao);
  return <>{autorizado ? children : alternativa}</>;
}
