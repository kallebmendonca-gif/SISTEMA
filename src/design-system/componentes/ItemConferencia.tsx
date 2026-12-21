import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { MarcaSituacao } from './PainelMarca';

export type SituacaoConferencia = 'pendente' | 'aprovado' | 'reprovado';

const MARCA: Record<SituacaoConferencia, { tom: 'sucesso' | 'perigo' | 'pendente'; rotulo: string }> = {
  aprovado: { tom: 'sucesso', rotulo: 'Aprovado' },
  reprovado: { tom: 'perigo', rotulo: 'Reprovado' },
  pendente: { tom: 'pendente', rotulo: 'Pendente' },
};

export interface PropriedadesItemConferencia {
  titulo: ReactNode;
  situacao: SituacaoConferencia;
  /** dados curtos, na linha do título */
  dados?: ReactNode;
  /** a decisão, à direita do título */
  acoes?: ReactNode;
  /** o que vem embaixo: campos, motivo, histórico */
  children?: ReactNode;
  /** o item em foco numa lista (o documento aberto é o dele) */
  ativo?: boolean;
  /** numa lista: o item inteiro vira o botão que o põe em foco */
  aoSelecionar?: () => void;
  className?: string;
}

/** um item que se confere e decide: a situação, o nome, os dados e a decisão na mesma linha; o resto embaixo */
export function ItemConferencia({ titulo, situacao, dados, acoes, children, ativo, aoSelecionar, className }: PropriedadesItemConferencia) {
  const m = MARCA[situacao];
  // largo: decisão na linha do título; estreito: embaixo, depois do que se confere
  return (
    <section
      className={juntarClasses(
        '@container relative rounded-2xl border px-4 py-3 transition-colors',
        ativo ? 'border-borda-forte bg-superficie-elevada/50' : 'border-borda',
        aoSelecionar && 'hover:bg-superficie-elevada/40',
        className,
      )}
    >
      <div className="grid grid-cols-1 items-center gap-3 @xl:grid-cols-[auto_minmax(0,1fr)_auto] @xl:gap-x-6">
        <h3 className="flex min-w-0 items-center gap-2.5 text-sm font-semibold @xl:col-start-1 @xl:row-start-1">
          <MarcaSituacao tom={m.tom} rotulo={m.rotulo} rotuloOculto />
          {aoSelecionar ? (
            <button type="button" onClick={aoSelecionar} className="min-w-0 cursor-pointer text-left after:absolute after:inset-0 after:rounded-2xl">
              {titulo}
            </button>
          ) : (
            <span className="min-w-0">{titulo}</span>
          )}
        </h3>
        {dados && <div className="flex flex-wrap items-center gap-x-4 gap-y-1 @xl:col-start-2 @xl:row-start-1">{dados}</div>}
        {children && <div className="min-w-0 space-y-3 @xl:col-span-3 @xl:row-start-2">{children}</div>}
        {acoes && (
          <div className="*:w-full [&_button]:flex-1 @xl:col-start-3 @xl:row-start-1 @xl:*:w-auto @xl:[&_button]:flex-none">{acoes}</div>
        )}
      </div>
    </section>
  );
}
