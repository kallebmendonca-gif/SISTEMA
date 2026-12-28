import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';

export type VarianteBotao = 'primaria' | 'secundaria' | 'fantasma' | 'perigo';
export type TamanhoBotao = 'sm' | 'md' | 'lg';

interface AparenciaBotao {
  variante?: VarianteBotao;
  tamanho?: TamanhoBotao;
  icone?: string;
  iconeDireita?: string;
  apenasIcone?: boolean;
  children?: ReactNode;
}

export interface PropriedadesBotao
  extends AparenciaBotao,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  carregando?: boolean;
}

export interface PropriedadesBotaoLink
  extends AparenciaBotao,
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> {
  href: string;
  /** abre em outra aba */
  externo?: boolean;
}

const CLASSES_VARIANTE: Record<VarianteBotao, string> = {
  primaria:
    'botao-primaria bg-primaria text-primaria-texto border border-transparent hover:bg-primaria-hover',
  secundaria:
    'botao-secundaria bg-superficie text-texto border border-borda-forte hover:bg-superficie-elevada',
  fantasma:
    'botao-fantasma bg-transparent text-texto-suave border border-transparent hover:bg-superficie-elevada hover:text-texto',
  perigo:
    'botao-perigo bg-perigo-suave text-perigo border border-perigo/30 hover:bg-perigo hover:text-primaria-texto',
};

const CLASSES_TAMANHO: Record<TamanhoBotao, string> = {
  sm: 'h-botao-sm px-3 text-xs gap-1.5',
  md: 'h-botao px-4 text-sm gap-2',
  lg: 'h-botao-lg px-5 text-sm gap-2',
};

const CLASSES_APENAS_ICONE: Record<TamanhoBotao, string> = {
  sm: 'h-botao-sm w-8 px-0',
  md: 'h-botao w-9 px-0',
  lg: 'h-botao-lg w-11 px-0',
};

const CLASSES_BASE =
  'botao inline-flex items-center justify-center rounded-padrao font-medium whitespace-nowrap shrink-0 transition-colors duration-150';

/** link com aparência de botão: baixar, abrir em outra aba (nunca um Botao dentro de um link) */
export function BotaoLink({
  variante = 'primaria',
  tamanho = 'md',
  icone,
  iconeDireita,
  apenasIcone = false,
  externo,
  className,
  children,
  ...resto
}: PropriedadesBotaoLink) {
  const tamanhoIcone = tamanho === 'sm' ? 14 : 16;
  return (
    <a
      {...(externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={juntarClasses(
        CLASSES_BASE,
        CLASSES_VARIANTE[variante],
        apenasIcone ? CLASSES_APENAS_ICONE[tamanho] : CLASSES_TAMANHO[tamanho],
        className,
      )}
      {...resto}
    >
      {icone && <Icone nome={icone} tamanho={tamanhoIcone} />}
      {children}
      {iconeDireita && <Icone nome={iconeDireita} tamanho={tamanhoIcone} />}
    </a>
  );
}

export function Botao({
  variante = 'primaria',
  tamanho = 'md',
  icone,
  iconeDireita,
  carregando = false,
  apenasIcone = false,
  disabled,
  className,
  type = 'button',
  children,
  ...resto
}: PropriedadesBotao) {
  const desabilitado = disabled || carregando;
  const tamanhoIcone = tamanho === 'sm' ? 14 : 16;

  return (
    <button
      type={type}
      disabled={desabilitado}
      aria-busy={carregando || undefined}
      className={juntarClasses(
        CLASSES_BASE,
        'disabled:opacity-50 disabled:cursor-not-allowed',
        CLASSES_VARIANTE[variante],
        apenasIcone ? CLASSES_APENAS_ICONE[tamanho] : CLASSES_TAMANHO[tamanho],
        className,
      )}
      {...resto}
    >
      {carregando ? (
        <Icone nome="loader" tamanho={tamanhoIcone} className="animate-spin" />
      ) : (
        icone && <Icone nome={icone} tamanho={tamanhoIcone} />
      )}
      {children}
      {!carregando && iconeDireita && (
        <Icone nome={iconeDireita} tamanho={tamanhoIcone} />
      )}
    </button>
  );
}
