import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesBloco extends HTMLAttributes<HTMLElement> {
  como?: 'div' | 'li' | 'ul' | 'dl' | 'p' | 'details' | 'section';
  /**
   * linha: conteúdo nas pontas (com className="flex-wrap" quando pode quebrar); pilha: um embaixo do outro; lista: itens separados por linha, sem respiro próprio;
   * livre: sem respiro (o conteúdo tem o seu). Sem disposição, só o respiro.
   */
  disposicao?: 'linha' | 'pilha' | 'lista' | 'livre';
  /** fundo levemente destacado */
  suave?: boolean;
  /** o item em questão entre os outros */
  destaque?: boolean;
  /** item desligado ou cancelado */
  inativo?: boolean;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

const CLASSES_DISPOSICAO = {
  linha: 'flex items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5',
  pilha: 'space-y-2 p-3',
  lista: 'divide-y divide-borda',
  livre: '',
};

/** caixa de um tom acima dentro de um cartão, modal ou formulário; sobre o fundo da página, usar Cartao */
export function Bloco({ como = 'div', disposicao, suave, destaque, inativo, className, children, ...resto }: PropriedadesBloco) {
  const Elemento = como as 'div';
  return (
    <Elemento
      className={juntarClasses(
        'rounded-padrao text-sm',
        destaque ? 'bg-superficie-elevada ring-2 ring-texto' : suave ? 'bg-superficie-elevada/40' : 'bg-superficie-elevada/70',
        disposicao ? CLASSES_DISPOSICAO[disposicao] : 'px-3 py-2.5',
        inativo && 'opacity-70',
        className,
      )}
      {...resto}
    >
      {children}
    </Elemento>
  );
}
