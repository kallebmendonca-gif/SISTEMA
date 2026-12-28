import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { Icone } from './Icone';
import type { TomSemantico } from './Selo';

const COR_PONTO: Record<TomSemantico, string> = {
  neutro: 'bg-texto-suave',
  info: 'bg-info',
  sucesso: 'bg-sucesso',
  alerta: 'bg-alerta',
  perigo: 'bg-perigo',
  marca: 'bg-primaria',
};
import { iniciaisNome } from '../utilitarios/pessoas';

/** posição do item aberto na fila (1…total) e os passos */
export interface NavegacaoFila {
  posicao: number;
  total: number;
  aoAnterior?: () => void;
  aoProximo?: () => void;
}

/** posição do aberto na fila e os passos (sem passo nas pontas) */
export function navegacaoNaFila<T extends { id: string }>(
  lista: T[],
  abertoId: string | null,
  abrir: (id: string) => void,
): NavegacaoFila | undefined {
  const i = abertoId ? lista.findIndex((x) => x.id === abertoId) : -1;
  if (i < 0) return undefined;
  return {
    posicao: i + 1,
    total: lista.length,
    aoAnterior: i > 0 ? () => abrir(lista[i - 1].id) : undefined,
    aoProximo: i < lista.length - 1 ? () => abrir(lista[i + 1].id) : undefined,
  };
}

/** item aberto a partir de uma lista: a volta à esquerda, anterior e próximo à direita, e o item na largura toda */
export interface PropriedadesPainelItemAberto {
  /** o nome da lista para onde se volta */
  rotuloVoltar: string;
  aoVoltar: () => void;
  navegacao?: NavegacaoFila;
  children: ReactNode;
}

export function PainelItemAberto({ rotuloVoltar, aoVoltar, navegacao, children }: PropriedadesPainelItemAberto) {
  return (
    <div className="space-y-3">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <Botao variante="fantasma" icone="arrow-left" onClick={aoVoltar}>
          {rotuloVoltar}
        </Botao>
        {navegacao && navegacao.total > 1 && <PassosFila navegacao={navegacao} />}
      </div>
      {children}
    </div>
  );
}

/** ‹ 3 de 10 › */
export function PassosFila({ navegacao }: { navegacao: NavegacaoFila }) {
  const { posicao, total, aoAnterior, aoProximo } = navegacao;
  return (
    <div className="flex items-center gap-1">
      <Botao variante="fantasma" apenasIcone icone="chevron-left" onClick={aoAnterior} disabled={!aoAnterior} aria-label="Anterior" title="Anterior" />
      <span className="min-w-[4.5rem] text-center text-sm tabular-nums text-texto-suave">
        {posicao} de {total}
      </span>
      <Botao variante="fantasma" apenasIcone icone="chevron-right" onClick={aoProximo} disabled={!aoProximo} aria-label="Próximo" title="Próximo" />
    </div>
  );
}

/** cartão do item aberto: fundo neutro, para as cores de situação (alerta, perigo, sucesso) não se confundirem com a marca */
export function CartaoDestaque({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={juntarClasses('@container flex h-full flex-col gap-5 rounded-lg bg-superficie p-3 pb-5 text-texto [&>*:not(header)]:mx-2', className)}>
      {children}
    </section>
  );
}

/** pílula; com tom, um ponto na cor da situação */
export function Pilula({ children, suave, tom }: { children: ReactNode; suave?: boolean; tom?: TomSemantico }) {
  return (
    <span
      className={juntarClasses(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none',
        suave ? 'bg-superficie-elevada text-texto' : 'bg-texto text-fundo',
      )}
    >
      {tom && <span aria-hidden className={juntarClasses('h-2 w-2 rounded-full', COR_PONTO[tom])} />}
      {children}
    </span>
  );
}

/** avatar com iniciais */
export function AvatarIniciais({ nome, tamanho = 'md' }: { nome: string; tamanho?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={juntarClasses(
        'flex shrink-0 items-center justify-center rounded-full bg-superficie-elevada font-semibold text-texto',
        tamanho === 'sm' ? 'h-9 w-9 text-xs' : 'h-10 w-10 text-xs',
      )}
    >
      {iniciaisNome(nome)}
    </span>
  );
}

