import { diasAtePrazo } from '../../design-system/utilitarios/prazos';
import type { CasoInicio } from '../tipos';

export interface CasoDoModulo extends CasoInicio {
  moduloId: string;
  modulo: string;
}

export type FaixaPrazo = 'vencidos' | 'semana' | 'mes' | 'depois';

export const FAIXAS_PRAZO: { id: FaixaPrazo; rotulo: string }[] = [
  { id: 'vencidos', rotulo: 'Vencidos' },
  { id: 'semana', rotulo: 'Até 7 dias' },
  { id: 'mes', rotulo: 'Até 30 dias' },
  { id: 'depois', rotulo: 'Depois' },
];

export function faixaDoPrazo(prazo: string, hoje = new Date()): FaixaPrazo {
  const dias = diasAtePrazo(prazo, hoje);
  return dias < 0 ? 'vencidos' : dias <= 7 ? 'semana' : dias <= 30 ? 'mes' : 'depois';
}

/** o primeiro é o que ainda dá para cumprir; só com tudo vencido, o vencido há menos tempo. Os outros seguem por prazo */
export function organizarCasos<T extends Pick<CasoInicio, 'prazo' | 'hora' | 'clienteNome'>>(casos: T[], hoje = new Date()): { primeiro: T | null; proximos: T[] } {
  const ordem = [...casos].sort(
    (a, b) =>
      a.prazo.localeCompare(b.prazo) ||
      (a.hora || '99').localeCompare(b.hora || '99') ||
      a.clienteNome.localeCompare(b.clienteNome, 'pt-BR'),
  );
  const primeiro = ordem.find((c) => diasAtePrazo(c.prazo, hoje) >= 0) ?? ordem.at(-1) ?? null;
  return { primeiro, proximos: ordem.filter((c) => c !== primeiro) };
}
