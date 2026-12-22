import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesTabelaLivre {
  /** borda própria; false quando já está dentro de uma caixa ou de um cartão sem respiro */
  moldura?: boolean;
  /** cada tbody é um grupo: a linha divisória fica só entre eles */
  agrupada?: boolean;
  /** classes da tabela (ex.: largura mínima) */
  className?: string;
  /** thead e tbody */
  children: ReactNode;
}

/**
 * tabela de linhas escritas à mão: matriz, campos em edição, linhas de total, grupos.
 * O respiro, o cabeçalho e as divisões vêm de .tabela-livre (index.css); a célula só diz alinhamento e destaque.
 * Para lista de registros, usar Tabela.
 */
export function TabelaLivre({ moldura = true, agrupada, className, children }: PropriedadesTabelaLivre) {
  return (
    <div className={juntarClasses('overflow-x-auto', moldura && 'rounded-padrao border border-borda')}>
      <table className={juntarClasses('tabela-livre', agrupada && 'tabela-grupos', className)}>{children}</table>
    </div>
  );
}
