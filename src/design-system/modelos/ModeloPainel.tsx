import type { ReactNode } from 'react';
import { Abas, CabecalhoPagina } from '../componentes';
import type { ItemAba } from '../componentes';

export interface PropriedadesModeloPainel {
  titulo: string;
  descricao?: string;
  trilha?: string[];
  acoes?: ReactNode;
  abas?: {
    itens: ItemAba[];
    ativa: string;
    aoSelecionar: (id: string) => void;
  };
  kpis?: ReactNode;
  graficos?: ReactNode;
  rankings?: ReactNode;
  children?: ReactNode;
}

export function ModeloPainel({
  titulo,
  descricao,
  trilha,
  acoes,
  abas,
  kpis,
  graficos,
  rankings,
  children,
}: PropriedadesModeloPainel) {
  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo={titulo}
        descricao={descricao}
        trilha={trilha}
        acoes={acoes}
      />

      {abas && abas.itens.length > 0 && (
        <Abas
          itens={abas.itens}
          ativa={abas.ativa}
          aoSelecionar={abas.aoSelecionar}
        />
      )}

      {kpis && (
        <section aria-label="Indicadores principais">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis}
          </div>
        </section>
      )}

      {graficos && (
        <section aria-label="Gráficos e análises">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {graficos}
          </div>
        </section>
      )}

      {rankings && (
        <section aria-label="Listas e rankings">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {rankings}
          </div>
        </section>
      )}

      {children}
    </div>
  );
}
