import type { ReactNode } from 'react';
import { Botao, EstadoCarregando, EstadoErro, Modal } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarCpf } from '../servicos/regrasClientes';

export interface PropriedadesModalServico {
  /** null enquanto o serviço carrega */
  servico: {
    clienteId: string;
    nome: string;
    cpf: string;
    regiaoNome?: string | null;
    localidadeNome?: string | null;
  } | null;
  erro: string | null;
  aoTentarNovamente: () => void;
  aoFechar: () => void;
  children: ReactNode;
}

/** O serviço de um cliente num diálogo: quem é o cliente em cima, o módulo preenche o meio. */
export function ModalServico({ servico, erro, aoTentarNovamente, aoFechar, children }: PropriedadesModalServico) {
  const { caminhoAtual, irPara } = useNavegacao();
  const veCliente = usePermissao('clientes:cliente:ver');
  const ficha = servico && `/clientes/${servico.clienteId}`;
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      tamanho="xl"
      titulo={servico?.nome ?? 'Serviço'}
      descricao={
        servico
          ? [formatarCpf(servico.cpf), servico.regiaoNome, servico.localidadeNome].filter(Boolean).join(' · ')
          : undefined
      }
      rodape={
        ficha && veCliente && caminhoAtual !== ficha ? (
          <Botao variante="secundaria" icone="user" onClick={() => irPara(ficha)}>
            Ficha do cliente
          </Botao>
        ) : undefined
      }
    >
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={aoTentarNovamente} />
      ) : servico ? (
        <div className="space-y-4">{children}</div>
      ) : (
        <EstadoCarregando variante="cartoes" quantidade={2} />
      )}
    </Modal>
  );
}
