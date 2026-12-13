import { useEffect, useRef } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';
import { useGuardaEdicao } from './ModoEdicao';

export interface ItemAba {
  id: string;
  rotulo: string;
  icone?: string;
  contador?: number;
  desabilitada?: boolean;
}

export interface PropriedadesAbas {
  itens: ItemAba[];
  ativa: string;
  aoSelecionar: (id: string) => void;
  className?: string;
}

export function Abas({
  itens,
  ativa,
  aoSelecionar,
  className,
}: PropriedadesAbas) {
  const refAtiva = useRef<HTMLButtonElement | null>(null);
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();

  useEffect(() => {
    refAtiva.current?.scrollIntoView({
      behavior: 'auto',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [ativa]);

  return (
    <div
      role="tablist"
      className={juntarClasses(
        'flex items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-borda',
        className,
      )}
    >
      {itens.map((item) => {
        const selecionada = item.id === ativa;
        return (
          <button
            key={item.id}
            ref={selecionada ? refAtiva : undefined}
            type="button"
            role="tab"
            aria-selected={selecionada}
            disabled={item.desabilitada}
            onClick={() => {
              if (item.id === ativa) return;
              confirmarSaidaSeAlterado(() => aoSelecionar(item.id));
            }}
            className={juntarClasses(
              'relative inline-flex flex-1 basis-auto items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150',
              'border-b-2 -mb-px disabled:opacity-50 disabled:cursor-not-allowed',
              selecionada
                ? 'border-primaria text-texto'
                : 'border-transparent text-texto-suave hover:text-texto hover:border-borda-forte',
            )}
          >
            {item.icone && <Icone nome={item.icone} tamanho={15} />}
            <span>{item.rotulo}</span>
            {typeof item.contador === 'number' && (
              <span className="text-xs text-texto-suave tabular-nums">
                ({item.contador})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
