import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { FichaCliente } from '../componentes/FichaCliente';

export default function TelaFichaCliente() {
  const { clienteId } = useParametrosRota<{ clienteId: string }>();
  const { buscaAtual } = useNavegacao();
  // outro cliente, serviço ou aba no endereço: a ficha recomeça
  return <FichaCliente key={`${clienteId}${buscaAtual}`} clienteId={clienteId} />;
}
