import { usePermissao } from '../acessos';
import { useConfiguracao } from '../configuracao';

/** o módulo está ligado no escritório e a pessoa tem a permissão dele */
export function useModuloAlcancado(modulo: string, permissao: string): boolean {
  const { config } = useConfiguracao();
  const pode = usePermissao(permissao);
  const ativos = config.escritorio.modulosAtivos;
  return pode && (!ativos.length || ativos.includes(modulo));
}
