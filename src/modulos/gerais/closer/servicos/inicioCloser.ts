import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoVendasApi } from './servicoVendasApi';

/** as pastas que o Fechador ainda tem abertas; as fechadas aparecem pela Controladoria */
export async function buscarInicioCloser(): Promise<ResumoInicio> {
  const { vendas } = await servicoVendasApi.quadro();
  return {
    casos: [],
    filas: [{ rotulo: 'Pastas abertas', total: vendas.filter((v) => v.situacao === 'pasta').length, caminho: '/closer/pos-venda?etapa=pasta' }],
  };
}
