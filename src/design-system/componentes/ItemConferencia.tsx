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
  className?: string;
}

/** um item que se confere e decide: a situação, o nome, os dados e a decisão na mesma linha; o resto embaixo */
export function ItemConferencia({ titulo, situacao, dados, acoes, children, className }: PropriedadesItemConferencia) {
  const m = MARCA[situacao];
  return (
    <section className={juntarClasses('space-y-3 rounded-2xl border border-borda px-4 py-3', className)}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <h3 className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">
          <MarcaSituacao tom={m.tom} rotulo={m.rotulo} rotuloOculto />
          <span className="min-w-0">{titulo}</span>
        </h3>
        {dados && <div className="flex flex-wrap items-center gap-x-6 gap-y-1">{dados}</div>}
        {acoes && <div className="ml-auto">{acoes}</div>}
      </div>
      {children}
    </section>
  );
}
