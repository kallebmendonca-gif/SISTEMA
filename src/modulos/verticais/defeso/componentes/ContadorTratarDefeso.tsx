import type { ComponentType } from 'react';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import type { PropriedadesContador } from '../../../../nucleo/tipos';
import { lerCicloAtualDefeso } from '../servicos/cicloAtualDefeso';
import { useTratamentoDefeso } from '../servicos/useTratamentoDefeso';

const contadores = new Map<string, ComponentType<PropriedadesContador>>();

/** quantos clientes aguardam tratamento no ciclo; sem ciclo, no que está aberto. Um componente por ciclo, sempre o mesmo */
export function contadorTratarDefeso(ciclo = ''): ComponentType<PropriedadesContador> {
  if (!contadores.has(ciclo)) {
    contadores.set(ciclo, function ContadorDoCiclo(p: PropriedadesContador) {
      return <ContadorTratar {...p} cicloFixo={ciclo} />;
    });
  }
  return contadores.get(ciclo)!;
}

function ContadorTratar({ exibir, cicloFixo }: PropriedadesContador & { cicloFixo: string }) {
  const { config } = useConfiguracao();
  const { caminhoAtual } = useNavegacao();
  const daRota = /^\/defeso\/([^/]+)/.exec(caminhoAtual)?.[1];
  const ids = config.defeso.ciclos.map((c) => c.id);
  const guardado = lerCicloAtualDefeso();
  const ciclo =
    cicloFixo ||
    ((daRota && ids.includes(daRota) ? daRota : null) ??
    (guardado && ids.includes(guardado) ? guardado : null) ??
    [...ids].sort((a, b) => b.localeCompare(a))[0] ??
    '');
  const { totalAba } = useTratamentoDefeso({ ciclo, busca: '', setor: '', rgp: '', regiaoId: '', pagina: 1 });
  if (!totalAba) return null;
  if (exibir) return <>{exibir(totalAba)}</>;
  return <span className="text-xs font-semibold tabular-nums text-lateral-ativo">{totalAba}</span>;
}
