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
  /** Situação que habilita o envio ('notificado' no Defeso, 'exigencia' no Previdenciário). */
  situacaoElegivel: string;
  recursoId?: string | null;
  podeEditarServico?: boolean;
  /** sm no cabeçalho de um cartão */
  tamanho?: 'sm';
}

/**
 * Botão reutilizável de entrada em Recursos e acertos a partir dos verticais.
 * Nunca aparece em situação indeferido.
 */
export function BotaoRecursoServico({
  modulo,
  servicoId,
  situacao,
  situacaoElegivel,
  recursoId,
  podeEditarServico = true,
  tamanho,
}: PropriedadesBotaoRecursoServico) {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeVerRecurso = usePermissao('recursos:processo:ver');
  const [enviando, definirEnviando] = useState(false);
  const [confirmando, definirConfirmando] = useState(false);

  if (situacao === 'indeferido') return null;

  if (recursoId) {
    if (!podeVerRecurso) return null;
    return (
      <Botao
        variante="secundaria"
        tamanho={tamanho}
        icone="file-check"
        onClick={() => irPara(`/recursos/${modulo}/${recursoId}`)}
      >
        Ver caso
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
      );
      irPara(`/recursos/${modulo}/${novoId}`);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao enviar para Recursos e acertos',
      });
    } finally {
      definirEnviando(false);
    }
  }

  // a confirmação fica no lugar do botão, sem abrir outro diálogo
  if (confirmando)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-texto">Enviar para Recursos e acertos?</span>
        <Botao variante="secundaria" tamanho={tamanho} disabled={enviando} onClick={() => definirConfirmando(false)}>
          Cancelar
        </Botao>
        <Botao tamanho={tamanho} carregando={enviando} onClick={() => void enviar()}>
          Enviar
        </Botao>
      </div>
    );

  return (
    <Botao variante="primaria" tamanho={tamanho} icone="file-check" onClick={() => definirConfirmando(true)}>
      Enviar para Recursos e acertos
    </Botao>
  );
}
