import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { ID_ABA_REQUERIMENTOS, ID_ABA_TRATAR, ROTULO_ABA_TRATAR, rotuloCiclo } from './codigosDefeso';
import { servicoDefesoApi } from './servicoDefesoApi';

/** os notificados de todos os ciclos, com o prazo, e o que ainda não foi requerido */
export async function buscarInicioDefeso(config: ConfigEscritorio): Promise<ResumoInicio> {
  const ciclos = await Promise.all(
    config.defeso.ciclos.map(async ({ id }) => {
      const naEtapa = (situacao: 'em_preparacao' | 'preparado' | 'notificado') => servicoDefesoApi.listarFila({ ciclo: id, situacao });
      const [emPreparacao, preparados, notificados, tratamento] = await Promise.all([
        naEtapa('em_preparacao'),
        naEtapa('preparado'),
        naEtapa('notificado'),
        servicoDefesoApi.listarFilaTratamento({ ciclo: id }),
      ]);
      const regioes = (l: typeof notificados) => l.servicos.map((s) => s.regiaoNome || null);
      const filas = [
        { etapa: ID_ABA_TRATAR, rotulo: ROTULO_ABA_TRATAR, total: tratamento.length, regioes: tratamento.map((t) => t.regiao?.id ?? null) },
        { etapa: 'em_preparacao', rotulo: 'Em preparação', total: emPreparacao.total, regioes: regioes(emPreparacao) },
        { etapa: 'preparado', rotulo: 'A protocolar', total: preparados.total, regioes: regioes(preparados) },
        { etapa: 'notificado', rotulo: 'Notificados', total: notificados.total, regioes: regioes(notificados) },
      ].filter((f) => f.total > 0);
      return { id, filas, notificados: notificados.servicos };
    }),
  );
  const comMetas = config.defeso.ciclos.filter((c) => c.metasAtivas);
  const daMeta = comMetas.find((c) => c.id === config.defeso.cicloEntrada) ?? comMetas.at(-1);
  const painel = daMeta ? await servicoDefesoApi.obterMetas(daMeta.id).catch(() => null) : null;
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
        regioes: f.regioes,
        caminho: `/defeso/${c.id}?aba=${ID_ABA_REQUERIMENTOS}&etapa=${f.etapa}`,
      })),
    ),
    metas: daMeta && painel ? {
      caminho: `/defeso/${daMeta.id}`,
      regioes: painel.regioes.filter((r) => r.meta > 0).map((r) => ({ regiao: r.id, feito: r.validados, meta: r.meta })),
    } : null,
  };
}
