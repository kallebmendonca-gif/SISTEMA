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

/**
 * Abas de pasta: a escolhida tem a cor e a borda do cartão e encosta no que vem logo abaixo
 * (cartão, colunas, tabela ou filtros). Preenchem a linha inteira, e nenhum botão fica ao lado delas.
 * O encaixe é a regra .abas do index.css: não colocar
 * nada entre as abas e o conteúdo.
 */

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
        'abas flex w-full min-w-0 overflow-x-auto overflow-y-hidden rounded-t-lg border border-borda [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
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
              'inline-flex flex-[1_0_auto] items-center justify-center gap-2 border-b border-l border-l-borda px-4 py-3 text-sm first:border-l-0 font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              selecionada
                ? 'aba-ativa border-b-borda bg-superficie text-texto'
                : 'border-b-borda text-texto-suave hover:text-texto',
            )}
          >
            {item.icone && <Icone nome={item.icone} tamanho={15} />}
            <span>{item.rotulo}</span>
            {typeof item.contador === 'number' && (
              <span className="text-xs font-normal text-texto-suave tabular-nums">{item.contador}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
