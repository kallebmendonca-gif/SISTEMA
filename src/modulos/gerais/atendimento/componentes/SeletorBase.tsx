import { Selecao } from '../../../../design-system';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import type { BaseAtendimento } from '../tipos';

/** a base escolhida vale para a Recepção e a Agenda */
export const useBaseEscolhida = () => useEstadoGuardado('atendimento.base', '');

/** só aparece para quem alcança mais de uma base */
export function SeletorBase({ bases = [], valor, aoMudar, comTodas }: { bases: BaseAtendimento[]; valor: string; aoMudar: (base: string) => void; comTodas?: boolean }) {
  if (bases.length < 2) return null;
  return (
    <Selecao
      aria-label="Base"
      className="w-56"
      valor={valor}
      aoMudar={aoMudar}
      opcoes={[...(comTodas ? [{ valor: '', rotulo: 'Todas as bases' }] : []), ...bases.map((b) => ({ valor: b.id, rotulo: b.rotulo }))]}
    />
  );
}
