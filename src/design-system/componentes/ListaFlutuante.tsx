import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';

export interface PropriedadesListaFlutuante {
  rotulo?: string;
  /** mais de uma opção pode ficar marcada */
  multipla?: boolean;
  /** no lugar das opções: carregando, nada encontrado */
  mensagem?: string;
  children?: ReactNode;
}

/** a lista que abre embaixo de um campo de busca; o pai precisa ser relative */
export function ListaFlutuante({ rotulo, multipla, mensagem, children }: PropriedadesListaFlutuante) {
  return (
    <ul
      role="listbox"
      aria-label={rotulo}
      aria-multiselectable={multipla || undefined}
      className="fora-da-marca absolute left-0 right-0 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-padrao border border-borda bg-superficie py-1 shadow-flutuante"
    >
      {mensagem ? <li className="px-3 py-2 text-xs text-texto-suave">{mensagem}</li> : children}
    </ul>
  );
}

export interface PropriedadesOpcaoFlutuante {
  selecionada?: boolean;
  /** antes do texto (ex.: a caixinha de marcar) */
  antes?: ReactNode;
  /** embaixo do texto */
  detalhe?: ReactNode;
  /** depois do texto; por padrão, o visto quando selecionada */
  depois?: ReactNode;
  /** a última opção, que inclui o que foi digitado */
  incluir?: boolean;
  aoEscolher: () => void;
  children: ReactNode;
}

export function OpcaoFlutuante({ selecionada = false, antes, detalhe, depois, incluir, aoEscolher, children }: PropriedadesOpcaoFlutuante) {
  return (
    <li role="option" aria-selected={selecionada}>
      <button
        type="button"
        // o campo não perde o foco ao clicar na opção
        onMouseDown={(e) => e.preventDefault()}
        onClick={aoEscolher}
        className={juntarClasses(
          'flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-superficie-elevada',
          incluir && 'border-t border-borda',
          selecionada || incluir ? 'font-medium text-primaria' : 'text-texto',
        )}
      >
        {incluir ? <Icone nome="plus" tamanho={14} className="shrink-0" /> : antes}
        <span className="min-w-0 flex-1">
          <span className="block truncate">{children}</span>
          {detalhe && <span className="block truncate text-xs font-normal tabular-nums text-texto-suave">{detalhe}</span>}
        </span>
        {depois === undefined ? selecionada && !antes && <Icone nome="check" tamanho={14} className="shrink-0" /> : depois}
      </button>
    </li>
  );
}
