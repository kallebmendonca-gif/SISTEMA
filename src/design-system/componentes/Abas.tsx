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
        'flex items-center gap-1.5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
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
              // pílula: a escolhida preenchida na cor principal
              'inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              selecionada
                ? 'bg-primaria text-primaria-texto shadow-sm'
                : 'text-texto-suave hover:bg-superficie hover:text-texto',
            )}
          >
            {item.icone && <Icone nome={item.icone} tamanho={15} />}
            <span>{item.rotulo}</span>
            {typeof item.contador === 'number' && (
              <span
                className={juntarClasses(
                  'min-w-5 rounded-full px-1.5 text-center text-xs font-semibold tabular-nums',
                  selecionada ? 'bg-primaria-texto/20' : 'bg-superficie-elevada',
                )}
              >
                {item.contador}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
