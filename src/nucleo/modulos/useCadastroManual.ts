import { usePermissao } from '../acessos';
import { useModulos } from './pontos-extensao';
import { BENEFICIOS_INATIVAVEIS } from '../tipos';
import { useConfiguracao } from '../configuracao';

/** o botão Cadastrar cliente: o Defeso se o gestor abriu; o Previdenciário sempre, sem os benefícios que ele fechou */
export function useCadastroManual(): {
  setores: Array<'defeso' | 'previdenciario'>;
  beneficiosFechados: string[];
  pode: boolean;
} {
  const { config } = useConfiguracao();
  const { modulosAtivos } = useModulos();
  const podeCriar = usePermissao('clientes:cliente:criar');
  const abertos: string[] = config.clientes.cadastroManual;
  const ativo = (id: string) => modulosAtivos.some((m) => m.id === id);
  const setores = [
    ...(ativo('defeso') && abertos.includes('defeso') ? (['defeso'] as const) : []),
    ...(ativo('previdenciario') ? (['previdenciario'] as const) : []),
  ];
  const beneficiosFechados = BENEFICIOS_INATIVAVEIS.filter((b) => !abertos.includes(b));
  return { setores, beneficiosFechados, pode: podeCriar && setores.length > 0 };
}
