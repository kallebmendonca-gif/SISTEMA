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
  neutro: 'bg-neutro-suave text-neutro',
  info: 'bg-info-suave text-info',
  sucesso: 'bg-sucesso-suave text-sucesso',
  alerta: 'bg-alerta-suave text-alerta',
  perigo: 'bg-perigo-suave text-perigo',
  marca: 'bg-marca-suave text-marca',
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
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        CLASSES_TOM[tom],
        className,
      )}
    >
      {icone && <Icone nome={icone} tamanho={12} />}
      <span>{children}</span>
    </span>
  );
}
