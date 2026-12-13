import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';

export interface PropriedadesDica {
  /** nome acessível do ícone (lido por leitores de tela) */
  rotulo: string;
  children: ReactNode;
  /** lado em que o balão abre, a partir do ícone */
  lado?: 'esquerda' | 'direita';
  className?: string;
}

/** ícone de informação que abre um balão ao passar o mouse ou focar com o teclado */
export function Dica({ rotulo, children, lado = 'direita', className }: PropriedadesDica) {
  return (
    <span className={juntarClasses('group relative inline-flex', className)}>
      <button
        type="button"
        aria-label={rotulo}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-texto-suave transition-colors hover:text-texto focus-visible:text-texto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaria/40"
      >
        <Icone nome="info" tamanho={14} />
      </button>
      <span
        role="tooltip"
        className={juntarClasses(
          'pointer-events-none invisible absolute top-full z-50 mt-1.5 w-72 rounded-padrao border border-borda bg-superficie p-3 text-xs font-normal text-texto opacity-0 shadow-lg transition-opacity',
          'group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100',
          lado === 'direita' ? 'left-0' : 'right-0',
        )}
      >
        {children}
      </span>
    </span>
  );
}
