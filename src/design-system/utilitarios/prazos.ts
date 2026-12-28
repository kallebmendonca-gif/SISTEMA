/** dias corridos de hoje até a data (AAAA-MM-DD ou com hora); negativo quando já passou */
export function diasAtePrazo(prazo: string, hoje = new Date()): number {
  const [a, m, d] = prazo.slice(0, 10).split('-').map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86_400_000);
}

/** o dia, no fuso de quem usa, de um instante com hora */
export function diaLocal(instante: string): string {
  const d = new Date(instante);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const textoDias = (dias: number) => `${dias} ${dias === 1 ? 'dia' : 'dias'}`;

/** dias até o prazo, por extenso */
export function textoPrazo(dias: number): string {
  if (dias === 0) return 'Vence hoje';
  return dias < 0 ? `Vencido há ${textoDias(-dias)}` : `${dias === 1 ? 'Falta' : 'Faltam'} ${textoDias(dias)}`;
}

/** até `proximo` dias o prazo fica vermelho */
export const corPrazo = (dias: number, proximo = 30) => (dias <= proximo ? 'text-perigo' : 'text-alerta');

/** ordem de trabalho: o que tem prazo e vence antes; depois quem espera há mais tempo; concluídos por último */
export function ordenarFila<T>(itens: T[], de: (item: T) => { prazo?: string | null; espera?: string | null; concluido?: boolean; nome: string }): T[] {
  return itens
    .map((item) => ({ item, ...de(item) }))
    .sort(
      (a, b) =>
        Number(a.concluido ?? false) - Number(b.concluido ?? false) ||
        (a.prazo || '9999').localeCompare(b.prazo || '9999') ||
        (a.espera || '9999').localeCompare(b.espera || '9999') ||
        a.nome.localeCompare(b.nome, 'pt-BR'),
    )
    .map((x) => x.item);
}
