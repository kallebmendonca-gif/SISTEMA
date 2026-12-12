import type { ItemMenu, SecaoMenuConfig } from '../tipos';

export interface GrupoMenuSecao {
  id: string;
  rotulo: string;
  itens: ItemMenu[];
}

export function agruparItensMenuPorSecoes(
  itens: ItemMenu[],
  secoes: SecaoMenuConfig[],
): GrupoMenuSecao[] {
  const secoesOrdenadas = [...secoes].sort((a, b) => a.ordem - b.ordem);
  const idsConhecidos = new Set(secoesOrdenadas.map((s) => s.id));

  const grupos: GrupoMenuSecao[] = [];

  for (const secao of secoesOrdenadas) {
    const itensSecao = itens.filter((item) => item.secao === secao.id);
    if (itensSecao.length > 0) {
      grupos.push({
        id: secao.id,
        rotulo: secao.rotulo,
        itens: itensSecao,
      });
    }
  }

  const orfaos = itens.filter((item) => !idsConhecidos.has(item.secao));
  if (orfaos.length > 0) {
    grupos.push({
      id: '__outros__',
      rotulo: 'Outros',
      itens: orfaos,
    });
  }

  return grupos;
}
