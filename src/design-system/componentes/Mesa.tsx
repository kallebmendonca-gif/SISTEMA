import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { iniciais } from '../utilitarios/iniciais';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Icone } from './Icone';
import { Mensagem } from './Mensagem';
import { Modal } from './Modal';
import { useGuardaEdicao, type EdicaoCartao } from './ModoEdicao';
import { BotaoPilula } from './Nova';

/* A mesa: seções, lista e item aberto num painel da altura da tela. A lista rola por dentro; a página não cresce. */

export interface SecaoMesa<Id extends string = string> {
  id: Id;
  rotulo: string;
  icone: string;
  /** quantas escolhas faltam */
  pendentes?: number;
}

export interface GrupoMesa<Id extends string = string> {
  titulo: string;
  secoes: Array<SecaoMesa<Id>>;
}

export interface PropriedadesMesa<Id extends string> {
  rotulo: string;
  grupos: Array<GrupoMesa<Id>>;
  ativa: Id;
  aoEscolher: (id: Id) => void;
  children: ReactNode;
}

export function Mesa<Id extends string>({ rotulo, grupos, ativa, aoEscolher, children }: PropriedadesMesa<Id>) {
  const secoesRef = useRef<HTMLElement>(null);
  // as seções rolam (de lado, no celular): a aberta fica à vista, sem mover a página
  useEffect(() => {
    const nav = secoesRef.current;
    const atual = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !atual) return;
    const [a, n] = [atual.getBoundingClientRect(), nav.getBoundingClientRect()];
    nav.scrollLeft += a.left - n.left - 10;
    if (a.bottom > n.bottom) nav.scrollTop += a.bottom - n.bottom + 16;
    else if (a.top < n.top) nav.scrollTop -= n.top - a.top + 16;
  }, [ativa]);

  return (
    <div className="nova-mesa">
      <nav ref={secoesRef} className="mesa-secoes" aria-label={rotulo}>
        {grupos
          .filter((g) => g.secoes.length > 0)
          .map((g) => (
            <div key={g.titulo}>
              <h2>{g.titulo}</h2>
              {g.secoes.map((s) => (
                <button key={s.id} type="button" aria-current={s.id === ativa ? 'page' : undefined} onClick={() => aoEscolher(s.id)}>
                  <Icone nome={s.icone} tamanho={16} />
                  <span>{s.rotulo}</span>
                  {Boolean(s.pendentes) && <em aria-label={`${s.pendentes} a definir`}>{s.pendentes}</em>}
                </button>
              ))}
            </div>
          ))}
      </nav>
      {children}
    </div>
  );
}

/** a seção que é um formulário: os cartões dela, sem moldura própria */
export function MesaFormulario({ children }: { children: ReactNode }) {
  return <div className="mesa-formulario">{children}</div>;
}

export interface ItemMesa {
  chave: string;
  titulo: string;
  apoio?: ReactNode;
  icone?: string;
  /** no lugar do ícone (o código da conta) */
  marca?: string;
  inativo?: boolean;
  /** a chave do grupo que o contém: só aparece com o grupo aberto, ou na busca */
  pai?: string;
  /** só do grupo */
  filhos?: number;
}

export interface PropriedadesListaMesa {
  titulo: string;
  quantos: number;
  itens: ItemMesa[];
  escolhido: string | null;
  /** em tela estreita, o item aberto toma o lugar da lista */
  aberto: boolean;
  aoEscolher: (chave: string) => void;
  acoes?: ReactNode;
  filtro?: ReactNode;
  vazio: string;
  /** a linha que todo escritório tem, sempre por último e fora da edição */
  fixo?: string;
  /** o item tem tabela: ganha mais espaço que a lista */
  detalheLargo?: boolean;
  /** a busca é no servidor, pelos filtros */
  semBusca?: boolean;
  /** depois do último item: carregar mais */
  rodape?: ReactNode;
  /** o item aberto */
  children?: ReactNode;
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MINIMO_BUSCA = 8;

export function ListaMesa({ titulo, quantos, itens, escolhido, aberto, aoEscolher, acoes, filtro, vazio, fixo, detalheLargo, semBusca, rodape, children }: PropriedadesListaMesa) {
  const [busca, definirBusca] = useState('');
  const listaRef = useRef<HTMLUListElement>(null);
  const primeira = useRef(true);

  const termo = semAcento(busca.trim());
  const grupoAberto = itens.find((i) => i.chave === escolhido)?.pai ?? escolhido;
  const achou = (i: ItemMesa) => semAcento(`${i.marca ?? ''} ${i.titulo}`).includes(termo);
  const vistos = termo
    ? itens.filter((i) => achou(i) || (i.filhos !== undefined && itens.some((f) => f.pai === i.chave && achou(f))))
    : itens.filter((i) => !i.pai || i.pai === grupoAberto);

  // o item novo aparece mesmo com a lista rolada; na primeira vez a página fica onde está
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    listaRef.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [escolhido]);

