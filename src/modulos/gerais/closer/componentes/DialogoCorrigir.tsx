import { useState } from 'react';
import { Botao, Modal, useAviso } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { SERVICO_VAZIO } from '../../clientes/componentes/CamposServico';
import { corpoProdutos, faltasProdutos, type ItemVenda } from '../servicos/codigosCloser';
import { servicoVendasApi, type Venda } from '../servicos/servicoVendasApi';
import { ListaProdutos } from './ListaProdutos';

/** Corrige os produtos da venda: o que entra, o que sai e qual é a alternativa. */
export function DialogoCorrigir({ venda, aoFechar, aoSalvar }: { venda: Venda; aoFechar: () => void; aoSalvar: () => void }) {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const [itens, definirItens] = useState<ItemVenda[]>(() =>
    venda.produtos.map((p) => ({
      produto: p.produto,
      servico: SERVICO_VAZIO,
      alternativa: p.alternativa,
      atual: { id: p.id, nome: p.nome, valor: p.valor, setor: p.setor, inviavel: p.etapa === 'inviavel' },
    })),
  );
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [enviando, definirEnviando] = useState(false);

  async function salvar() {
    const f = faltasProdutos(itens, config.closer.produtos, config.defeso.portarias);
    definirErros(f);
    if (Object.keys(f).length) return;
    definirEnviando(true);
    try {
      await servicoVendasApi.corrigirProdutos(venda.id, corpoProdutos(itens, config.closer.produtos));
      notificar({ tom: 'sucesso', titulo: 'Produtos corrigidos' });
      aoSalvar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      else notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível gravar' });
    } finally {
      definirEnviando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={() => !enviando && aoFechar()}
      titulo="Corrigir produtos"
      tamanho="lg"
      rodape={
        <Botao carregando={enviando} onClick={() => void salvar()}>
          Salvar
        </Botao>
      }
    >
      <ListaProdutos
        valor={itens}
        aoMudar={definirItens}
        erros={erros}
        aoLimparErros={(chaves) => definirErros((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !chaves.includes(k))))}
        desabilitado={enviando}
      />
    </Modal>
  );
}
