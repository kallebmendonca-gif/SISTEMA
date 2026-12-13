import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';

export type TamanhoModal = 'sm' | 'md' | 'lg';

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
};

export function Modal({
  aberto,
  aoFechar,
  titulo,
  descricao,
  tamanho = 'md',
  rodape,
  children,
}: PropriedadesModal) {
  useEffect(() => {
    if (!aberto) return;
    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') aoFechar();
    }
    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [aberto, aoFechar]);

  if (!aberto) return null;

  return (
    <div
      className="fora-da-marca fixed inset-0 z-50 flex items-center justify-center p-4 bg-fundo/80 backdrop-blur-xs"
      role="presentation"
      onClick={aoFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className={juntarClasses(
          'w-full rounded-lg border border-borda-forte bg-superficie flex flex-col max-h-full',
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

        <div className="overflow-y-auto px-6 py-5">{children}</div>

        {rodape && (
          <div className="flex items-center justify-end gap-2 border-t border-borda px-6 py-4">
            {rodape}
          </div>
        )}
      </div>
    </div>
  );
}
