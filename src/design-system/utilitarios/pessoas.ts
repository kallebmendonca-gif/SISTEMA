/** iniciais para avatar: primeira letra do primeiro e do último nome */
export function iniciaisNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '';
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (partes[0][0] + ultima).toUpperCase();
}

/** há quanto tempo, curto: "agora", "12 min", "3 h", "1 dia", "4 dias" */
export function tempoDesde(iso: string, agora: number = Date.now()): string {
  const min = Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000));
  if (min < 2) return 'agora';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 dia' : `${d} dias`;
}

/** o mesmo tempo, para uma coluna: "há 3 dias" */
export function haQuanto(iso: string, agora: number = Date.now()): string {
  const t = tempoDesde(iso, agora);
  return t === 'agora' ? t : `há ${t}`;
}
