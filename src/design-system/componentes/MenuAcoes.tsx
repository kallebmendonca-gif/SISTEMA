import { useEffect, useId, useRef, useState } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao, type TamanhoBotao } from './Botao';
import { Icone } from './Icone';

export interface ItemMenuAcoes {
  id?: string;
  rotulo: string;
  icone?: string;
  tom?: 'padrao' | 'perigo';
  desabilitado?: boolean;
  aoClicar: () => void;
}

export interface PropriedadesMenuAcoes {
  itens: ItemMenuAcoes[];
  rotuloBotao?: string;
  icone?: string;
  tamanho?: TamanhoBotao;
  alinhamento?: 'esquerda' | 'direita';
  desabilitado?: boolean;
  className?: string;
}

export function MenuAcoes({
  itens,
  rotuloBotao = 'Mais ações',
  icone = 'more-horizontal',
  tamanho = 'sm',
  alinhamento = 'direita',
  desabilitado = false,
  className,
}: PropriedadesMenuAcoes) {
  const [aberto, definirAberto] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;

    function aoClicarFora(evento: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(evento.target as Node)
      ) {
        definirAberto(false);
      }
    }

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        definirAberto(false);
        containerRef.current
          ?.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')
          ?.focus();
      }
    }

    document.addEventListener('mousedown', aoClicarFora);
    document.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      document.removeEventListener('keydown', aoPressionarTecla);
    };
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const primeiro = menuRef.current?.querySelector<HTMLButtonElement>(
      '[role="menuitem"]:not(:disabled)',
    );
    primeiro?.focus();
  }, [aberto]);

  if (itens.length === 0) return null;

  function navegarItens(evento: React.KeyboardEvent<HTMLDivElement>) {
    const botoes = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    if (botoes.length === 0) return;
    const atual = botoes.indexOf(document.activeElement as HTMLButtonElement);

    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      botoes[(atual + 1) % botoes.length]?.focus();
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      botoes[(atual - 1 + botoes.length) % botoes.length]?.focus();
    } else if (evento.key === 'Home') {
      evento.preventDefault();
      botoes[0]?.focus();
    } else if (evento.key === 'End') {
      evento.preventDefault();
      botoes[botoes.length - 1]?.focus();
    } else if (evento.key === 'Tab') {
      definirAberto(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className={juntarClasses('relative inline-flex', className)}
    >
      <Botao
        variante="secundaria"
        tamanho={tamanho}
        icone={icone}
        apenasIcone
        disabled={desabilitado}
        aria-label={rotuloBotao}
        title={rotuloBotao}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? menuId : undefined}
        onClick={() => definirAberto((v) => !v)}
      />

      {aberto && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={rotuloBotao}
          onKeyDown={navegarItens}
          className={juntarClasses(
            'fora-da-marca',
            'absolute top-full mt-1.5 z-30 min-w-[180px] rounded-padrao border border-borda bg-superficie py-1 shadow-md',
            alinhamento === 'esquerda' ? 'left-0' : 'right-0',
          )}
        >
          {itens.map((item, indice) => {
            const perigo = item.tom === 'perigo';
            return (
              <button
                key={item.id ?? `${item.rotulo}-${indice}`}
                type="button"
                role="menuitem"
                disabled={item.desabilitado}
                onClick={() => {
                  definirAberto(false);
                  item.aoClicar();
                }}
                className={juntarClasses(
                  'flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors duration-150 focus:outline-none',
                  item.desabilitado
                    ? 'cursor-not-allowed opacity-50'
                    : 'cursor-pointer',
                  perigo
                    ? 'text-perigo hover:bg-perigo-suave/60 focus:bg-perigo-suave/60'
                    : 'text-texto hover:bg-superficie-elevada focus:bg-superficie-elevada',
                )}
              >
                {item.icone && (
                  <Icone
                    nome={item.icone}
                    tamanho={15}
                    className={juntarClasses(
                      'shrink-0',
                      perigo ? 'text-perigo' : 'text-texto-suave',
                    )}
                  />
                )}
                <span className="truncate">{item.rotulo}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
