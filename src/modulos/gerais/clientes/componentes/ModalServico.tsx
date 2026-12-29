import { createContext, useContext, type ReactNode } from 'react';
import { Botao, EstadoCarregando, EstadoErro, Modal } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ProdutoDoCloser } from '../../closer/componentes/DialogoEncaminhar';
import { PastaDoServico } from '../../ged/componentes/PastaDoServico';
import { formatarCpf } from '../servicos/regrasClientes';

/** verdadeiro quando o serviço está aberto dentro da ficha do cliente, e não num diálogo */
export const ServicoNaFicha = createContext(false);

export interface PropriedadesModalServico {
  /** null enquanto o serviço carrega */
  servico: {
    id: string;
    situacao: string;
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

/** O serviço de um cliente: dentro da ficha, só o conteúdo; fora dela, num diálogo com quem é o cliente em cima. */
export function ModalServico({ servico, erro, aoTentarNovamente, aoFechar, children }: PropriedadesModalServico) {
  const { caminhoAtual, irPara } = useNavegacao();
  const veCliente = usePermissao('clientes:cliente:ver');
  const naFicha = useContext(ServicoNaFicha);
  const ficha = servico && `/clientes/${servico.clienteId}`;
  const conteudo = erro ? (
    <EstadoErro mensagem={erro} aoTentarNovamente={aoTentarNovamente} />
  ) : servico ? (
    <div className="space-y-5">
      {/* na ficha, a pasta já vem acima do serviço */}
      {!naFicha && <PastaDoServico servicoId={servico.id} situacao={servico.situacao} />}
      <ProdutoDoCloser servicoId={servico.id} versao={servico.situacao} aoEncaminhar={aoFechar} />
      {children}
    </div>
  ) : (
    <EstadoCarregando variante="cartoes" quantidade={2} />
  );
  if (naFicha) return conteudo;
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
      {conteudo}
    </Modal>
  );
}
