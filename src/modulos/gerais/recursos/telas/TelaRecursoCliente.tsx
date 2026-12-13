import { useEffect, useMemo } from 'react';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { RecursoCliente } from '../componentes/RecursoCliente';
import {
  ehModuloRecurso,
  resolverVerticaisRecursosAtivos,
} from '../servicos/codigosRecursos';

export default function TelaRecursoCliente() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { modulo, recursoId } = useParametrosRota<{ modulo?: string; recursoId?: string }>();

  const verticaisAtivos = useMemo(
    () => resolverVerticaisRecursosAtivos(config.escritorio.modulosAtivos),
    [config.escritorio.modulosAtivos],
  );
  const moduloValido = ehModuloRecurso(modulo);

  useEffect(() => {
    if (!moduloValido || !recursoId) {
      irPara(`/recursos/${verticaisAtivos[0]}`);
    }
  }, [moduloValido, recursoId, verticaisAtivos, irPara]);

  if (!moduloValido || !recursoId) return null;

  return <RecursoCliente modulo={modulo} recursoId={recursoId} />;
}
