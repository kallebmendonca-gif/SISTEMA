import type { ItemMenu, SubitemMenu } from '../tipos';

export interface FuncaoAberta {
  item: ItemMenu;
  funcao: SubitemMenu;
  /** a página é a da função, e não uma ficha ou formulário dentro dela */
  naFuncao: boolean;
}

const separar = (caminho: string) => {
  const [base, consulta = ''] = caminho.split('?');
  return { base, consulta: [...new URLSearchParams(consulta)] };
};

const dentro = (base: string, caminho: string) =>
  caminho === base || (base !== '/' && caminho.startsWith(`${base}/`));

/** a função aberta: o caminho mais longo ganha e, nele, a que pede mais da busca (?aba=, ?ciclo=) */
export function acharFuncao(itens: ItemMenu[], caminho: string, busca: string): FuncaoAberta | null {
  const parametros = new URLSearchParams(busca);
  const achadas = itens.flatMap((item) =>
    (item.subitens ?? []).flatMap((funcao) => {
      const { base, consulta } = separar(funcao.caminho);
      if (!dentro(base, caminho) || !consulta.every(([k, v]) => parametros.get(k) === v)) return [];
      return [{ item, funcao, naFuncao: (caminho === base || Boolean(funcao.comInternas)) && !(funcao.fichaPor && parametros.has(funcao.fichaPor)), peso: base.length * 100 + consulta.length }];
    }),
  );
  achadas.sort((a, b) => b.peso - a.peso);
  if (!achadas.length) return null;
  const { item, funcao, naFuncao } = achadas[0];
  return { item, funcao, naFuncao };
}

/** o módulo aberto na lateral, também nas páginas de dentro dele */
export function acharItem(itens: ItemMenu[], caminho: string, busca: string): ItemMenu | null {
  const daFuncao = acharFuncao(itens, caminho, busca);
  if (daFuncao) return daFuncao.item;
  return (
    itens
      .filter((i) => dentro(separar(i.caminho).base, caminho))
      .sort((a, b) => b.caminho.length - a.caminho.length)[0] ?? null
  );
}
