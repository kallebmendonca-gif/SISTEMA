import type { ReactNode } from 'react';
import { Abas, Botao } from '../componentes';
import type { ItemAba } from '../componentes';

export interface PropriedadesModeloFicha {
  titulo: string;
  subtitulo?: string;
  trilha?: string[];
  metadados?: string[];
  selos?: ReactNode;
  acoes?: ReactNode;
  aoVoltar?: () => void;
  rotuloVoltar?: string;
  abas?: {
    itens: ItemAba[];
    ativa: string;
    aoSelecionar: (id: string) => void;
  };
  children: ReactNode;
}

export function ModeloFicha({
  titulo,
  subtitulo,
  trilha,
  metadados,
  selos,
  acoes,
  aoVoltar,
  rotuloVoltar = 'Voltar',
  abas,
  children,
}: PropriedadesModeloFicha) {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-borda bg-superficie p-6">
        {(aoVoltar || (trilha && trilha.length > 0)) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            {aoVoltar && (
              <Botao
                variante="fantasma"
                tamanho="sm"
                icone="arrow-left"
                onClick={aoVoltar}
              >
                {rotuloVoltar}
              </Botao>
            )}
            {trilha && trilha.length > 0 && (
              <nav
                aria-label="Navegação estrutural"
                className="flex flex-wrap items-center gap-1.5 text-xs text-texto-suave"
              >
                {trilha.map((etapa, indice) => (
                  <span key={`${etapa}-${indice}`} className="inline-flex items-center gap-1.5">
                    {indice > 0 && <span aria-hidden="true">/</span>}
                    <span>{etapa}</span>
                  </span>
                ))}
              </nav>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-titulo text-2xl font-semibold tracking-tight text-texto">
                {titulo}
              </h1>
              {selos}
            </div>
            {subtitulo && (
              <p className="text-sm text-texto-suave">{subtitulo}</p>
            )}
            {metadados && metadados.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-texto-suave tabular-nums">
                {metadados.map((item, indice) => (
                  <span key={`${item}-${indice}`} className="inline-flex items-center gap-2">
                    {indice > 0 && <span aria-hidden="true">·</span>}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {acoes && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {acoes}
            </div>
          )}
        </div>
      </div>

      {abas && abas.itens.length > 0 && (
        <Abas
          itens={abas.itens}
          ativa={abas.ativa}
          aoSelecionar={abas.aoSelecionar}
        />
      )}

      <div className="space-y-5">{children}</div>
    </div>
  );
}
