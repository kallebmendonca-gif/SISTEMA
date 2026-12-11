import type { ReactNode } from 'react';
import { Abas, CabecalhoPagina } from '../componentes';
import type { ItemAba } from '../componentes';

export interface PropriedadesModeloLista {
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
  filtros?: ReactNode;
  children: ReactNode;
}

export function ModeloLista({
  titulo,
  descricao,
  trilha,
  acoes,
  abas,
  kpis,
  filtros,
  children,
}: PropriedadesModeloLista) {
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis}
        </div>
      )}

      {filtros}

      <div>{children}</div>
    </div>
  );
}
