import type { EstadoPasta, FaltaPasta, PastaServico, TipoComId, VencimentoGed } from '../tipos';

/** "RG, CIN OU CNH" */
export function nomeItem(documentos: string[], tipos: TipoComId[]): string {
  const nomes = documentos.map((id) => tipos.find((t) => t.id === id)?.rotulo ?? id);
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} OU ${nomes.at(-1)}` : (nomes[0] ?? '');
}

export type FolhaPasta = { nome: string; estado: 'tem' | 'ausente' | 'vencido' | 'desconhecido' };

/** os documentos exigidos, na ordem da Configuração, cada um com a situação dele na pasta */
export function folhas(itens: string[][], falta: FaltaPasta[] | null, tipos: TipoComId[]): FolhaPasta[] {
  return itens.map((documentos) => ({
    nome: nomeItem(documentos, tipos),
    estado: falta === null ? 'desconhecido' : (falta.find((f) => f.documentos.join() === documentos.join())?.motivo ?? 'tem'),
  }));
}

export const TEXTO_ESTADO: Record<EstadoPasta, string> = {
  completa: 'Pasta completa',
  incompleta: 'Pasta incompleta',
  sem_pasta: 'Pasta não encontrada no servidor',
  repetida: 'Mais de uma pasta com o mesmo CPF',
  sem_exigencia: 'Sem documentos exigidos',
  nao_conferida: 'Pasta não conferida',
};

/** com algo a resolver na pasta */
export const pendente = (p: Pick<PastaServico, 'pasta'>) => !['completa', 'sem_exigencia'].includes(p.pasta);

export const diasDesde = (instante: string, hoje: string) =>
  Math.max(0, Math.round((Date.parse(hoje) - Date.parse(new Date(Date.parse(instante) - 3 * 3600e3).toISOString().slice(0, 10))) / 86_400_000));
export const textoDias = (n: number) => (n === 0 ? 'desde hoje' : n === 1 ? 'há 1 dia' : `há ${n} dias`);

export const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** nome ou CPF */
export function combina(p: { nome: string; cpf: string }, busca: string): boolean {
  const termo = semAcento(busca.trim());
  if (!termo) return true;
  const digitos = termo.replace(/\D/g, '');
  return semAcento(p.nome).includes(termo) || (digitos.length >= 3 && !/[a-z]/.test(termo) && p.cpf.includes(digitos));
}

const MES = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
export interface ColunaVencimento {
  id: string;
  rotulo: string;
  vencidos?: boolean;
  itens: VencimentoGed[];
}
/** vencidos, este mês, os três seguintes e o resto */
export function colunasVencimento(itens: VencimentoGed[], hoje: string): ColunaVencimento[] {
  const [ano, mes] = hoje.split('-').map(Number);
  const meses = [0, 1, 2, 3].map((n) => new Date(Date.UTC(ano, mes - 1 + n, 1)));
  const colunas: ColunaVencimento[] = [
    { id: 'vencidos', rotulo: 'Vencidos', vencidos: true, itens: [] },
    ...meses.map((d) => ({ id: d.toISOString().slice(0, 7), rotulo: MES.format(d).replace(/^./, (l) => l.toUpperCase()), itens: [] })),
    { id: 'depois', rotulo: 'Depois', itens: [] },
  ];
  for (const v of [...itens].sort((a, b) => (a.vence_em ?? '').localeCompare(b.vence_em ?? '') || a.nome.localeCompare(b.nome))) {
    if (!v.vence_em) continue;
    const c = v.vencido ? colunas[0] : (colunas.find((x) => x.id === v.vence_em?.slice(0, 7)) ?? colunas[colunas.length - 1]);
    c.itens.push(v);
  }
  return colunas;
}

const TIPOS_ARQUIVO: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4a: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg', opus: 'audio/ogg',
};
export const nomeArquivo = (caminho: string) => caminho.split('/').at(-1) ?? caminho;
export const tipoArquivo = (caminho: string) => TIPOS_ARQUIVO[caminho.split('.').at(-1)?.toLowerCase() ?? ''] ?? 'application/octet-stream';
