import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoCobrancaApi } from './servicoCobrancaApi';

/** quantos clientes cobrar; valores ficam no Financeiro */
export async function buscarInicioCobranca(): Promise<ResumoInicio> {
  const { contagem } = await servicoCobrancaApi.listar({ modulo: '', ciclo: '', situacao: 'atrasada', regiaoId: '', busca: '', pagina: 1 });
  return {
    casos: [],
    filas: [{ rotulo: 'Clientes com parcela atrasada', total: contagem.atrasada ?? 0, caminho: '/cobranca?etapa=atrasada' }],
  };
}
