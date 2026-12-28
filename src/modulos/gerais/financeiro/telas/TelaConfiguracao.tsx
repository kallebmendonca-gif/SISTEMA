import { useState } from 'react';
import { Abas } from '../../../../design-system';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import TelaConfiguracaoCobranca from '../../cobranca/telas/TelaConfiguracaoCobranca';
import TelaConfiguracaoFinanceiro from './TelaConfiguracaoFinanceiro';

/** a Configuração do Financeiro e a da Cobrança numa página; quem alcança só uma vê só ela */
export default function TelaConfiguracao() {
  const financeiro = useModuloAlcancado('financeiro', 'financeiro:config:editar');
  const cobranca = useModuloAlcancado('cobranca', 'cobranca:config:editar');
  const [parte, definirParte] = useState('contas');
  const daCobranca = cobranca && (!financeiro || parte === 'cobranca');

  return (
    <div className="space-y-4">
      {financeiro && cobranca && (
        <Abas
          variante="internas"
          itens={[
            { id: 'contas', rotulo: 'Contas e plano de contas' },
            { id: 'cobranca', rotulo: 'Cobrança e lembretes' },
          ]}
          ativa={parte}
          aoSelecionar={definirParte}
        />
      )}
      {daCobranca ? <TelaConfiguracaoCobranca /> : <TelaConfiguracaoFinanceiro />}
    </div>
  );
}
