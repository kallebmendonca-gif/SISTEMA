import { useEffect, useMemo } from 'react';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ConfiguracaoRecurso } from '../componentes/ConfiguracaoRecurso';
import {
  ehModuloRecurso,
  resolverVerticaisRecursosAtivos,
} from '../servicos/codigosRecursos';

export default function TelaConfiguracaoRecurso() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { modulo } = useParametrosRota<{ modulo?: string }>();

  const verticaisAtivos = useMemo(
    () => resolverVerticaisRecursosAtivos(config.escritorio.modulosAtivos),
    [config.escritorio.modulosAtivos],
  );
  const moduloValido = ehModuloRecurso(modulo);

  useEffect(() => {
    if (!moduloValido) {
      irPara(`/recursos/${verticaisAtivos[0]}/configuracao`);
    }
  }, [moduloValido, verticaisAtivos, irPara]);

  if (!moduloValido) return null;

  return <ConfiguracaoRecurso modulo={modulo} />;
}
