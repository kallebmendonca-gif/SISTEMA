import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { resolverVerticaisRecursosAtivos, ROTULO_VERTICAL_RECURSO } from './codigosRecursos';
import { servicoRecursosApi } from './servicoRecursosApi';

export async function buscarInicioRecursos(config: ConfigEscritorio): Promise<ResumoInicio> {
  const filas = await Promise.all(
    resolverVerticaisRecursosAtivos(config.escritorio.modulosAtivos).map(async (modulo) => {
      const r = await servicoRecursosApi.listar({ modulo, situacao: 'andamento', porPagina: 1000 });
      return {
        rotulo: config.escritorio.rotulos[modulo] ?? ROTULO_VERTICAL_RECURSO[modulo],
        total: r.contagem.andamento,
        regioes: r.itens.map((x) => x.regiao?.id ?? null),
        caminho: `/recursos/${modulo}?etapa=andamento`,
      };
    }),
  );
  return { casos: [], filas };
}
