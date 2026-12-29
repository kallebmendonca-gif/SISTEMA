import { useState } from 'react';
import { Botao, BotaoPilula, useAviso } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { emitirMudancaServico } from '../../../../nucleo/servico/mudanca';
import { servicoPrevidenciarioApi, type BeneficioPrev } from '../servicos/servicoPrevidenciarioApi';

/** o indeferido segue para o Judicial: enviar, cancelar enquanto ninguém recebeu, ou abrir o processo */
export function BotaoJudicial({
  beneficio: b,
  podeEditar,
  tamanho,
  vidro,
}: {
  beneficio: Pick<BeneficioPrev, 'id' | 'situacao' | 'judicial'>;
  podeEditar: boolean;
  tamanho?: 'sm';
  /** sobre o painel na cor do escritório */
  vidro?: boolean;
}) {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const { modulosAtivos } = useModulos();
  const veProcesso = usePermissao('judicial:processo:ver');
  const [confirmando, definirConfirmando] = useState(false);
  const [gravando, definirGravando] = useState(false);

  const enviado = Boolean(b.judicial?.enviadoEm) && !b.judicial?.recebidoEm;
  const processoId = b.judicial?.processoId;

  async function gravar() {
    definirGravando(true);
    try {
      await (enviado ? servicoPrevidenciarioApi.cancelarEnvioAoJudicial(b.id) : servicoPrevidenciarioApi.enviarAoJudicial(b.id));
      notificar({ tom: 'sucesso', titulo: enviado ? 'Envio ao Judicial cancelado' : 'Enviado ao Judicial' });
      definirConfirmando(false);
      emitirMudancaServico();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao gravar' });
    } finally {
      definirGravando(false);
    }
  }

  const botao = (rotulo: string, principal: boolean, aoClicar: () => void, icone?: string) =>
    vidro ? (
      <BotaoPilula tom={principal ? 'papel' : 'vidro'} icone={icone} disabled={gravando} onClick={aoClicar}>
        {rotulo}
      </BotaoPilula>
    ) : (
      <Botao variante={principal ? 'primaria' : 'secundaria'} tamanho={tamanho} icone={icone} disabled={gravando} onClick={aoClicar}>
        {rotulo}
      </Botao>
    );

  if (!modulosAtivos.some((m) => m.id === 'judicial')) return null;
  if (processoId) return veProcesso ? botao('Ver processo', false, () => irPara(`/judicial/${processoId}`), 'gavel') : null;
  if (!podeEditar || b.situacao !== 'indeferido') return null;

  // a confirmação fica no lugar do botão, sem abrir outro diálogo
  if (confirmando)
    return (
      <div className="flex flex-wrap items-center gap-2" role="group">
        <span className="text-sm">{enviado ? 'Cancelar o envio?' : 'Enviar ao Judicial?'}</span>
        {botao('Não', false, () => definirConfirmando(false))}
        {botao(enviado ? 'Cancelar envio' : 'Enviar', true, () => void gravar())}
      </div>
    );
  return botao(enviado ? 'Cancelar envio ao Judicial' : 'Enviar ao Judicial', !enviado, () => definirConfirmando(true), 'gavel');
}
