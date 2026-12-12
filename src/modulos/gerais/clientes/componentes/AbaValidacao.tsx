import { useState } from 'react';
import { Abas } from '../../../../design-system';
import { AbaExpressRespostas } from './AbaExpressRespostas';
import { AbaValidacaoApp } from './AbaValidacaoApp';

interface PropriedadesAbaValidacao {
  emAnalise: number;
  reservado: number;
}

export function AbaValidacao({
  emAnalise,
  reservado,
}: PropriedadesAbaValidacao) {
  const [subAba, definirSubAba] = useState<'formulario' | 'express'>(
    'formulario',
  );

  return (
    <div className="space-y-4">
      <Abas
        ativa={subAba}
        aoSelecionar={(id) => definirSubAba(id as 'formulario' | 'express')}
        itens={[
          {
            id: 'formulario',
            rotulo: 'Formulário',
            icone: 'file-text',
            contador: emAnalise,
          },
          {
            id: 'express',
            rotulo: 'Express',
            icone: 'link',
            contador: reservado,
          },
        ]}
      />

      {subAba === 'formulario' && <AbaValidacaoApp />}
      {subAba === 'express' && <AbaExpressRespostas />}
    </div>
  );
}
