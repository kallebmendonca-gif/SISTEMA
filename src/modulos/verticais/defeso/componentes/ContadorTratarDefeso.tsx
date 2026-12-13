import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import type { PropriedadesContador } from '../../../../nucleo/tipos';
import { lerCicloAtualDefeso } from '../servicos/cicloAtualDefeso';
import { useTratamentoDefeso } from '../servicos/useTratamentoDefeso';

// quantos clientes do ciclo aberto aguardam tratamento, ao lado de "A tratar" no menu
export function ContadorTratarDefeso({ exibir }: PropriedadesContador) {
  const { config } = useConfiguracao();
  const { caminhoAtual } = useNavegacao();
  const daRota = /^\/defeso\/([^/]+)/.exec(caminhoAtual)?.[1];
  const ids = config.defeso.ciclos.map((c) => c.id);
  const guardado = lerCicloAtualDefeso();
  const ciclo =
    (daRota && ids.includes(daRota) ? daRota : null) ??
    (guardado && ids.includes(guardado) ? guardado : null) ??
    [...ids].sort((a, b) => b.localeCompare(a))[0] ??
    '';
  const { totalAba } = useTratamentoDefeso({ ciclo, busca: '', setor: '', rgp: '', regiaoId: '', pagina: 1 });
  if (!totalAba) return null;
  if (exibir) return <>{exibir(totalAba)}</>;
  return <span className="text-xs font-semibold tabular-nums text-lateral-ativo">{totalAba}</span>;
}
