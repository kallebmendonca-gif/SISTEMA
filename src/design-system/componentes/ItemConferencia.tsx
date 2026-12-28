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
  /** a decisão: só no item aberto, embaixo do que se confere */
  acoes?: ReactNode;
  /** o que se confere: campos, motivo, versões anteriores */
  children?: ReactNode;
  /** o item da vez: fica destacado e aberto */
  ativo?: boolean;
  /** recolhido: a linha inteira vira o botão que o abre */
  aoSelecionar?: () => void;
  className?: string;
}

/** um item da lista de conferência: a situação e o nome numa linha; aberto, o que se confere e a decisão */
export function ItemConferencia({ titulo, situacao, acoes, children, ativo, aoSelecionar, className }: PropriedadesItemConferencia) {
  const m = MARCA[situacao];
  return (
    <section
      aria-current={ativo ? 'step' : undefined}
      className={juntarClasses(
        'relative flex scroll-mt-[calc(var(--spacing-topo)+1rem)] scroll-mb-4 flex-col rounded-padrao px-3 transition-colors',
        ativo ? 'gap-3 bg-superficie-elevada py-3' : 'gap-1.5 py-2',
        aoSelecionar && 'hover:bg-superficie-elevada/60',
        className,
      )}
    >
      <h3 className={juntarClasses('flex min-w-0 items-center gap-2.5 text-sm', ativo ? 'font-semibold' : 'font-medium')}>
        <MarcaSituacao tom={m.tom} rotulo={m.rotulo} rotuloOculto />
        {aoSelecionar ? (
          <button type="button" onClick={aoSelecionar} className="min-w-0 cursor-pointer text-left after:absolute after:inset-0 after:rounded-padrao">
            {titulo}
          </button>
        ) : (
          <span className="min-w-0">{titulo}</span>
        )}
      </h3>
      {children && <div className="min-w-0 space-y-3 empty:hidden">{children}</div>}
      {acoes && <div className="flex gap-2 *:flex-1">{acoes}</div>}
    </section>
  );
}
