import { useParametrosRota } from '../../../../nucleo/navegacao';
import { FichaCliente } from '../componentes/FichaCliente';

export default function TelaFichaCliente() {
  const { clienteId } = useParametrosRota<{ clienteId: string }>();
  return <FichaCliente clienteId={clienteId} />;
}
