import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoVendasApi } from './servicoVendasApi';

/** as pastas que o Fechador ainda tem abertas; as fechadas aparecem pela Controladoria */
export async function buscarInicioCloser(): Promise<ResumoInicio> {
  const { vendas } = await servicoVendasApi.quadro();
  const abertas = vendas.filter((v) => v.situacao === 'pasta');
  return {
    casos: [],
    filas: [{ rotulo: 'Pastas abertas', total: abertas.length, regioes: abertas.map((v) => v.regiaoId), caminho: '/closer/pos-venda?etapa=pasta' }],
  };
}
