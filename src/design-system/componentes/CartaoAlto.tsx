import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

/** cor da lingueta na borda direita */
export type TomLingueta = 'primaria' | 'sucesso' | 'perigo';

const CLASSE_LINGUETA: Record<TomLingueta, string> = {
  primaria: 'bg-primaria',
  sucesso: 'bg-sucesso',
  perigo: 'bg-perigo',
};

export interface PropriedadesCartaoAlto {
  children: ReactNode;
  /** marca: o vinho da identidade, com o emblema vazando (o destaque do Início) */
  variante?: 'superficie' | 'marca';
  /** a lingueta na borda direita, na cor da situação */
  lingueta?: TomLingueta;
  aoClicar?: () => void;
  className?: string;
}

/** o cartão do sistema (o do Início): alto, arredondado, conteúdo nas pontas, a lingueta na borda */
export function CartaoAlto({ children, variante = 'superficie', lingueta, aoClicar, className }: PropriedadesCartaoAlto) {
  const classes = juntarClasses(
    'group relative flex min-h-40 flex-col justify-between gap-4 rounded-[1.5rem] p-5 text-left',
    variante === 'marca' ? 'sobre-marca overflow-hidden bg-lateral shadow-md' : 'border border-borda bg-superficie shadow-sm',
    lingueta && 'pr-8',
    aoClicar && 'cursor-pointer transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md',
    className,
  );
  const marca = lingueta && (
    <span
      aria-hidden
      className={juntarClasses(
        'absolute top-1/2 -right-px h-16 w-2 -translate-y-1/2 rounded-l-full transition-[height] duration-200',
        aoClicar && 'group-hover:h-24',
        CLASSE_LINGUETA[lingueta],
      )}
    />
  );
  return aoClicar ? (
    <button type="button" onClick={aoClicar} className={classes}>
      {marca}
      {children}
    </button>
  ) : (
    <section className={classes}>
      {marca}
      {children}
    </section>
  );
}