  return (
    <div className="mesa-area" data-aberto={aberto || undefined} data-largo={detalheLargo || undefined}>
      <section className="mesa-lista" aria-label={titulo}>
        <header>
          <h2>
            {titulo} <small>({quantos.toLocaleString('pt-BR')})</small>
          </h2>
          {acoes && <div className="flex items-center gap-2">{acoes}</div>}
        </header>
        {(filtro || (!semBusca && itens.length > MINIMO_BUSCA)) && (
          <div className="mesa-filtro">
            {filtro}
            {!semBusca && itens.length > MINIMO_BUSCA && (
              <Campo tipo="busca" aria-label={`Buscar em ${titulo}`} placeholder="Buscar" className="min-w-40 flex-1" valor={busca} aoMudar={definirBusca} />
            )}
          </div>
        )}
        {vistos.length === 0 && (termo || !fixo) ? (
          <p className="nova-vazio">{termo ? 'Nada encontrado' : vazio}</p>
        ) : (
          <ul ref={listaRef}>
            {vistos.map((i) => (
              <li key={i.chave}>
                <button
                  type="button"
                  className={juntarClasses('mesa-item', i.pai && 'filho', i.inativo && 'inativo')}
                  aria-current={i.chave === escolhido ? 'true' : undefined}
                  aria-expanded={i.filhos !== undefined ? Boolean(termo) || i.chave === grupoAberto : undefined}
                  onClick={() => aoEscolher(i.chave)}
                >
                  <span className="nova-bola" aria-hidden="true">
                    {i.marca || (i.icone ? <Icone nome={i.icone} tamanho={15} /> : iniciais(i.titulo))}
                  </span>
                  <strong>{i.titulo || 'Sem nome'}</strong>
                  {i.apoio && <small>{i.apoio}</small>}
                  {i.inativo && <small>Desativado</small>}
                  {i.filhos !== undefined && <small className="tabular-nums">{i.filhos}</small>}
                  <Icone nome={i.filhos !== undefined ? 'chevron-down' : 'chevron-right'} tamanho={15} className="mesa-ponta" />
                </button>
              </li>
            ))}
            {fixo && !termo && (
              <li className="mesa-item fixo">
                <span className="nova-bola" aria-hidden="true">
                  {iniciais(fixo)}
                </span>
                <strong>{fixo}</strong>
                <small>Fixo</small>
              </li>
            )}
            {rodape && <li className="flex justify-center pt-3">{rodape}</li>}
          </ul>
        )}
      </section>
      {children}
    </div>
  );
}

export interface PropriedadesDetalheMesa extends EdicaoCartao {
  /** o que ele é: "Conta", "Centro de custo" */
  tipo: string;
  titulo: string;
  /** o número ou a frase que resume o item */
  destaque?: ReactNode;
  leitura: ReactNode;
  edicao: ReactNode;
  acoes?: ReactNode;
  emUso?: boolean;
  /** só do item já salvo */
  aoRemover?: () => void;
  aoFechar: () => void;
}

