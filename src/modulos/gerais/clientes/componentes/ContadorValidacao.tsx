import { usePermissao } from '../../../../nucleo/acessos';
import { useContadoresValidacao } from '../servicos/useClientes';

// número de cadastros e respostas do Express aguardando, ao lado de "Validação" no menu
export function ContadorValidacao() {
  const podeValidar = usePermissao('clientes:validacao-app:executar');
  const { total } = useContadoresValidacao(podeValidar);
  if (!total) return null;
  return <span className="text-xs font-semibold tabular-nums text-lateral-ativo">{total}</span>;
}
