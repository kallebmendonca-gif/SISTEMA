import type { ResumoInicio } from '../../../../nucleo/tipos';
import { servicoCobrancaApi } from './servicoCobrancaApi';

/** quantos clientes cobrar; valores ficam no Financeiro */
export async function buscarInicioCobranca(): Promise<ResumoInicio> {
  const pagina = (n: number) => servicoCobrancaApi.listar({ modulo: '', ciclo: '', situacao: 'atrasada', regiaoId: '', busca: '', pagina: n });
  const primeira = await pagina(1);
  const outras = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(primeira.total / primeira.porPagina) - 1) }, (_, i) => pagina(i + 2)));
  const clientes = [primeira, ...outras].flatMap((p) => p.clientes);
  return {
    casos: [],
    filas: [{ rotulo: 'Clientes com parcela atrasada', total: primeira.contagem.atrasada ?? 0, regioes: clientes.map((c) => (c.regiaoCodigo === null ? null : String(c.regiaoCodigo))), caminho: '/cobranca?etapa=atrasada' }],
  };
}
