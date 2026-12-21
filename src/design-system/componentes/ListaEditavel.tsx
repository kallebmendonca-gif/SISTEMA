import { useEffect, useRef, type ReactNode } from 'react';
import { Alternador } from './Alternador';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { CabecalhoCartao, Cartao, CorpoCartao, RodapeCartao } from './Cartao';
import { Dica } from './Dica';
import { Selo } from './Selo';
import { contarAtivos, formatarContagemAtivos, type GeneroItem } from '../utilitarios/listaEditavel';

/** item de uma lista configurável (motivos, benefícios, subcategorias…): o em uso não sai, só se desativa */
export interface ItemListaEditavel {
  /** estável enquanto a tela está aberta (o id salvo, ou uma chave de item novo) */
  chave: string;
  rotulo: string;
  ativo: boolean;
  emUso?: boolean;
}

const rotuloAtivo = (ativo: boolean, genero: GeneroItem) =>
  ativo ? (genero === 'm' ? 'Ativo' : 'Ativa') : genero === 'm' ? 'Inativo' : 'Inativa';

export interface PropriedadesLinhaListaEditavel {
  item: ItemListaEditavel;
  /** nome do item no singular ("Motivo"): rótulo do campo e do remover */
  rotuloItem: string;
  genero?: GeneroItem;
  placeholder?: string;
  salvando?: boolean;
  /** o item em uso também não muda de nome */
  travarEmUso?: boolean;
  erro?: string;
  inputRef?: (el: HTMLInputElement | null) => void;
  aoMudarRotulo: (rotulo: string) => void;
  aoMudarAtivo: (ativo: boolean) => void;
  aoRemover: () => void;
  /** controles próprios da lista, entre o nome e o Ativo */
  extras?: ReactNode;
}

