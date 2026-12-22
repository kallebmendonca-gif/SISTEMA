/** uma parcela no formulário; sem "pago em", está em aberto */
export interface ParcelaEditavel {
  valor: string;
  vencimento: string;
  pagoEm: string;
  forma: string;
}

export const PARCELA_VAZIA: ParcelaEditavel = { valor: '', vencimento: '', pagoEm: '', forma: 'pix' };

/** o mesmo dia `n` meses depois; dia que o mês não tem vira o último dele */
export function somarMeses(iso: string, n: number): string {
  const [ano, mes, dia] = iso.split('-').map(Number);
  if (!ano || !mes || !dia) return '';
  const alvo = new Date(Date.UTC(ano, mes - 1 + n, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/** o pagamento no dia do vencimento acompanha a mudança dele */
export function mudarVencimento(p: ParcelaEditavel, vencimento: string): ParcelaEditavel {
  return { ...p, vencimento, pagoEm: p.pagoEm && p.pagoEm === p.vencimento ? vencimento : p.pagoEm };
}

/** as que já estavam ficam como estão; as novas seguem mês a mês com o valor da última */
export function mudarQuantidade(lista: ParcelaEditavel[], n: number): ParcelaEditavel[] {
  if (n <= lista.length) return lista.slice(0, n);
  const ultima = lista[lista.length - 1];
  return [
    ...lista,
    ...Array.from({ length: n - lista.length }, (_, i) => ({
      ...PARCELA_VAZIA,
      valor: ultima.valor,
      vencimento: ultima.vencimento ? somarMeses(lista[0].vencimento || ultima.vencimento, lista.length + i) : '',
    })),
  ];
}

export function mudarPrimeiroVencimento(lista: ParcelaEditavel[], primeiro: string): ParcelaEditavel[] {
  return lista.map((p, i) => mudarVencimento(p, primeiro ? somarMeses(primeiro, i) : ''));
}

/** as `n` primeiras pagas, no vencimento quando a data não foi dita; as outras em aberto */
export function mudarPagas(lista: ParcelaEditavel[], n: number): ParcelaEditavel[] {
  return lista.map((p, i) => ({ ...p, pagoEm: i < n ? p.pagoEm || p.vencimento : '' }));
}

/** "20242025" → "2024-2025" */
export function mascararBienio(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
}
