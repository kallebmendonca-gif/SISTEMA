import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Botao } from './Botao';
import { EstadoCarregando } from './EstadoCarregando';
import { EstadoErro } from './EstadoErro';
import { DetalheMesa, ListaMesa, useItemMesa, type ItemMesa, type PropriedadesListaMesa } from './Mesa';
import { Modal } from './Modal';
import { useModoEdicao } from './ModoEdicao';

/** a chave do registro ainda não salvo */
const NOVO = 'novo';

export interface EdicaoRegistro<T> {
  mudar: (mudanca: Partial<T>) => void;
  erro: (campo: string) => string | undefined;
  salvando: boolean;
}

export interface PropriedadesMesaRegistros<T extends { chave: string }> extends Pick<PropriedadesListaMesa, 'filtro' | 'detalheLargo'> {
  titulo: string;
  /** o registro no singular: "Cargo" */
  tipo: string;
  vazio: string;
  itens: T[];
  carregando?: boolean;
  erro?: string | null;
  aoTentarNovamente?: () => void;
  podeEditar: boolean;
  /** quando só alguns se alteram */
  editavel?: (item: T) => boolean;
  /** sem ele, não se inclui */
  novo?: () => Omit<T, 'chave'>;
  /** grava e devolve a chave do registro */
  salvar: (item: T, ehNovo: boolean) => Promise<string>;
  /** o que perguntar antes de gravar; nulo grava direto */
  confirmar?: (item: T, salvo: T) => string | null;
  linha: (item: T) => Omit<ItemMesa, 'chave'>;
  destaque?: (item: T) => ReactNode;
  leitura: (item: T) => ReactNode;
  edicao: (item: T, ed: EdicaoRegistro<T>) => ReactNode;
  acoes?: (item: T) => ReactNode;
  aoRemover?: (item: T) => void;
}

/** Registros que se salvam um a um, na mesa: a lista à esquerda e o aberto à direita. */
export function MesaRegistros<T extends { chave: string }>(p: PropriedadesMesaRegistros<T>) {
  // com a lista à vista, recarregar não a tira da tela
  if (p.erro && p.itens.length === 0) return <EstadoErro mensagem={p.erro} aoTentarNovamente={p.aoTentarNovamente} />;
  if (p.carregando && p.itens.length === 0) return <EstadoCarregando />;
  return <Registros {...p} />;
}

function Registros<T extends { chave: string }>({
  titulo,
  tipo,
  vazio,
  itens,
  podeEditar,
  editavel = () => true,
  novo,
  salvar,
  confirmar,
  linha,
  destaque,
  leitura,
  edicao,
  acoes,
  aoRemover,
  filtro,
  detalheLargo,
}: PropriedadesMesaRegistros<T>) {
  const [incluindo, definirIncluindo] = useState<T | null>(null);
  const [pergunta, definirPergunta] = useState<string | null>(null);
  const editar = useRef<() => void>(() => undefined);
  const vistos = incluindo ? [...itens, incluindo] : itens;
  const mesa = useItemMesa(vistos, () => editar.current());
  const x = mesa.escolhido;
  const ed = useModoEdicao<T | null>(x);
  editar.current = ed.editar;
  const ehNovo = x?.chave === NOVO;
  const atual = ed.editando && ed.rascunho?.chave === x?.chave ? ed.rascunho : x;

  // desistiu do novo (Cancelar, ou ao escolher outro): ele sai da lista
  useEffect(() => {
    if (incluindo && !ed.editando) definirIncluindo(null);
  }, [incluindo, ed.editando]);

  async function gravar() {
    definirPergunta(null);
    let chave = '';
    const deuCerto = await ed.executarSalvamento(async (r) => {
      if (r) chave = await salvar(r, ehNovo);
    });
    if (deuCerto && ehNovo) {
      definirIncluindo(null);
      mesa.abrir(chave);
    }
  }

  return (
    <>
      <ListaMesa
        titulo={titulo}
        quantos={itens.length}
        itens={vistos.map((i) => ({ chave: i.chave, ...linha(i === x && atual ? atual : i) }))}
        escolhido={x?.chave ?? null}
        aberto={mesa.aberto}
        aoEscolher={mesa.escolher}
        vazio={vazio}
        filtro={filtro}
        detalheLargo={detalheLargo}
        acoes={
          podeEditar &&
          novo && (
            <Botao
              icone="plus"
              disabled={ed.salvando || ehNovo}
              onClick={() => {
                const item = { ...novo(), chave: NOVO } as T;
                mesa.incluir(NOVO, () => {
                  definirIncluindo(item);
                  ed.atualizar(item);
                });
              }}
            >
              {tipo}
            </Botao>
          )
        }
      >
        {x && atual && (
          <DetalheMesa
            key={x.chave}
            tipo={tipo}
            titulo={linha(atual).titulo}
            destaque={destaque?.(atual)}
            podeEditar={podeEditar && editavel(x)}
            editando={ed.editando}
            outroEmEdicao={ed.outroEmEdicao}
            mudou={ed.mudou}
            salvando={ed.salvando}
            erroGeral={ed.erroGeral}
            aoEditar={ed.editar}
            aoCancelar={ed.cancelar}
            aoSalvar={() => {
              const texto = ehNovo ? null : confirmar?.(atual, x);
              if (texto) definirPergunta(texto);
              else void gravar();
            }}
            aoRemover={aoRemover && !ehNovo ? () => aoRemover(x) : undefined}
            aoFechar={mesa.fechar}
            acoes={acoes?.(x)}
            leitura={leitura(x)}
            edicao={edicao(atual, {
              salvando: ed.salvando,
              erro: (campo) => ed.erros[campo],
              mudar: (mudanca) => {
                ed.atualizar((a) => (a ? { ...a, ...mudanca } : a));
                ed.limparErro(...Object.keys(mudanca));
              },
            })}
          />
        )}
      </ListaMesa>
      <Modal
        aberto={pergunta !== null}
        aoFechar={() => definirPergunta(null)}
        titulo="Confirmar alteração"
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirPergunta(null)}>
              Cancelar
            </Botao>
            <Botao onClick={() => void gravar()}>Confirmar</Botao>
          </>
        }
      >
        <p className="text-sm">{pergunta}</p>
      </Modal>
    </>
  );
}
