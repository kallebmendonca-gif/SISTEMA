import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export type TomMensagem = 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo';

export interface PropriedadesMensagem {
  tom?: TomMensagem;
  /** à direita do texto (ex.: o botão que resolve) */
  acao?: ReactNode;
  /** alert interrompe o leitor de tela; por padrão, só no tom de perigo */
  role?: 'alert' | 'status';
  children: ReactNode;
  className?: string;
}

const CLASSES_TOM: Record<TomMensagem, string> = {
  neutro: 'border-borda bg-superficie-elevada text-texto',
  info: 'border-info/30 bg-info-suave text-info',
  sucesso: 'border-sucesso/30 bg-sucesso-suave text-sucesso',
  alerta: 'border-alerta/30 bg-alerta-suave text-alerta',
  perigo: 'border-perigo/30 bg-perigo-suave text-perigo',
};

/** mensagem fixa na tela: erro do formulário, pendência, devolutiva (a que some sozinha é o Aviso) */
export function Mensagem({ tom = 'alerta', acao, role, children, className }: PropriedadesMensagem) {
  return (
    <div
      role={role ?? (tom === 'perigo' ? 'alert' : 'status')}
      className={juntarClasses(
        'rounded-padrao border px-3 py-2 text-sm',
        acao ? 'flex flex-wrap items-center justify-between gap-x-3 gap-y-2' : undefined,
        CLASSES_TOM[tom],
        className,
      )}
    >
      <div className="min-w-0 whitespace-pre-line">{children}</div>
      {acao}
    </div>
  );
}
