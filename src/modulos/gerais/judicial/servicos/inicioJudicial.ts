import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { TIPOS_PRAZO } from './codigosJudicial';
import { servicoJudicialApi } from './servicoJudicialApi';

/** prazos e audiências dos próximos 60 dias (e os vencidos), e o que aguarda leitura ou cadastro */
export async function buscarInicioJudicial(
  _config: ConfigEscritorio,
  pode: (permissao: string) => boolean,
): Promise<ResumoInicio> {
  const [urgencias, processos, encontrados] = await Promise.all([
    servicoJudicialApi.listarUrgencias(60),
    servicoJudicialApi.listarProcessos({ aba: 'andamento', porPagina: 1 }),
    pode('judicial:processo:criar') ? servicoJudicialApi.contarEncontrados() : 0,
  ]);
  return {
    casos: urgencias.prazos.map((z) => ({
      id: z.id,
      clienteNome: z.clienteNome,
      etapa: TIPOS_PRAZO[z.tipo],
      falta: z.descricao || null,
      prazo: z.data,
      hora: z.hora,
      proximo: 7,
      responsavel: z.advogadoNome,
      acao: 'Abrir o processo',
      caminho: `/judicial/${z.processoId}`,
    })),
    filas: [
      { rotulo: 'A receber', total: processos.contagem.a_receber, caminho: '/judicial?etapa=a_receber' },
      {
        rotulo: 'Com movimentação não lida',
        total: new Set(urgencias.notificacoes.map((n) => n.processoId)).size,
        caminho: '/judicial?etapa=nao_lidas',
      },
      { rotulo: 'Encontrados sem cadastro', total: encontrados, caminho: '/judicial/encontrados' },
    ],
  };
}
