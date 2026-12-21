import type { CSSProperties, ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

/**
 * Cartões lado a lado sem vazio entre eles: cada Coluna empilha os seus, na altura que tiverem,
 * e o último estica até o fim da maior. Não usar grid para juntar cartões: a linha do grid
 * deixa um buraco embaixo do cartão mais baixo (há teste que barra).
 */
export function Colunas({ children, aPartirDe = 'lg', className }: { children: ReactNode; aPartirDe?: 'lg' | 'xl'; className?: string }) {
  return <div className={juntarClasses('colunas', aPartirDe === 'xl' ? 'colunas-xl' : 'colunas-lg', className)}>{children}</div>;
}

/** peso: a fatia da largura (1 = igual às outras); largura: tamanho fixo */
export function Coluna({ children, peso = 1, largura }: { children: ReactNode; peso?: number; largura?: string }) {
  return (
    <div className="coluna" style={{ '--coluna': largura ? `0 0 ${largura}` : `${peso} 1 0%` } as CSSProperties}>
      {children}
    </div>
  );
}

/** Indicadores em fileiras equilibradas (6 viram 3 + 3, nunca 5 + 1) que ocupam a largura toda. */
export function GradeKpis({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="@container">
      <div className={juntarClasses('grade-kpis', className)}>{children}</div>
    </div>
  );
}
