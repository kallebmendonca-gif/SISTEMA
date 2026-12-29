import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoVendasApi } from './servicoVendasApi';

/** as pastas que o Sucesso do Cliente ainda completa; as completas aparecem pela Controladoria */
export async function buscarInicioCloser(): Promise<ResumoInicio> {
  const { vendas } = await servicoVendasApi.quadro();
  return {
    casos: [],
    filas: [{ rotulo: 'Pastas a completar', total: vendas.filter((v) => v.produtos.some((p) => p.etapa === 'pasta')).length, caminho: '/closer/pos-venda' }],
  };
}
