import { useEffect, useMemo } from 'react';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ListaRecursos } from '../componentes/ListaRecursos';
import {
  ehModuloRecurso,
  resolverVerticaisRecursosAtivos,
} from '../servicos/codigosRecursos';

export default function TelaListaRecursos() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { modulo } = useParametrosRota<{ modulo?: string }>();

  const verticaisAtivos = useMemo(
    () => resolverVerticaisRecursosAtivos(config.escritorio.modulosAtivos),
    [config.escritorio.modulosAtivos],
  );
  const primeiroVertical = verticaisAtivos[0];
  const moduloValido = ehModuloRecurso(modulo) && verticaisAtivos.includes(modulo);

  useEffect(() => {
    if (!moduloValido) {
      irPara(`/recursos/${primeiroVertical}`);
    }
  }, [moduloValido, primeiroVertical, irPara]);

  if (!moduloValido) return null;

  return <ListaRecursos modulo={modulo} />;
}
