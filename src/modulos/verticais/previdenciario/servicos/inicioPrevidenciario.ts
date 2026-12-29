import { diaLocal } from '../../../../design-system/utilitarios/prazos';
import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { servicoPrevidenciarioApi, SITUACOES_PREV } from './servicoPrevidenciarioApi';
import { ACAO_PREV, prazoDoBeneficio } from './vezPrevidenciario';

/** o que tem prazo: os benefícios a requerer e as exigências a cumprir */
export async function buscarInicioPrevidenciario(config: ConfigEscritorio): Promise<ResumoInicio> {
  const lista = await servicoPrevidenciarioApi.listarFila({ situacao: 'em_preparacao,exigencia,pendente_cliente' });
  const rotulo = Object.fromEntries(config.previdenciario.beneficios.map((b) => [b.id, b.rotulo]));
  return {
    casos: lista.servicos
      .flatMap((b) => {
        const prazo = prazoDoBeneficio(b);
        return prazo ? [{ b, prazo }] : [];
      })
      .map(({ b, prazo }) => ({
        id: b.id,
        clienteNome: b.nome,
        etapa: SITUACOES_PREV[b.situacao].rotulo,
        falta: rotulo[b.beneficio] ?? b.titulo,
        prazo: prazo.length > 10 ? diaLocal(prazo) : prazo,
        proximo: 7,
        regiao: b.regiaoId,
        acao: ACAO_PREV[b.situacao],
        servico: { id: b.id, clienteId: b.clienteId },
      })),
    filas: (['em_preparacao', 'exigencia', 'pendente_cliente'] as const).map((s) => ({
      rotulo: SITUACOES_PREV[s].rotulo,
      total: lista.contagem[s] ?? 0,
      caminho: `/previdenciario?etapa=${s}`,
    })),
  };
}
