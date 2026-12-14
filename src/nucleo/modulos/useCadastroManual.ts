import { usePermissao } from '../acessos';
import { useModulos } from './pontos-extensao';
import type { SetorCadastro } from '../tipos';
import { useConfiguracao } from '../configuracao';

/** o botão Cadastrar cliente: os setores que o gestor abriu, entre os módulos ativos */
export function useCadastroManual(): { setores: SetorCadastro[]; pode: boolean } {
  const { config } = useConfiguracao();
  const { modulosAtivos } = useModulos();
  const podeCriar = usePermissao('clientes:cliente:criar');
  const setores = config.clientes.cadastroManual.filter((s) => modulosAtivos.some((m) => m.id === s));
  return { setores, pode: podeCriar && setores.length > 0 };
}
