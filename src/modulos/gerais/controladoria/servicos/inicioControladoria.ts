import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoVendasApi } from '../../closer/servicos/servicoVendasApi';

export async function buscarInicioControladoria(): Promise<ResumoInicio> {
  const vendas = await servicoVendasApi.controladoria();
  const devolvidas = vendas.filter((v) => v.devolucao);
  const aValidar = vendas.filter((v) => !v.devolucao);
  return {
    casos: [],
    filas: [
      { rotulo: 'Pastas a validar', total: aValidar.length, regioes: aValidar.map((v) => v.regiaoId), caminho: '/controladoria' },
      { rotulo: 'Pastas devolvidas', total: devolvidas.length, regioes: devolvidas.map((v) => v.regiaoId), caminho: '/controladoria' },
    ],
  };
}