/** Linha da lista em edição: nome, controles próprios, Ativo e remover (ou "Em uso"). */
export function LinhaListaEditavel({
  item,
  rotuloItem,
  genero = 'm',
  placeholder,
  salvando,
  travarEmUso,
  erro,
  inputRef,
  aoMudarRotulo,
  aoMudarAtivo,
  aoRemover,
  extras,
}: PropriedadesLinhaListaEditavel) {
  const travado = Boolean(travarEmUso && item.emUso);
  return (
    <div
      className={`flex flex-wrap items-start gap-2.5 rounded-lg border border-borda px-3 py-2.5 transition-colors ${
        item.ativo ? 'bg-superficie' : 'bg-superficie-elevada/50 opacity-70'
      }`}
    >
      <Campo
        aria-label={rotuloItem}
        maxCaracteres={80}
        placeholder={placeholder}
        className="min-w-0 flex-1"
        inputClassName={item.ativo ? undefined : 'text-texto-suave'}
        valor={item.rotulo}
        readOnly={travado}
        disabled={salvando || travado}
        inputRef={inputRef}
        aoMudar={aoMudarRotulo}
        erro={erro}
      />
      <div className="flex shrink-0 items-center gap-2 pt-1.5">
        {extras}
        <Alternador
          ariaLabel={`${rotuloAtivo(true, genero)}: ${item.rotulo || rotuloItem}`}
          ligado={item.ativo}
          desabilitado={salvando}
          aoMudar={aoMudarAtivo}
        />
        <div className="flex h-8 w-8 items-center justify-center">
          {item.emUso ? (
            <Dica rotulo="Em uso">Em uso</Dica>
          ) : (
            <Botao
              variante="fantasma"
              tamanho="sm"
              icone="trash"
              apenasIcone
              aria-label={`Remover ${item.rotulo || rotuloItem}`}
              disabled={salvando}
              onClick={aoRemover}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export interface PropriedadesLinhaListaLeitura {
  item: ItemListaEditavel;
  genero?: GeneroItem;
  /** informação própria da lista, antes das situações */
  extras?: ReactNode;
}

/** Linha da lista em leitura: nome, "Em uso" e Ativo/Inativo. */
export function LinhaListaLeitura({ item, genero = 'm', extras }: PropriedadesLinhaListaLeitura) {
  return (
    <li
      className={`flex items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm ${
        item.ativo ? 'bg-superficie text-texto' : 'bg-superficie-elevada/50 text-texto-suave opacity-70'
      }`}
    >
      <span className="min-w-0 truncate">{item.rotulo || '—'}</span>
      <div className="flex shrink-0 items-center gap-1.5">
        {extras}
        {item.emUso && (
          <Selo tom="neutro" semIcone>
            Em uso
          </Selo>
        )}
        <Selo tom={item.ativo ? 'sucesso' : 'neutro'} semIcone>
          {rotuloAtivo(item.ativo, genero)}
        </Selo>
      </div>
    </li>
  );
}

/** foca o campo do item novo: o último, quando a lista cresce em edição */
export function useFocoItemNovo(itens: ReadonlyArray<{ chave: string }>, editando: boolean) {
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const tamanho = useRef(itens.length);
  useEffect(() => {
    const cresceu = itens.length > tamanho.current;
    tamanho.current = itens.length;
    if (!editando || !cresceu) return;
    const ultimo = itens[itens.length - 1];
    requestAnimationFrame(() => refs.current[ultimo.chave]?.focus());
  }, [itens, editando]);
  return (chave: string) => (el: HTMLInputElement | null) => {
    refs.current[chave] = el;
  };
}

export interface PropriedadesCartaoListaEditavel {
  titulo: string;
  /** nome do item no singular ("Motivo"): botão de adicionar e rótulos */
  rotuloItem: string;
  genero?: GeneroItem;
  placeholder?: string;
  itens: ItemListaEditavel[];
  editando: boolean;
  salvando?: boolean;
  duasColunas?: boolean;
  travarEmUso?: boolean;
  /** erro do item pela posição */
  erroItem?: (indice: number) => string | undefined;
  /** erro da lista inteira (ex.: item em uso removido) */
  erroLista?: string;
  /** item fixo, sempre por último e fora da edição (ex.: "Motivo diverso") */
  itemFixo?: string;
  aoAdicionar: () => void;
  aoMudarRotulo: (indice: number, rotulo: string) => void;
  aoMudarAtivo: (indice: number, ativo: boolean) => void;
  aoRemover: (indice: number) => void;
  className?: string;
}

/** Cartão de uma lista configurável: leitura com situações; em edição, nome, Ativo e remover, com o botão de adicionar no cabeçalho. */
export function CartaoListaEditavel({
  titulo,
  rotuloItem,
  genero = 'm',
  placeholder,
  itens,
  editando,
  salvando,
  duasColunas,
  travarEmUso,
  erroItem,
  erroLista,
  itemFixo,
  aoAdicionar,
  aoMudarRotulo,
  aoMudarAtivo,
  aoRemover,
  className,
}: PropriedadesCartaoListaEditavel) {
  const refDoItem = useFocoItemNovo(itens, editando);
  const grade = duasColunas ? 'grid grid-cols-1 gap-2.5 md:grid-cols-2 md:[&>:last-child:nth-child(odd)]:col-span-2' : 'space-y-2.5';

  return (
    <Cartao
      className={`flex flex-col ${editando ? 'border-primaria ring-1 ring-primaria/20' : ''} ${className ?? ''}`}
    >
      <CabecalhoCartao
        titulo={
          <span className="inline-flex items-center gap-2">
            <span>{titulo}</span>
            <Selo tom="neutro" semIcone>
              {formatarContagemAtivos(contarAtivos(itens), genero)}
            </Selo>
          </span>
        }
        acoes={
          editando ? (
            <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={salvando} onClick={aoAdicionar}>
              {rotuloItem}
            </Botao>
          ) : undefined
        }
      />
      <CorpoCartao className="flex-1 space-y-2.5">
        {itens.length === 0 && !itemFixo ? (
          <p className="text-sm text-texto-suave">Nenhum item</p>
        ) : editando ? (
          <div className={grade}>
            {itens.map((item, i) => (
              <LinhaListaEditavel
                key={item.chave}
                item={item}
                rotuloItem={rotuloItem}
                genero={genero}
                placeholder={placeholder}
                salvando={salvando}
                travarEmUso={travarEmUso}
                erro={erroItem?.(i)}
                inputRef={refDoItem(item.chave)}
                aoMudarRotulo={(v) => aoMudarRotulo(i, v)}
                aoMudarAtivo={(v) => aoMudarAtivo(i, v)}
                aoRemover={() => aoRemover(i)}
              />
            ))}
          </div>
        ) : (
          <ul className={grade}>
            {itens.map((item) => (
              <LinhaListaLeitura key={item.chave} item={item} genero={genero} />
            ))}
          </ul>
        )}
        {itemFixo && (
          <p className="rounded-lg border border-dashed border-borda px-3 py-2 text-sm text-texto-suave">{itemFixo}</p>
        )}
      </CorpoCartao>
      {erroLista && (
        <RodapeCartao>
          <p role="alert" className="text-sm text-perigo">
            {erroLista}
          </p>
        </RodapeCartao>
      )}
    </Cartao>
  );
}
