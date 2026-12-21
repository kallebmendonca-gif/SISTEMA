import type { ReactNode } from 'react';
import { Botao, CabecalhoPagina } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { PERM_CONFIGURAR } from '../servicos/codigosAtendimento';

export function CabecalhoAtendimento({ titulo, acoes }: { titulo: string; acoes?: ReactNode }) {
  const { irPara } = useNavegacao();
  const podeConfigurar = usePermissao(PERM_CONFIGURAR);
  return (
    <CabecalhoPagina
      titulo={titulo}
      trilha={['Início', 'Atendimento', titulo]}
      acoes={
        <>
          {acoes}
          {podeConfigurar && (
            <Botao
              variante="secundaria"
              icone="settings"
              apenasIcone
              aria-label="Configuração"
              title="Configuração"
              onClick={() => irPara('/atendimento/configuracao')}
            />
          )}
        </>
      }
    />
  );
}
