import { juntarClasses } from '../utilitarios/classes';

export type VarianteEsqueleto = 'tabela' | 'cartoes' | 'ficha' | 'linhas';

export interface PropriedadesEstadoCarregando {
  variante?: VarianteEsqueleto;
  quantidade?: number;
  className?: string;
}

export function EstadoCarregando({
  variante = 'linhas',
  quantidade = 4,
  className,
}: PropriedadesEstadoCarregando) {
  const itens = Array.from({ length: quantidade });

  if (variante === 'cartoes') {
    return (
      <div
        role="status"
        aria-label="Carregando dados"
        className={juntarClasses(
          'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4',
          className,
        )}
      >
        {itens.map((_, i) => (
          <div
            key={i}
            className="rounded-lg border border-borda bg-superficie p-5 space-y-3 animate-pulse"
          >
            <div className="h-4 w-24 rounded-sm bg-superficie-elevada" />
            <div className="h-7 w-20 rounded-sm bg-superficie-elevada" />
            <div className="h-3 w-32 rounded-sm bg-superficie-elevada" />
          </div>
        ))}
      </div>
    );
  }

  if (variante === 'tabela') {
    return (
      <div
        role="status"
        aria-label="Carregando tabela"
        className={juntarClasses(
          'rounded-lg border border-borda bg-superficie overflow-hidden animate-pulse',
          className,
        )}
      >
        <div className="h-10 border-b border-borda bg-superficie-elevada" />
        <div className="divide-y divide-borda">
          {itens.map((_, i) => (
            <div
              key={i}
              className="flex h-tabela-linha items-center gap-4 px-4"
            >
              <div className="h-4 w-1/4 rounded-sm bg-superficie-elevada" />
              <div className="h-4 w-1/5 rounded-sm bg-superficie-elevada" />
              <div className="h-4 w-1/6 rounded-sm bg-superficie-elevada" />
              <div className="ml-auto h-4 w-16 rounded-sm bg-superficie-elevada" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variante === 'ficha') {
    return (
      <div
        role="status"
        aria-label="Carregando ficha"
        className={juntarClasses('space-y-6 animate-pulse', className)}
      >
        <div className="rounded-lg border border-borda bg-superficie p-6 space-y-3">
          <div className="h-6 w-56 rounded-sm bg-superficie-elevada" />
          <div className="h-4 w-80 rounded-sm bg-superficie-elevada" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {itens.map((_, i) => (
            <div
              key={i}
              className="rounded-lg border border-borda bg-superficie p-5 space-y-3"
            >
              <div className="h-5 w-40 rounded-sm bg-superficie-elevada" />
              <div className="h-4 w-full rounded-sm bg-superficie-elevada" />
              <div className="h-4 w-3/4 rounded-sm bg-superficie-elevada" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Carregando conteúdo"
      className={juntarClasses('space-y-3 animate-pulse', className)}
    >
      {itens.map((_, i) => (
        <div
          key={i}
          className="h-10 w-full rounded-padrao bg-superficie-elevada"
        />
      ))}
    </div>
  );
}
