import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { ID_ABA_REQUERIMENTOS, ID_ABA_TRATAR, ROTULO_ABA_TRATAR, rotuloCiclo } from './codigosDefeso';
import { servicoDefesoApi } from './servicoDefesoApi';

/** os notificados de todos os ciclos, com o prazo, e o que ainda não foi requerido */
export async function buscarInicioDefeso(config: ConfigEscritorio): Promise<ResumoInicio> {
  const ciclos = await Promise.all(
    config.defeso.ciclos.map(async ({ id }) => {
      const [notificados, tratamento] = await Promise.all([
        servicoDefesoApi.listarFila({ ciclo: id, situacao: 'notificado' }),
        servicoDefesoApi.listarTratamento({ ciclo: id }),
      ]);
      const filas = [
        { etapa: ID_ABA_TRATAR, rotulo: ROTULO_ABA_TRATAR, total: tratamento.total },
        { etapa: 'em_preparacao', rotulo: 'Em preparação', total: notificados.contagem.em_preparacao ?? 0 },
        { etapa: 'preparado', rotulo: 'A protocolar', total: notificados.contagem.preparado ?? 0 },
        { etapa: 'notificado', rotulo: 'Notificados', total: notificados.contagem.notificado ?? 0 },
      ].filter((f) => f.total > 0);
      return { id, filas, notificados: notificados.servicos };
    }),
  );
  // o ciclo só aparece quando há mais de um com o que tratar
  const varios = ciclos.filter((c) => c.filas.length > 0).length > 1;
  return {
    casos: ciclos.flatMap((c) =>
      c.notificados
        .filter((s) => s.prazoNotificacao)
        .map((s) => ({
          id: s.id,
          clienteNome: s.nome,
          etapa: 'Notificado',
          falta: s.exigencia,
          prazo: s.prazoNotificacao!,
          proximo: 30,
          regiao: s.regiaoNome || null,
          acao: 'Resolver a notificação',
          servico: { id: s.id, clienteId: s.clienteId },
        })),
    ),
    filas: ciclos.flatMap((c) =>
      c.filas.map((f) => ({
        rotulo: varios ? `${f.rotulo} ${rotuloCiclo(c.id)}` : f.rotulo,
        total: f.total,
        caminho: `/defeso/${c.id}?aba=${ID_ABA_REQUERIMENTOS}&etapa=${f.etapa}`,
      })),
    ),
  };
}
