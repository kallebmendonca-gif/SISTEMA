import { Suspense, useRef, useState } from 'react';
import { Botao, CabecalhoCartao, Cartao, EstadoCarregando, EstadoVazio, Selo, Tabela, useAviso, useGuardaEdicao } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useServicoAberto } from '../../../../nucleo/servico';
import { ordenarServicos } from '../servicos/ordenarServicos';
import { ESTILO_SITUACAO_CADASTRO_APP, formatarDataHoraBr, rotuloSetorPedido } from '../servicos/codigosClientes';
import type { PedidoValidacao, ServicoClienteApiItem } from '../tipos';
import { PastaDoServico } from '../../ged/componentes/PastaDoServico';
import { ListaServicos } from './ListaServicos';
import { ModalNovoServico } from './ModalNovoServico';
import { ServicoNaFicha } from './ModalServico';

export interface PropriedadesSituacaoFichaCliente {
  clienteId: string;
  servicos: ServicoClienteApiItem[];
  /** serviços pedidos que esperam a validação: viram serviço na aprovação */
  pedidos?: PedidoValidacao[];
  podeValidar?: boolean;
  /** um serviço novo foi pedido */
  aoPedir?: () => void;
  podeAbrirNovo: boolean;
  aoVerArquivos: (subpasta: string) => void;
}

/** O que está acontecendo com o cliente: o serviço que pede atenção, inteiro, e embaixo todos os outros. */
export function SituacaoFichaCliente({ clienteId, servicos, pedidos = [], podeValidar, aoPedir, podeAbrirNovo, aoVerArquivos }: PropriedadesSituacaoFichaCliente) {
  const { aberto, podeAbrir, moduloDe } = useServicoAberto();
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();
  const { notificar } = useAviso();
  const { irPara } = useNavegacao();
  const [escolhido, definirEscolhido] = useState(aberto?.id ?? null);
  const [novoAberto, definirNovoAberto] = useState(false);
  const [versao, definirVersao] = useState(0);
  const topo = useRef<HTMLDivElement>(null);

  // o que foi encaminhado a outro setor fica só na lista
  const abre = (s: ServicoClienteApiItem) => s.situacao !== 'retirado' && !s.doFinanceiro && podeAbrir(s.modulo);
  const ordenados = ordenarServicos(servicos);
  const atual = ordenados.find((s) => s.id === escolhido && abre(s)) ?? ordenados.find(abre);
  const Conteudo = atual && moduloDe(atual.modulo)?.Dialogo;

  const botaoNovo = podeAbrirNovo && (
    <Botao variante="secundaria" icone="plus" onClick={() => definirNovoAberto(true)}>
      Novo serviço
    </Botao>
  );

  return (
    <div ref={topo} className="scroll-mt-24 space-y-5">
      {atual && <PastaDoServico key={atual.id} servicoId={atual.id} situacao={`${atual.situacao}-${versao}`} />}
      {atual && Conteudo && (
        <ServicoNaFicha.Provider value>
          <Suspense fallback={<EstadoCarregando variante="cartoes" quantidade={2} />}>
            <Conteudo key={`${atual.id}-${versao}`} servicoId={atual.id} aoFechar={() => definirVersao((v) => v + 1)} />
          </Suspense>
        </ServicoNaFicha.Provider>
      )}

      {pedidos.length > 0 && (
        <Cartao>
          <CabecalhoCartao titulo="Serviços pedidos" acoes={servicos.length === 0 && botaoNovo} />
          <Tabela
            dados={pedidos}
            colunas={[
              { id: 'setor', cabecalho: 'Serviço', renderizar: (p) => <span className="font-medium text-texto">{rotuloSetorPedido(p.modulo)}</span> },
              {
                id: 'situacao',
                cabecalho: 'Situação',
                renderizar: (p) => <Selo tom={ESTILO_SITUACAO_CADASTRO_APP[p.situacao].tom}>{p.situacao === 'em_analise' ? 'Em validação' : ESTILO_SITUACAO_CADASTRO_APP[p.situacao].rotulo}</Selo>,
              },
              { id: 'recebido', cabecalho: 'Recebido em', renderizar: (p) => <span className="tabular-nums text-texto-suave">{formatarDataHoraBr(p.recebidoEm)}</span> },
            ]}
            obterChave={(p) => p.id}
            contagem={false}
            aoClicarLinha={podeValidar ? (p) => irPara(`/clientes?aba=validacao&cadastro=${p.id}`, { origem: 'Ficha' }) : undefined}
          />
        </Cartao>
      )}

      {servicos.length === 0 ? (
        pedidos.length === 0 && <EstadoVazio icone="briefcase" titulo="Nenhum serviço" acao={botaoNovo} />
      ) : (
        <Cartao>
          <CabecalhoCartao titulo="Todos os serviços" acoes={botaoNovo} />
          <ListaServicos
            servicos={ordenados}
            atualId={atual?.id}
            podeAbrir={abre}
            aoAbrir={(s) =>
              confirmarSaidaSeAlterado(() => {
                definirEscolhido(s.id);
                topo.current?.scrollIntoView({ block: 'start' });
              })
            }
            aoVerArquivos={aoVerArquivos}
          />
        </Cartao>
      )}

      {podeAbrirNovo && (
        <ModalNovoServico
          aberto={novoAberto}
          clienteId={clienteId}
          aoFechar={() => definirNovoAberto(false)}
          aoEnviar={() => {
            definirNovoAberto(false);
            notificar({ tom: 'sucesso', titulo: 'Enviado para validação' });
            aoPedir?.();
          }}
        />
      )}
    </div>
  );
}
