import type { ItemMenu, SecaoMenuConfig } from '../tipos';

export interface GrupoMenuSecao {
  id: string;
  rotulo: string;
  itens: ItemMenu[];
}

export const SECAO_INICIO = 'inicio';

/** os grupos do menu, pelo trabalho que reúnem; grupo sem módulo some */
export const SECOES_PADRAO: SecaoMenuConfig[] = [
  { id: 'casos', rotulo: 'Casos', ordem: 1 },
  { id: 'conferencia', rotulo: 'Conferência', ordem: 2 },
  { id: 'relacionamento', rotulo: 'Relacionamento', ordem: 3 },
  { id: 'financeiro', rotulo: 'Financeiro', ordem: 4 },
  { id: 'escritorio', rotulo: 'Escritório', ordem: 5 },
];

export function agruparItensMenuPorSecoes(
  itens: ItemMenu[],
  secoes: SecaoMenuConfig[],
): GrupoMenuSecao[] {
  const secoesOrdenadas = [...secoes].sort((a, b) => a.ordem - b.ordem);
  // 'inicio' não é grupo: os itens dela ficam logo abaixo de Início
  const idsConhecidos = new Set([...secoesOrdenadas.map((s) => s.id), SECAO_INICIO]);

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
