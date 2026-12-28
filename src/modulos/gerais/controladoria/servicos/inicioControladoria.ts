import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoVendasApi } from '../../closer/servicos/servicoVendasApi';

export async function buscarInicioControladoria(): Promise<ResumoInicio> {
  const vendas = await servicoVendasApi.controladoria();
  const devolvidas = vendas.filter((v) => v.devolucao).length;
  return {
    casos: [],
    filas: [
      { rotulo: 'Pastas a validar', total: vendas.length - devolvidas, caminho: '/controladoria' },
      { rotulo: 'Pastas devolvidas', total: devolvidas, caminho: '/controladoria' },
    ],
  };
}
