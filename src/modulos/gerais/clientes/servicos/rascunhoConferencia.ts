import type { Enquadre } from '../../../../design-system';
import type { ItemChecklistApp } from '../tipos';

/** a foto enquadrada na conferência, com os passos para desfazer; só vai para a pasta na aprovação */
export interface FotoEnquadrada {
  caminho: string;
  passos: Enquadre[];
}

export interface RascunhoConferencia {
  itens: Pick<ItemChecklistApp, 'id' | 'situacao' | 'motivo'>[];
  foto: FotoEnquadrada | null;
}

const chave = (pessoaId: string, cadastroId: string, versao: number) => `conferencia.${pessoaId}.${cadastroId}.${versao}`;

/** a conferência em andamento fica na aba: recarregar a página não perde as marcações */
export function guardarRascunho(pessoaId: string, cadastroId: string, versao: number, itens: ItemChecklistApp[], foto: FotoEnquadrada | null) {
  const rascunho: RascunhoConferencia = {
    itens: itens.filter((i) => i.situacao !== 'pendente').map(({ id, situacao, motivo }) => ({ id, situacao, motivo })),
    foto: foto && foto.passos.length > 0 ? foto : null,
  };
  try {
    sessionStorage.setItem(chave(pessoaId, cadastroId, versao), JSON.stringify(rascunho));
  } catch {
    // sem espaço ou sem permissão do navegador: segue só na tela
  }
}

export function lerRascunho(pessoaId: string, cadastroId: string, versao: number): RascunhoConferencia | null {
  try {
    const r = JSON.parse(sessionStorage.getItem(chave(pessoaId, cadastroId, versao)) ?? 'null') as RascunhoConferencia | null;
    return r && Array.isArray(r.itens) ? r : null;
  } catch {
    return null;
  }
}

export function apagarRascunho(pessoaId: string, cadastroId: string, versao: number) {
  try {
    sessionStorage.removeItem(chave(pessoaId, cadastroId, versao));
  } catch {
    // nada a apagar
  }
}

/** as marcações guardadas sobre a lista atual: o item que saiu da lista é ignorado e o novo fica pendente */
export function aplicarRascunho(itens: ItemChecklistApp[], rascunho: RascunhoConferencia | null): ItemChecklistApp[] {
  if (!rascunho) return itens;
  const guardados = new Map(rascunho.itens.map((i) => [i.id, i]));
  return itens.map((i) => {
    const g = guardados.get(i.id);
    return g ? { ...i, situacao: g.situacao, motivo: g.motivo } : i;
  });
}
