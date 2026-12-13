import { useState } from 'react';
import { Botao, useAviso } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type { ModuloRecurso } from '../tipos';

export interface PropriedadesBotaoRecursoServico {
  modulo: ModuloRecurso;
  servicoId: string;
  situacao: string;
  /** Situação que habilita o envio ao Recurso ('notificado' no Defeso, 'exigencia' no Previdenciário). */
  situacaoElegivel: string;
  recursoId?: string | null;
  podeEditarServico?: boolean;
  contexto?: {
    clienteId?: string;
    nome?: string;
    cpf?: string;
    regiao?: { id: string; nome: string } | null;
    localidade?: string;
    tituloOrigem?: string;
  };
}

/**
 * Botão reutilizável de entrada no Recurso a partir dos verticais (Defeso e Previdenciário).
 * Nunca aparece em situação indeferido.
 */
export function BotaoRecursoServico({
  modulo,
  servicoId,
  situacao,
  situacaoElegivel,
  recursoId,
  podeEditarServico = true,
  contexto,
}: PropriedadesBotaoRecursoServico) {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeVerRecurso = usePermissao('recursos:processo:ver');
  const [enviando, definirEnviando] = useState(false);

  if (situacao === 'indeferido') return null;

  if (recursoId) {
    if (!podeVerRecurso) return null;
    return (
      <Botao
        variante="secundaria"
        icone="file-check"
        onClick={() => irPara(`/recursos/${modulo}/${recursoId}`)}
      >
        Ver recurso
      </Botao>
    );
  }

  if (situacao !== situacaoElegivel || !podeEditarServico) return null;

  async function enviar() {
    definirEnviando(true);
    try {
      const { recursoId: novoId } = await servicoRecursosApi.abrirPorServico(
        modulo,
        servicoId,
        contexto,
      );
      irPara(`/recursos/${modulo}/${novoId}`);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao enviar para Recurso',
      });
    } finally {
      definirEnviando(false);
    }
  }

  return (
    <Botao
      variante="primaria"
      icone="file-check"
      carregando={enviando}
      disabled={enviando}
      onClick={() => void enviar()}
    >
      Enviar para Recurso
    </Botao>
  );
}
