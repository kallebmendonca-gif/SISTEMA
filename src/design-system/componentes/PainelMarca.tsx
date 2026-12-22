import { createContext, useContext, useState } from 'react';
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

/*
 * Peças sobre a cor da marca (a do menu do escritório).
 * PainelMarca: bloco com título e ações nas pontas, abas num recorte claro no alto,
 * uma coluna lateral (fila) e o conteúdo. Dentro dele as cores vêm de .sobre-marca.
 */
export interface PropriedadesPainelMarca {
  abas?: ReactNode;
  titulo?: ReactNode;
  acoes?: ReactNode;
  lateral?: ReactNode;
  /** fila curta: vai para o alto, em grade, e o conteúdo usa a largura toda */
  lateralNoTopo?: boolean;
  /** a fila ao lado pode ficar estreita (só as iniciais), dando a largura ao item aberto */
  filaRecolhivel?: boolean;
  /** item aberto: a fila sai da tela e vira um painel; no alto, anterior / próximo */
  navegacao?: NavegacaoFila;
  children?: ReactNode;
  className?: string;
}

/** posição do item aberto na fila (1…total) e os passos */
export interface NavegacaoFila {
  posicao: number;
  total: number;
  aoAnterior?: () => void;
  aoProximo?: () => void;
  /** volta para a fila (fecha o item aberto) */
  aoVoltar: () => void;
}

/** posição do aberto na fila e os passos (sem passo nas pontas) */
export function navegacaoNaFila<T extends { id: string }>(
  lista: T[],
  abertoId: string | null,
  abrir: (id: string) => void,
  aoVoltar: () => void,
): NavegacaoFila | undefined {
  const i = abertoId ? lista.findIndex((x) => x.id === abertoId) : -1;
  if (i < 0) return undefined;
  return {
    posicao: i + 1,
    total: lista.length,
    aoAnterior: i > 0 ? () => abrir(lista[i - 1].id) : undefined,
    aoProximo: i < lista.length - 1 ? () => abrir(lista[i + 1].id) : undefined,
    aoVoltar,
  };
}

const ContextoFila = createContext<{ recolhida: boolean; alternar?: () => void }>({ recolhida: false });

/** até quantos itens a fila fica no alto (acima disso, coluna ao lado com a altura da tela) */
export const LIMITE_FILA_NO_TOPO = 6;
export function filaNoTopo(quantidade: number) {
  return quantidade <= LIMITE_FILA_NO_TOPO;
}

export function PainelMarca({ abas, titulo, acoes, lateral, lateralNoTopo, filaRecolhivel, navegacao, children, className }: PropriedadesPainelMarca) {
  const filaEmGaveta = Boolean(navegacao && lateral && children);
  const acoesComFila = filaEmGaveta ? (
    <>
      <PassosFila navegacao={navegacao!} />
      {acoes}
    </>
  ) : (
    acoes
  );
  const temCabecalho = Boolean(abas || titulo || acoesComFila);
  const [recolher, definirRecolher] = useState(true);
  const podeRecolher = Boolean(filaRecolhivel && !filaEmGaveta && !lateralNoTopo && lateral && children);
  const recolhida = podeRecolher && recolher;
  return (
    <div className={juntarClasses('sobre-marca rounded-painel bg-lateral px-3 pb-3', !temCabecalho && 'pt-3', className)}>
      {temCabecalho && (
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 pb-3 md:grid-cols-[1fr_auto_1fr] md:items-start">
          {abas && (
            <div className="col-span-2 flex justify-center md:col-span-1 md:col-start-2 md:row-start-1">
              {/* recorte: as abas ficam numa aba clara que entra pela borda de cima */}
              <div className="fora-da-marca rounded-b-painel bg-fundo px-2 pt-1 pb-2">{abas}</div>
            </div>
          )}
          <div className={juntarClasses('min-w-0 pl-2 md:col-start-1 md:row-start-1', abas ? 'md:pt-4' : 'pt-4')}>{titulo}</div>
          <div className={juntarClasses('flex items-center justify-end gap-2 md:col-start-3 md:row-start-1', abas ? 'md:pt-3' : 'pt-3')}>
            {acoesComFila}
          </div>
        </div>
      )}
      <div
        className={juntarClasses(
          'grid grid-cols-1 gap-3',
          !filaEmGaveta && !lateralNoTopo && Boolean(lateral && children) && (recolhida ? 'lg:grid-cols-[3.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[19rem_minmax(0,1fr)]'),
        )}
      >
        {!filaEmGaveta && (
          <ContextoFila.Provider value={{ recolhida, alternar: podeRecolher ? () => definirRecolher((r) => !r) : undefined }}>{lateral}</ContextoFila.Provider>
        )}
        {children && <div className="min-w-0">{children}</div>}
      </div>
    </div>
  );
}

/** ‹ 3 de 10 › e a volta para a fila */
function PassosFila({ navegacao }: { navegacao: NavegacaoFila }) {
  const { posicao, total, aoAnterior, aoProximo, aoVoltar } = navegacao;
  return (
    <div className="flex items-center gap-1">
      <Botao variante="fantasma" apenasIcone icone="chevron-left" onClick={aoAnterior} disabled={!aoAnterior} aria-label="Anterior" title="Anterior" />
      <span className="min-w-[4.5rem] text-center text-sm tabular-nums text-texto-suave">
        {posicao} de {total}
      </span>
      <Botao variante="fantasma" apenasIcone icone="chevron-right" onClick={aoProximo} disabled={!aoProximo} aria-label="Próximo" title="Próximo" />
      <Botao variante="fantasma" icone="list" onClick={aoVoltar}>
        Fila
      </Botao>
    </div>
  );
}

