import { useState } from 'react';
import { Botao, Campo, Modal, useAviso } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoCobrancaApi, type FichaCobranca } from '../servicos/servicoCobrancaApi';

/** Outro vencimento para o boleto que ainda não foi pago. */
export function ModalVencimentoBoleto({
  boleto,
  aoFechar,
  aoSalvar,
}: {
  boleto: { id: string; vencimento: string };
  aoFechar: () => void;
  aoSalvar: (ficha: FichaCobranca) => void;
}) {
  const { notificar } = useAviso();
  const [vencimento, definirVencimento] = useState(boleto.vencimento);
  const [erro, definirErro] = useState<string | undefined>();
  const [salvando, definirSalvando] = useState(false);

  async function salvar() {
    definirSalvando(true);
    definirErro(undefined);
    try {
      const ficha = await servicoCobrancaApi.alterarVencimentoBoleto(boleto.id, vencimento);
      notificar({ tom: 'sucesso', titulo: 'Vencimento alterado' });
      aoSalvar(ficha);
    } catch (e) {
      if (e instanceof ErroApi && e.campos?.vencimento) definirErro(e.campos.vencimento);
      else notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Vencimento do boleto"
      tamanho="sm"
      rodape={
        <Botao
          icone="check"
          carregando={salvando}
          disabled={!vencimento || vencimento === boleto.vencimento}
          onClick={() => void salvar()}
        >
          Salvar
        </Botao>
      }
    >
      <Campo rotulo="Vencimento" tipo="data" obrigatorio valor={vencimento} aoMudar={definirVencimento} erro={erro} />
    </Modal>
  );
}