/** o item aberto: em leitura, com Editar; ao editar, só os campos dele */
export function DetalheMesa({
  tipo,
  titulo,
  destaque,
  leitura,
  edicao,
  acoes,
  emUso,
  aoRemover,
  aoFechar,
  podeEditar,
  editando,
  outroEmEdicao,
  mudou,
  salvando,
  erroGeral,
  aoEditar,
  aoCancelar,
  aoSalvar,
}: PropriedadesDetalheMesa) {
  const [confirmando, definirConfirmando] = useState(false);
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();
  const submeter = (e: FormEvent) => {
    e.preventDefault();
    if (mudou && !salvando) void aoSalvar();
  };

  return (
    <aside className="mesa-detalhe" aria-label={titulo || tipo}>
      <div className="nova-painel heroi">
        <div className="flex min-h-10 items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <button type="button" className="mesa-voltar" aria-label="Voltar à lista" onClick={() => confirmarSaidaSeAlterado(aoFechar)}>
              <Icone nome="arrow-left" tamanho={18} />
            </button>
            <span className="rotulo">{tipo}</span>
          </span>
          {podeEditar && !editando && (
            <BotaoPilula tom="vidro" icone="edit" disabled={outroEmEdicao} onClick={aoEditar}>
              Editar
            </BotaoPilula>
          )}
        </div>
        <h3>{titulo || 'Sem nome'}</h3>
        {destaque}
      </div>
      {editando ? (
        <form onSubmit={submeter} noValidate>
          <div className="mesa-rolagem">
            {edicao}
            {erroGeral && <Mensagem tom="perigo">{erroGeral}</Mensagem>}
          </div>
          <footer>
            {emUso ? (
              <span className="mr-auto text-xs text-texto-suave">Em uso</span>
            ) : (
              aoRemover && (
                <Botao
                  variante="fantasma"
                  apenasIcone
                  icone="trash"
                  className="mr-auto"
                  aria-label={`Remover ${titulo || tipo}`}
                  title="Remover"
                  disabled={salvando}
                  onClick={() => definirConfirmando(true)}
                />
              )
            )}
            <Botao variante="secundaria" disabled={salvando} onClick={aoCancelar}>
              Cancelar
            </Botao>
            <Botao type="submit" variante="primaria" carregando={salvando} disabled={!mudou || salvando}>
              Salvar
            </Botao>
          </footer>
        </form>
      ) : (
        <>
          <dl className="mesa-rolagem">{leitura}</dl>
          {acoes && <footer>{acoes}</footer>}
        </>
      )}
      <Modal
        aberto={confirmando}
        aoFechar={() => definirConfirmando(false)}
        titulo={`Remover ${titulo || tipo}?`}
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              onClick={() => {
                definirConfirmando(false);
                aoRemover?.();
              }}
            >
              Remover
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">Não dá para desfazer</p>
      </Modal>
    </aside>
  );
}

/** qual item está aberto; trocar ou incluir com alteração pendente pergunta antes */
export function useItemMesa<T extends { chave: string }>(itens: T[], aoEditar: () => void) {
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();
  const [chave, definirChave] = useState<string | null>(null);
  const [aberto, definirAberto] = useState(false);
  const achado = itens.find((i) => i.chave === chave);
  const escolhido = achado ?? itens[0] ?? null;

  const chaves = useMemo(() => itens.map((i) => i.chave).join('|'), [itens]);
  const antes = useRef(new Set(itens.map((i) => i.chave)));
  // o item salvo pode ganhar outra chave: continua aberto; cancelado ou removido, volta à lista
  useEffect(() => {
    const anteriores = antes.current;
    antes.current = new Set(itens.map((i) => i.chave));
    if (chave === null || achado) return;
    const salvo = itens.find((i) => !anteriores.has(i.chave));
    definirChave(salvo?.chave ?? null);
    if (!salvo) definirAberto(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaves]);

  return {
    escolhido,
    aberto,
    fechar: () => definirAberto(false),
    /** o recém-salvo, sem perguntar */
    abrir: (nova: string) => {
      definirChave(nova);
      definirAberto(true);
    },
    escolher(nova: string) {
      if (nova === escolhido?.chave) {
        definirAberto(true);
        return;
      }
      confirmarSaidaSeAlterado(() => {
        definirChave(nova);
        definirAberto(true);
      });
    },
    limpar(depois: () => void) {
      confirmarSaidaSeAlterado(() => {
        definirChave(null);
        definirAberto(false);
        depois();
      });
    },
    incluir(nova: string, acrescentar: () => void) {
      confirmarSaidaSeAlterado(() =>
        // depois de o rascunho descartado sair de cena
        setTimeout(() => {
          aoEditar();
          acrescentar();
          definirChave(nova);
          definirAberto(true);
        }),
      );
    },
  };
}
