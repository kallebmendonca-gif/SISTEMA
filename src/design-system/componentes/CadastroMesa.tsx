import { useRef, type ReactNode } from 'react';
import { Alternador } from './Alternador';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { DetalheMesa, ListaMesa, useItemMesa, type ItemMesa, type PropriedadesListaMesa } from './Mesa';
import { CampoLeitura, type EdicaoCartao } from './ModoEdicao';

export interface ItemCadastro {
  chave: string;
  rotulo?: string;
  ativo?: boolean;
  emUso?: boolean;
}

/** o que os campos do item aberto precisam */
export interface EdicaoItem<T> {
  mudar: (mudanca: Partial<T>) => void;
  erro: (campo: string) => string | undefined;
  salvando: boolean;
  indice: number;
}

export interface PropriedadesCadastroMesa<T extends ItemCadastro> extends Pick<PropriedadesListaMesa, 'filtro' | 'fixo' | 'detalheLargo'> {
  titulo: string;
  /** o item no singular: "Setor" */
  tipo: string;
  genero?: 'm' | 'f';
  vazio: string;
  itens: T[];
  cartao: EdicaoCartao;
  erros: Record<string, string | undefined>;
  /** o começo das chaves de erro: `setores` em `setores.2.rotulo` */
  lista: string;
  /** quando a API nomeia o campo de outro jeito */
  chaveErro?: (indice: number, campo: string) => string;
  limparErro: (...chaves: string[]) => void;
  mudarLista: (fazer: (itens: T[]) => T[]) => void;
  /** sem ele, não se inclui */
  novo?: (chave: string) => T;
  prefixoNovo?: string;
  limite?: number;
  /** tira o item e salva; sem ele (ou no item novo), não se remove */
  remover?: (chave: string) => Promise<boolean>;
  removivel?: (item: T) => boolean;
  /** a ordem da lista vale: o item aberto sobe e desce */
  ordenavel?: boolean;
  /** o item em uso também não muda de nome */
  travarEmUso?: boolean;
  /** o nome do item, quando não é um campo Nome */
  nome?: (item: T) => string;
  rotuloNome?: string;
  maxNome?: number;
  /** o que muda na linha: apoio, ícone, marca */
  linha?: (item: T, indice: number) => Partial<ItemMesa>;
  /** a ordem em que aparecem, sem mexer na posição salva */
  ordenar?: (a: T, b: T) => number;
  destaque?: (item: T) => ReactNode;
  leitura?: (item: T) => ReactNode;
  edicao?: (item: T, ed: EdicaoItem<T>) => ReactNode;
}

