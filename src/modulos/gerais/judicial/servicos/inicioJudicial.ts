import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { TIPOS_PRAZO } from './codigosJudicial';
import { servicoJudicialApi } from './servicoJudicialApi';

/** prazos e audiências dos próximos 60 dias (e os vencidos), e o que aguarda leitura ou cadastro */
export async function buscarInicioJudicial(
  _config: ConfigEscritorio,
  pode: (permissao: string) => boolean,
): Promise<ResumoInicio> {
  const [urgencias, processos, aReceber, encontrados] = await Promise.all([
    servicoJudicialApi.listarUrgencias(60),
    servicoJudicialApi.listarFila({ aba: 'andamento' }),
    servicoJudicialApi.listarFila({ aba: 'a_receber' }),
    pode('judicial:processo:criar') ? servicoJudicialApi.contarEncontrados() : 0,
  ]);
  const regiaoDo = new Map(processos.itens.map((p) => [p.id, p.regiaoId]));
  const naoLidas = [...new Set(urgencias.notificacoes.map((n) => n.processoId))];
  return {
    casos: urgencias.prazos.map((z) => ({
      id: z.id,
      clienteNome: z.clienteNome,
      etapa: TIPOS_PRAZO[z.tipo],
      falta: z.descricao || null,
      prazo: z.data,
      hora: z.hora,
      proximo: 7,
      regiao: regiaoDo.get(z.processoId) ?? null,
      responsavel: z.advogadoNome,
      acao: 'Abrir o processo',
      caminho: `/judicial/${z.processoId}`,
    })),
    filas: [
      { rotulo: 'A receber', total: aReceber.total, regioes: aReceber.itens.map((p) => p.regiaoId), caminho: '/judicial?etapa=a_receber' },
      {
        rotulo: 'Com movimentação não lida',
        total: naoLidas.length,
        regioes: naoLidas.map((id) => regiaoDo.get(id) ?? null),
        caminho: '/judicial?etapa=nao_lidas',
      },
      { rotulo: 'Encontrados sem cadastro', total: encontrados, caminho: '/judicial/encontrados' },
    ],
  };
}
