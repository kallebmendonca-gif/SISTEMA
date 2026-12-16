import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface ColunaQuadro {
  id: string;
  titulo: string;
  /** os cartões da coluna, já montados */
  itens: ReactNode[];
  vazio?: string;
}

/** um quadro de etapas: colunas lado a lado, cada uma com a contagem e os seus cartões; rola na horizontal no celular */
export function Quadro({ colunas, className }: { colunas: ColunaQuadro[]; className?: string }) {
  return (
    <div className={juntarClasses('flex snap-x gap-3 overflow-x-auto pb-1', className)}>
      {colunas.map((c) => (
        <section
          key={c.id}
          aria-label={c.titulo}
          className="flex min-w-[16rem] flex-1 snap-start flex-col gap-2 rounded-2xl border border-borda bg-superficie-elevada/40 p-2"
        >
          <h2 className="flex items-center justify-between px-2 pt-1 text-sm font-semibold text-texto">
            {c.titulo}
            <span className="tabular-nums text-texto-suave">{c.itens.length}</span>
          </h2>
          {c.itens.length ? c.itens : <p className="px-2 py-6 text-center text-sm text-texto-suave">{c.vazio ?? 'Nada aqui'}</p>}
        </section>
      ))}
    </div>
  );
}

/** o cartão de um item do quadro: clicável, com o título, linhas livres e o rodapé */
export function CartaoQuadro({
  titulo,
  children,
  rodape,
  aoClicar,
}: {
  titulo: string;
  children?: ReactNode;
  rodape?: ReactNode;
  aoClicar?: () => void;
}) {
  const conteudo = (
    <>
      <p className="truncate font-medium text-texto">{titulo}</p>
      {children && <div className="mt-0.5 space-y-0.5 text-xs text-texto-suave">{children}</div>}
      {rodape && <div className="mt-2 flex flex-wrap items-center justify-between gap-2">{rodape}</div>}
    </>
  );
  const classes = 'w-full rounded-xl border border-borda bg-superficie p-3 text-left text-sm shadow-sm';
  return aoClicar ? (
    <button
      type="button"
      onClick={aoClicar}
      className={juntarClasses(classes, 'transition-colors hover:border-primaria/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaria')}
    >
      {conteudo}
    </button>
  ) : (
    <div className={classes}>{conteudo}</div>
  );
}
