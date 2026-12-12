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
  icone?: string;
  semIcone?: boolean;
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

const ICONE_PADRAO_POR_TOM: Record<TomSemantico, string> = {
  neutro: 'info',
  info: 'info',
  sucesso: 'check',
  alerta: 'alerta',
  perigo: 'x-circle',
  marca: 'award',
};

export function Selo({
  tom = 'neutro',
  icone,
  semIcone = false,
  title,
  children,
  className,
}: PropriedadesSelo) {
  const nomeIcone = icone ?? ICONE_PADRAO_POR_TOM[tom];

  return (
    <span
      title={title}
      className={juntarClasses(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        CLASSES_TOM[tom],
        className,
      )}
    >
      {!semIcone && <Icone nome={nomeIcone} tamanho={12} />}
      <span>{children}</span>
    </span>
  );
}
