import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';

export type TomSemantico =
  | 'neutro'
  | 'info'
  | 'sucesso'
  | 'alerta'
  | 'perigo'
  | 'marca';

export interface PropriedadesSelo {
  tom?: TomSemantico;
  /** só quando o ícone diz algo que o texto não diz */
  icone?: string;
  title?: string;
  children: ReactNode;
  className?: string;
}

const CLASSES_TOM: Record<TomSemantico, string> = {
  neutro: 'bg-neutro-suave text-neutro border-borda',
  info: 'bg-info-suave text-info border-info/25',
  sucesso: 'bg-sucesso-suave text-sucesso border-sucesso/25',
  alerta: 'bg-alerta-suave text-alerta border-alerta/25',
  perigo: 'bg-perigo-suave text-perigo border-perigo/25',
  marca: 'bg-marca-suave text-marca border-marca/25',
};

export function Selo({
  tom = 'neutro',
  icone,
  title,
  children,
  className,
}: PropriedadesSelo) {
  return (
    <span
      title={title}
      className={juntarClasses(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        CLASSES_TOM[tom],
        className,
      )}
    >
      {icone && <Icone nome={icone} tamanho={12} />}
      <span>{children}</span>
    </span>
  );
}
