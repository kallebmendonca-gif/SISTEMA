import { Abas } from '../../../../design-system';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import { Inadimplencia } from '../../cobranca/componentes/Inadimplencia';
import type { ConfiguracaoFinanceiro } from '../tipos';
import { AbaDre } from './AbaDre';
import { AbaFluxoCaixa } from './AbaFluxoCaixa';

type ParteResultado = 'fluxo' | 'dre' | 'inadimplencia';

/** Resultado: o caixa do mês, o DRE do ano e quanto está vencido */
export function AbaResultado({ configuracao }: { configuracao: ConfiguracaoFinanceiro }) {
  const veInadimplencia = useModuloAlcancado('cobranca', 'cobranca:parcela:ver');
  const [parte, definirParte] = useEstadoGuardado<ParteResultado>('resultado.parte', 'fluxo');

  return (
    <div className="space-y-4">
      <Abas
        variante="internas"
        itens={[
          { id: 'fluxo', rotulo: 'Fluxo de caixa' },
          { id: 'dre', rotulo: 'DRE' },
          ...(veInadimplencia ? [{ id: 'inadimplencia', rotulo: 'Inadimplência' }] : []),
        ]}
        ativa={parte}
        aoSelecionar={(id) => definirParte(id as ParteResultado)}
      />
      {parte === 'dre' ? <AbaDre configuracao={configuracao} /> : parte === 'inadimplencia' && veInadimplencia ? <Inadimplencia /> : <AbaFluxoCaixa />}
    </div>
  );
}
