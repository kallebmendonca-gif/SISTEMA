import { useAcessos, usuarioTemPermissao } from '../acessos';
import { useModulos } from '../modulos/pontos-extensao';
import { useNavegacao } from '../navegacao';
import { enderecoComServico, lerServicoAberto } from './endereco';

/** Abre um serviço do cliente num diálogo, por cima de qualquer tela. */
export function useServicoAberto() {
  const { caminhoAtual, buscaAtual, irPara, voltar, sobreposto } = useNavegacao();
  const { modulosAtivos } = useModulos();
  const { usuarioAtual } = useAcessos();

  const moduloDe = (id: string) => modulosAtivos.find((m) => m.id === id)?.servicoCliente;

  return {
    aberto: lerServicoAberto(buscaAtual),
    moduloDe,
    /** só abre com o módulo ligado e a permissão de ver o serviço */
    podeAbrir: (modulo: string) => {
      const servico = moduloDe(modulo);
      return Boolean(servico && usuarioTemPermissao(usuarioAtual, servico.permissao));
    },
    abrir: (modulo: string, id: string) =>
      irPara(enderecoComServico(caminhoAtual, buscaAtual, { modulo, id }), { sobrepor: true }),
    /** da fila para a ficha do cliente, já no serviço; quem não vê a ficha abre o serviço por cima */
    abrirNaFicha: (modulo: string, id: string, clienteId: string, origem: string) =>
      usuarioTemPermissao(usuarioAtual, 'clientes:cliente:ver')
        ? irPara(enderecoComServico(`/clientes/${clienteId}`, '', { modulo, id }), { origem })
        : irPara(enderecoComServico(caminhoAtual, buscaAtual, { modulo, id }), { sobrepor: true }),
    // quem chegou pelo link não tem a tela de baixo no histórico
    fechar: () =>
      sobreposto ? voltar() : irPara(enderecoComServico(caminhoAtual, buscaAtual, null), { substituir: true }),
  };
}
