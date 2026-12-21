import type { ItemChecklistApp, MarcacaoChecklist } from '../tipos';

/** o motivo da reprovação precisa de pelo menos isto de texto */
export const MOTIVO_MINIMO = 3;

/** o que vai para a API: aprovados e reprovados com motivo (reprovado sem motivo ainda não conta) */
export function marcacoesDe(itens: ItemChecklistApp[]): MarcacaoChecklist[] {
  const lista: MarcacaoChecklist[] = [];
  for (const i of itens) {
    if (i.situacao === 'aprovado') lista.push({ id: i.id, situacao: 'aprovado' });
    else if (i.situacao === 'reprovado' && (i.motivo ?? '').trim().length >= MOTIVO_MINIMO) {
      lista.push({ id: i.id, situacao: 'reprovado', motivo: (i.motivo ?? '').trim() });
    }
  }
  return lista;
}

/** linhas que vão para a devolutiva ("Vídeo: sem áudio") */
export function linhasReprovadas(itens: ItemChecklistApp[]): string[] {
  return itens
    .filter((i) => i.situacao === 'reprovado' && (i.motivo ?? '').trim().length >= MOTIVO_MINIMO)
    .map((i) => `${i.rotulo}: ${(i.motivo ?? '').trim()}`);
}
