import { diaLocal } from '../../../../design-system/utilitarios/prazos';
import type { ConfigEscritorio, ResumoInicio } from '../../../../nucleo/tipos';
import { servicoPrevidenciarioApi, SITUACOES_PREV } from './servicoPrevidenciarioApi';

/** os benefícios a requerer, com o prazo, e as exigências abertas */
export async function buscarInicioPrevidenciario(config: ConfigEscritorio): Promise<ResumoInicio> {
  const etapas = ['em_preparacao', 'exigencia', 'pendente_cliente'] as const;
  const listas = await Promise.all(etapas.map((situacao) => servicoPrevidenciarioApi.listarFila({ situacao })));
  const lista = listas[0];
  const rotulo = Object.fromEntries(config.previdenciario.beneficios.map((b) => [b.id, b.rotulo]));
  return {
    casos: lista.servicos
      .filter((b) => b.prazoRequerimento)
      .map((b) => ({
        id: b.id,
        clienteNome: b.nome,
        etapa: SITUACOES_PREV.em_preparacao.rotulo,
        falta: rotulo[b.beneficio] ?? b.titulo,
        prazo: diaLocal(b.prazoRequerimento),
        proximo: 7,
        regiao: b.regiaoId,
        acao: 'Requerer o benefício',
        servico: { id: b.id, clienteId: b.clienteId },
      })),
    filas: etapas.map((s, i) => ({
      rotulo: SITUACOES_PREV[s].rotulo,
      total: listas[i].total,
      regioes: listas[i].servicos.map((b) => b.regiaoId),
      caminho: `/previdenciario?etapa=${s}`,
    })),
  };
}
