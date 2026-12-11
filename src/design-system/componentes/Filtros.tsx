import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Selecao } from './Selecao';
import type { OpcaoSelecao } from './Selecao';

export interface FiltroSelecao {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: OpcaoSelecao[];
  aoMudar: (valor: string) => void;
}

export interface PropriedadesFiltros {
  busca?: string;
  aoMudarBusca?: (valor: string) => void;
  placeholderBusca?: string;
  selecoes?: FiltroSelecao[];
  aoLimpar?: () => void;
  temFiltroAtivo?: boolean;
  acoes?: ReactNode;
  className?: string;
}

export function Filtros({
  busca,
  aoMudarBusca,
  placeholderBusca = 'Buscar...',
  selecoes = [],
  aoLimpar,
  temFiltroAtivo = false,
  acoes,
  className,
}: PropriedadesFiltros) {
  return (
    <div
      className={juntarClasses(
        'flex flex-wrap items-end gap-3 rounded-lg border border-borda bg-superficie p-4',
        className,
      )}
    >
      {aoMudarBusca && (
        <div className="min-w-56 flex-1">
          <Campo
            tipo="busca"
            valor={busca ?? ''}
            aoMudar={aoMudarBusca}
            placeholder={placeholderBusca}
            aria-label={placeholderBusca}
          />
        </div>
      )}

      {selecoes.map((filtro) => (
        <div key={filtro.id} className="w-full sm:w-48">
          <Selecao
            aria-label={filtro.rotulo}
            placeholder={filtro.rotulo}
            valor={filtro.valor}
            opcoes={filtro.opcoes}
            aoMudar={filtro.aoMudar}
          />
        </div>
      ))}

      {aoLimpar && temFiltroAtivo && (
        <Botao variante="fantasma" icone="x" onClick={aoLimpar}>
          Limpar filtros
        </Botao>
      )}

      {acoes && <div className="ml-auto flex items-center gap-2">{acoes}</div>}
    </div>
  );
}