/** Um cadastro da Configuração na mesa: a lista à esquerda, o item aberto à direita, um em edição por vez. */
export function CadastroMesa<T extends ItemCadastro>({
  titulo,
  tipo,
  genero = 'm',
  vazio,
  itens,
  cartao,
  erros,
  lista,
  chaveErro = (i, campo) => `${lista}.${i}.${campo}`,
  limparErro,
  mudarLista,
  novo,
  prefixoNovo = 'novo-',
  limite,
  remover,
  removivel = () => true,
  ordenavel,
  travarEmUso,
  nome,
  rotuloNome = 'Nome',
  maxNome = 80,
  linha,
  ordenar,
  destaque,
  leitura,
  edicao,
  ...daLista
}: PropriedadesCadastroMesa<T>) {
  const sequencia = useRef(0);
  const vistos = ordenar ? [...itens].sort(ordenar) : itens;
  const mesa = useItemMesa(vistos, cartao.aoEditar);
  const x = mesa.escolhido;
  const i = x ? itens.indexOf(x) : -1;
  const salvando = Boolean(cartao.salvando);
  const nomeDe = (item: T) => (nome ? nome(item) : (item.rotulo ?? ''));
  const ligado = genero === 'm' ? 'Ativo' : 'Ativa';
  const desligado = genero === 'm' ? 'Desativado' : 'Desativada';

  const mudar = (mudanca: Partial<T>) => {
    mudarLista((l) => l.map((item) => (item.chave === x?.chave ? { ...item, ...mudanca } : item)));
    limparErro(lista, ...Object.keys(mudanca).map((campo) => chaveErro(i, campo)));
  };
  const mover = (passo: -1 | 1) => {
    mudarLista((l) => {
      const n = [...l];
      const de = n.findIndex((item) => item.chave === x?.chave);
      if (de < 0 || !n[de + passo]) return l;
      [n[de], n[de + passo]] = [n[de + passo], n[de]];
      return n;
    });
    // a posição mudou: o erro por posição deixa de valer
    limparErro(...Object.keys(erros).filter((k) => k === lista || k.startsWith(`${lista}.`)));
  };
  const ehNovo = Boolean(x?.chave.startsWith(prefixoNovo));

  return (
    <ListaMesa
      {...daLista}
      titulo={titulo}
      quantos={itens.length}
      escolhido={x?.chave ?? null}
      aberto={mesa.aberto}
      aoEscolher={mesa.escolher}
      vazio={vazio}
      itens={vistos.map((item) => ({ chave: item.chave, titulo: nomeDe(item), inativo: item.ativo === false, ...linha?.(item, itens.indexOf(item)) }))}
      acoes={
        cartao.podeEditar &&
        novo && (
          <Botao
            icone="plus"
            disabled={salvando || (limite !== undefined && itens.length >= limite)}
            onClick={() => {
              const item = novo(`${prefixoNovo}${++sequencia.current}`);
              mesa.incluir(item.chave, () => mudarLista((l) => [...l, item]));
            }}
          >
            {tipo}
          </Botao>
        )
      }
    >
      {x && (
        <DetalheMesa
          key={x.chave}
          {...cartao}
          tipo={tipo}
          titulo={nomeDe(x)}
          destaque={destaque?.(x)}
          erroGeral={erros[lista] ?? cartao.erroGeral}
          emUso={x.emUso}
          aoRemover={
            remover && !ehNovo && removivel(x)
              ? () => void remover(x.chave).then((ok) => ok && mesa.fechar())
              : undefined
          }
          aoFechar={mesa.fechar}
          leitura={
            <>
              {ordenavel && <CampoLeitura rotulo="Posição" valor={`${i + 1}ª de ${itens.length}`} tabular />}
              {leitura?.(x)}
              {x.ativo !== undefined && <CampoLeitura rotulo="Situação" valor={x.ativo ? ligado : desligado} />}
            </>
          }
          edicao={
            <>
              {!nome && (
                <Campo
                  rotulo={rotuloNome}
                  maxCaracteres={maxNome}
                  autoFocus
                  disabled={salvando || Boolean(travarEmUso && x.emUso)}
                  valor={x.rotulo ?? ''}
                  aoMudar={(rotulo) => mudar({ rotulo } as Partial<T>)}
                  erro={erros[chaveErro(i, 'rotulo')]}
                />
              )}
              {edicao?.(x, { mudar, salvando, indice: i, erro: (campo) => erros[chaveErro(i, campo)] })}
              {ordenavel && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-texto">
                    Posição <span className="tabular-nums text-texto-suave">{i + 1}ª de {itens.length}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Botao variante="secundaria" tamanho="sm" icone="arrow-up" apenasIcone aria-label="Subir" title="Subir" disabled={salvando || i === 0} onClick={() => mover(-1)} />
                    <Botao variante="secundaria" tamanho="sm" icone="arrow-down" apenasIcone aria-label="Descer" title="Descer" disabled={salvando || i === itens.length - 1} onClick={() => mover(1)} />
                  </span>
                </div>
              )}
              {x.ativo !== undefined && (
                <Alternador rotulo={ligado} ligado={x.ativo} desabilitado={salvando} aoMudar={(ativo) => mudar({ ativo } as Partial<T>)} />
              )}
            </>
          }
        />
      )}
    </ListaMesa>
  );
}
