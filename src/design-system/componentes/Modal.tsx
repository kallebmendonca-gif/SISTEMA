import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';

export type TamanhoModal = 'sm' | 'md' | 'lg' | 'xl';

export interface PropriedadesModal {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  tamanho?: TamanhoModal;
  rodape?: ReactNode;
  children: ReactNode;
}

const CLASSES_TAMANHO: Record<TamanhoModal, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
  // tela inteira no celular; no corpo cabem cartões
  xl: 'h-full max-sm:rounded-none max-sm:border-0 sm:h-auto max-w-6xl',
};

/** os diálogos abertos: o Esc fecha só o de cima */
const pilha: symbol[] = [];

export function Modal({
  aberto,
  aoFechar,
  titulo,
  descricao,
  tamanho = 'md',
  rodape,
  children,
}: PropriedadesModal) {
  const fecharRef = useRef(aoFechar);
  fecharRef.current = aoFechar;
  const painelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const eu = Symbol();
    pilha.push(eu);
    const focoAnterior = document.activeElement;
    // um campo com foco automático fica com o foco
    if (!painelRef.current?.contains(focoAnterior)) painelRef.current?.focus({ preventScroll: true });
    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key !== 'Escape' || evento.defaultPrevented || pilha[pilha.length - 1] !== eu) return;
      evento.preventDefault();
      fecharRef.current();
    }
    window.addEventListener('keydown', aoPressionarTecla);
    return () => {
      window.removeEventListener('keydown', aoPressionarTecla);
      pilha.splice(pilha.indexOf(eu), 1);
      if (focoAnterior instanceof HTMLElement && focoAnterior.isConnected) focoAnterior.focus({ preventScroll: true });
    };
  }, [aberto]);

  if (!aberto) return null;

  return (
    <div
      className={juntarClasses(
        'fora-da-marca fixed inset-0 z-50 m-0! flex items-center justify-center bg-fundo/80 backdrop-blur-xs',
        tamanho === 'xl' ? 'sm:p-4' : 'p-4',
      )}
      role="presentation"
      onClick={aoFechar}
    >
      <div
        ref={painelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className={juntarClasses(
          'w-full rounded-lg border border-borda-forte bg-superficie flex flex-col max-h-full overflow-hidden outline-none',
          CLASSES_TAMANHO[tamanho],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-borda px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-texto">{titulo}</h2>
            {descricao && (
              <p className="mt-0.5 text-sm text-texto-suave">{descricao}</p>
            )}
          </div>
          <Botao
            variante="fantasma"
            tamanho="sm"
            apenasIcone
            icone="x"
            aria-label="Fechar janela"
            onClick={aoFechar}
          />
        </div>

        <div
          className={juntarClasses(
            'overflow-y-auto overscroll-contain',
            tamanho === 'xl' ? 'flex-1 bg-fundo p-4' : 'px-6 py-5',
          )}
        >
          {children}
        </div>

        {rodape && (
          <div className="flex items-center justify-end gap-2 border-t border-borda px-6 py-4">
            {rodape}
          </div>
        )}
      </div>
    </div>
  );
}