/** título do painel com a contagem ao lado */
export function TituloPainelMarca({ children, contagem }: { children: ReactNode; contagem?: number }) {
  return (
    <h3 className="font-titulo text-base font-semibold">
      {children}
      {contagem !== undefined && (
        <span className="ml-2 rounded-full bg-superficie-elevada px-2 py-0.5 text-xs tabular-nums">{contagem}</span>
      )}
    </h3>
  );
}

/**
 * fila: ao lado, fica parada e ocupa a altura da tela; no alto (emGrade), os itens se espalham em colunas.
 * No celular some quando há item aberto.
 */
export function ColunaFila({
  children,
  ocultarNoCelular,
  emGrade,
}: {
  children: ReactNode;
  ocultarNoCelular?: boolean;
  emGrade?: boolean;
}) {
  if (emGrade) {
    return (
      <div className={juntarClasses('grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-1.5', ocultarNoCelular && 'hidden lg:grid')}>
        {children}
      </div>
    );
  }
  return <ColunaLateral ocultarNoCelular={ocultarNoCelular}>{children}</ColunaLateral>;
}

function ColunaLateral({ children, ocultarNoCelular }: { children: ReactNode; ocultarNoCelular?: boolean }) {
  const { recolhida, alternar } = useContext(ContextoFila);
  return (
    <aside
      className={juntarClasses(
        'flex flex-col gap-2 self-start lg:sticky lg:top-[calc(var(--spacing-topo)+1.5rem)] lg:h-[calc(100vh-var(--spacing-topo)-3rem)]',
        ocultarNoCelular && 'hidden lg:flex',
      )}
    >
      {alternar && (
        <div className={juntarClasses('hidden lg:flex', recolhida ? 'justify-center' : 'justify-end')}>
          <Botao
            variante="fantasma"
            apenasIcone
            icone={recolhida ? 'panel-open' : 'panel-close'}
            onClick={alternar}
            aria-label={recolhida ? 'Abrir a fila' : 'Recolher a fila'}
            title={recolhida ? 'Abrir a fila' : 'Recolher a fila'}
          />
        </div>
      )}
      <div
        className={juntarClasses(
          'min-h-0 flex-1 space-y-1.5 overflow-y-auto py-0.5',
          recolhida ? '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : '-mx-1 px-1',
        )}
      >
        {children}
      </div>
    </aside>
  );
}

/** cartão do item aberto: fundo neutro, para as cores de situação (alerta, perigo, sucesso) não se confundirem com a marca */
export function CartaoDestaque({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={juntarClasses('@container fora-da-marca flex h-full flex-col gap-5 rounded-lg bg-superficie p-3 pb-5 text-texto [&>*:not(header)]:mx-2', className)}>
      {children}
    </section>
  );
}

/** pílula clara sobre a marca; com tom, um ponto na cor da situação */
export function Pilula({ children, suave, tom }: { children: ReactNode; suave?: boolean; tom?: TomSemantico }) {
  return (
    <span
      className={juntarClasses(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none',
        suave ? 'bg-superficie-elevada' : 'bg-primaria-suave text-primaria',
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
        'flex shrink-0 items-center justify-center rounded-full bg-primaria-suave font-semibold text-primaria',
        tamanho === 'sm' ? 'h-9 w-9 text-xs' : 'h-10 w-10 text-xs',
      )}
    >
      {iniciaisNome(nome)}
    </span>
  );
}

/** item da fila: nome, linha de apoio e pílula; o escolhido fica na cor do cartão aberto (recolhida, só as iniciais) */
export interface PropriedadesItemFila {
  nome: string;
  apoio?: ReactNode;
  pilula?: ReactNode;
  tomPilula?: TomSemantico;
  ativo?: boolean;
  aoClicar: () => void;
}

export function ItemFila({ nome, apoio, pilula, tomPilula, ativo, aoClicar: escolher }: PropriedadesItemFila) {
  const { recolhida } = useContext(ContextoFila);
  const aoClicar = escolher;
  if (recolhida) {
    return (
      <button
        type="button"
        onClick={aoClicar}
        aria-current={ativo || undefined}
        aria-label={nome}
        title={nome}
        className={juntarClasses(
          'relative flex w-full items-center justify-center rounded-lg py-2 transition-colors cursor-pointer',
          ativo ? 'fora-da-marca bg-superficie' : 'hover:bg-lateral-texto/10',
        )}
      >
        <AvatarIniciais nome={nome} />
        {pilula && tomPilula && (
          <span aria-hidden className={juntarClasses('absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-lateral', COR_PONTO[tomPilula])} />
        )}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-current={ativo || undefined}
      className={juntarClasses(
        'flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors cursor-pointer',
        ativo
          ? 'fora-da-marca bg-superficie'
          : 'bg-superficie hover:bg-superficie-elevada',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{nome}</span>
        {apoio && <span className="block truncate text-xs text-texto-suave">{apoio}</span>}
      </span>
      {pilula && (
        <Pilula suave={!ativo} tom={tomPilula}>
          {pilula}
        </Pilula>
      )}
    </button>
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

/** cartão em destaque vazio (nada na fila) */
export function DestaqueVazio({ icone = 'inbox', titulo }: { icone?: string; titulo: string }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg bg-superficie p-8 text-center">
      <Icone nome={icone} tamanho={28} className="text-texto-suave" />
      <p className="text-sm font-medium">{titulo}</p>
    </div>
  );
}
