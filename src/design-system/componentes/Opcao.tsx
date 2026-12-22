import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesOpcao extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'children'> {
  selecionada: boolean;
  /** bloco: escolha entre poucas, lado a lado; pilula: etiqueta que liga e desliga */
  forma?: 'bloco' | 'pilula';
  children: ReactNode;
}

const CLASSES_FORMA = {
  bloco: 'rounded-padrao px-3 py-2.5 text-sm font-medium',
  pilula: 'rounded-full px-2.5 py-1 text-xs',
};

/** botão que fica marcado; com role="radio" vale uma só do grupo (o pai é o radiogroup) */
export function Opcao({ selecionada, forma = 'bloco', role, className, children, ...resto }: PropriedadesOpcao) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'radio' ? selecionada : undefined}
      aria-pressed={role === 'radio' ? undefined : selecionada}
      className={juntarClasses(
        'cursor-pointer border transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        CLASSES_FORMA[forma],
        selecionada ? 'border-primaria bg-primaria-suave text-primaria' : 'border-borda text-texto hover:bg-superficie-elevada',
        className,
      )}
      {...resto}
    >
      {children}
    </button>
  );
}
