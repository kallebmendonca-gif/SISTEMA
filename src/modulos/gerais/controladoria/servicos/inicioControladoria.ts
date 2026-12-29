import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoVendasApi, voltouDoSetor } from '../../closer/servicos/servicoVendasApi';

export async function buscarInicioControladoria(): Promise<ResumoInicio> {
  const vendas = await servicoVendasApi.controladoria();
  const devolvidas = vendas.filter(voltouDoSetor).length;
  return {
    casos: [],
    filas: [
      { rotulo: 'Pastas a conferir', total: vendas.length - devolvidas, caminho: '/controladoria' },
      { rotulo: 'Pastas devolvidas', total: devolvidas, caminho: '/controladoria' },
    ],
  };
}
