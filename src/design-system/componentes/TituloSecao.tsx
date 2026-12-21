import type { ReactNode } from 'react';

export interface PropriedadesTituloSecao {
  children: ReactNode;
  /** à direita do título (ex.: botão de adicionar) */
  acoes?: ReactNode;
  className?: string;
}

/** o título de uma parte dentro de um cartão, formulário ou modal */
export function TituloSecao({ children, acoes, className }: PropriedadesTituloSecao) {
  const titulo = <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">{children}</p>;
  if (!acoes) return <div className={className}>{titulo}</div>;
  return (
    <div className={`flex items-center justify-between gap-3 ${className ?? ''}`}>
      {titulo}
      {acoes}
    </div>
  );
}
