import { CabecalhoPagina } from '../../../../design-system';
import { Inadimplencia } from '../componentes/Inadimplencia';

/** a Cobrança sem o Financeiro; com ele, a inadimplência fica no Resultado */
export default function TelaInadimplencia() {
  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Inadimplência" trilha={['Início', 'Cobrança', 'Inadimplência']} />
      <Inadimplencia />
    </div>
  );
}