/** rótulo pequeno em cima e o valor; com nome, mostra o avatar */
export function DadoRotulado({
  rotulo,
  valor,
  detalhe,
  avatar,
}: {
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
  avatar?: string;
}) {
  return (
    <div className="min-w-0">
      <span className="text-xs text-texto-suave">{rotulo}</span>
      <div className="mt-1 flex items-center gap-2.5">
        {avatar && <AvatarIniciais nome={avatar} tamanho="sm" />}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{valor}</p>
          {detalhe && <p className="truncate text-xs tabular-nums text-texto-suave">{detalhe}</p>}
        </div>
      </div>
    </div>
  );
}

/** cabeçalho do cartão em destaque: título grande à esquerda e dados nas colunas */
export function CabecalhoDestaque({
  rotulo,
  titulo,
  pilulas,
  apoio,
  dados,
  antes,
}: {
  rotulo?: string;
  titulo: ReactNode;
  pilulas?: ReactNode;
  apoio?: ReactNode;
  dados?: ReactNode;
  antes?: ReactNode;
}) {
  return (
    <header className="space-y-3 border-b border-borda px-2 pb-4 pt-1 text-texto">
      {antes}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          {rotulo && <span className="text-xs text-texto-suave">{rotulo}</span>}
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate font-titulo text-xl font-semibold tracking-tight">{titulo}</h2>
            {pilulas}
          </div>
          {apoio && <p className="mt-0.5 truncate text-xs tabular-nums text-texto-suave">{apoio}</p>}
        </div>
        {dados && <div className="flex flex-wrap items-center gap-x-8 gap-y-3">{dados}</div>}
      </div>
    </header>
  );
}

/** marca de situação: círculo com ícone e o rótulo (com rotuloOculto, só o círculo; o rótulo fica para leitores de tela) */
export function MarcaSituacao({
  tom,
  rotulo,
  rotuloOculto,
}: {
  tom: 'sucesso' | 'perigo' | 'pendente' | 'alerta';
  rotulo: string;
  rotuloOculto?: boolean;
}) {
  const classe =
    tom === 'sucesso' ? 'bg-sucesso text-sobre-situacao' : tom === 'perigo' ? 'bg-perigo text-sobre-situacao' : tom === 'alerta' ? 'bg-alerta text-sobre-situacao' : 'border border-dashed border-borda-forte';
  return (
    <span className="flex items-center gap-2 text-xs font-medium text-texto-suave">
      <span className={juntarClasses('flex h-5 w-5 items-center justify-center rounded-full', classe)}>
        {tom === 'sucesso' && <Icone nome="check" tamanho={12} />}
        {tom === 'perigo' && <Icone nome="x" tamanho={12} />}
        {tom === 'alerta' && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      </span>
      <span className={rotuloOculto ? 'sr-only' : undefined}>{rotulo}</span>
    </span>
  );
}

/** barra de fechamento: números à esquerda, decisão à direita */
export interface ItemPlacar {
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
}

export function BarraDecisao({
  placar,
  esquerda,
  fixa,
  children,
}: {
  placar: ItemPlacar[];
  /** ação secundária, à esquerda (ex.: Encerrar) */
  esquerda?: ReactNode;
  /** presa ao pé da tela enquanto se rola */
  fixa?: boolean;
  children?: ReactNode;
}) {
  return (
    <footer
      data-acoes-validacao="true"
      className={juntarClasses(
        'mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-borda pt-4',
        fixa && 'sticky bottom-0 z-10 -mb-5 bg-superficie pb-5',
      )}
    >
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        {esquerda && <div className="flex items-center gap-2">{esquerda}</div>}
        {placar.map((p) => (
          <div key={p.rotulo}>
            <span className="text-xs text-texto-suave">{p.rotulo}</span>
            <p className="font-titulo text-xl font-semibold tabular-nums">{p.valor}</p>
            {p.detalhe && <p className="text-xs tabular-nums text-texto-suave">{p.detalhe}</p>}
          </div>
        ))}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </footer>
  );
}
