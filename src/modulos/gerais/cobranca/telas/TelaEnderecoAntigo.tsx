import { useEffect } from 'react';
import { EstadoCarregando } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { guardarEstado } from '../../../../nucleo/navegacao/estadoGuardado';
import type { EtapaReceber } from '../servicos/etapasReceber';

const ETAPAS: Record<string, EtapaReceber> = { '/cobranca/boletos': 'boletos', '/cobranca/lembretes': 'lembretes' };

/** Boletos e Lembretes eram telas próprias; hoje são etapas do Receber */
export default function TelaEnderecoAntigo() {
  const { caminhoAtual, irPara } = useNavegacao();
  useEffect(() => {
    const etapa = ETAPAS[caminhoAtual];
    if (!etapa) return;
    guardarEstado('cobranca.etapa', etapa);
    irPara('/cobranca', { substituir: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caminhoAtual]);
  return <EstadoCarregando />;
}
