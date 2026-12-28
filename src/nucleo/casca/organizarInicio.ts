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

/** por prazo, hora e nome: o vencido há mais tempo vem antes */
export function ordenarCasos<T extends Pick<CasoInicio, 'prazo' | 'hora' | 'clienteNome'>>(casos: T[]): T[] {
  return [...casos].sort(
    (a, b) =>
      a.prazo.localeCompare(b.prazo) ||
      (a.hora || '99').localeCompare(b.hora || '99') ||
      a.clienteNome.localeCompare(b.clienteNome, 'pt-BR'),
  );
}
