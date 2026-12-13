import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';

export interface PropriedadesGaveta {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  lado?: 'esquerda' | 'direita';
  rodape?: ReactNode;
  children: ReactNode;
}

export function Gaveta({
  aberto,
  aoFechar,
  titulo,
  descricao,
  lado = 'direita',
  rodape,
  children,
}: PropriedadesGaveta) {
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
      className={juntarClasses(
        'fora-da-marca fixed inset-0 z-50 flex bg-fundo/80 backdrop-blur-xs',
        lado === 'direita' ? 'justify-end' : 'justify-start',
      )}
      role="presentation"
      onClick={aoFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className={juntarClasses(
          'flex h-full w-full max-w-md flex-col bg-superficie border-borda-forte',
          lado === 'direita' ? 'border-l' : 'border-r',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-borda px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-texto truncate">
              {titulo}
            </h2>
            {descricao && (
              <p className="mt-0.5 text-xs text-texto-suave">{descricao}</p>
            )}
          </div>
          <Botao
            variante="fantasma"
            tamanho="sm"
            apenasIcone
            icone="x"
            aria-label="Fechar painel"
            onClick={aoFechar}
          />
        </div>

        <div className="flex-1 overflow-y-auto p-5">{children}</div>

        {rodape && (
          <div className="flex items-center justify-end gap-2 border-t border-borda px-5 py-4">
            {rodape}
          </div>
        )}
      </div>
    </div>
  );
}
