import { Botao, CampoLeitura, Selecao } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { CamposServico } from '../../clientes/componentes/CamposServico';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { ITEM_VAZIO, itemDoProduto, ordenarProdutos, pedeServico, subirProduto, valorDoContrato, type ItemVenda } from '../servicos/codigosCloser';

export interface PropriedadesListaProdutos {
  valor: ItemVenda[];
  aoMudar: (v: ItemVenda[]) => void;
  /** chaves `venda.produtos.N.campo` */
  erros: Record<string, string>;
  aoLimparErros: (chaves: string[]) => void;
  desabilitado?: boolean;
}

/** Os produtos do contrato, na ordem. Entre um e outro, se são feitos juntos ou se o de baixo é a alternativa do de cima. */
export function ListaProdutos({ valor: itens, aoMudar, erros, aoLimparErros, desabilitado }: PropriedadesListaProdutos) {
  const { config } = useConfiguracao();
  const catalogo = config.closer.produtos;
  const ativos = catalogo.filter((p) => p.ativo);
  const mudarItem = (i: number, item: ItemVenda) => aoMudar(itens.map((x, k) => (k === i ? item : x)));
  // a posição muda: os erros de todos saem
  const reordenar = (novos: ItemVenda[]) => {
    aoMudar(ordenarProdutos(novos));
    aoLimparErros(Object.keys(erros).filter((k) => k.startsWith('venda.produtos')));
  };
  const semValor = itens.some((x) => x.atual && x.atual.valor === null);

  return (
    <div className="space-y-4">
      <ol className="closer-itens">
        {itens.map((item, i) => {
          const k = `venda.produtos.${i}`;
          const produto = catalogo.find((p) => p.id === item.produto);
          const valor = item.atual ? item.atual.valor : (produto?.valor ?? null);
          const prefixo = `${k}.`;
          const errosServico = Object.fromEntries(
            Object.entries(erros)
              .filter(([c]) => c.startsWith(prefixo) && c !== `${k}.produto`)
              .map(([c, m]) => [c.slice(prefixo.length), m]),
          );
          return (
            <li key={item.atual?.id ?? i} data-alternativa={item.alternativa || undefined}>
              {i > 0 && (
                <div className="elo" role="group" aria-label="Quando este produto é feito">
                  {[false, true].map((alternativa) => (
                    <button
                      key={String(alternativa)}
                      type="button"
                      aria-pressed={item.alternativa === alternativa}
                      disabled={desabilitado || item.atual?.inviavel}
                      onClick={() => mudarItem(i, { ...item, alternativa })}
                    >
                      {alternativa ? 'Só se o anterior não for possível' : 'Feitos juntos'}
                    </button>
                  ))}
                </div>
              )}
              <div className="produto">
                {item.atual ? (
                  <CampoLeitura rotulo={item.atual.inviavel ? 'Não foi possível' : 'Produto'} valor={item.atual.nome} />
                ) : (
                  <Selecao
                    rotulo="Produto"
                    obrigatorio
                    placeholder="Escolha"
                    disabled={desabilitado}
                    valor={item.produto}
                    aoMudar={(id) => {
                      mudarItem(i, itemDoProduto(catalogo.find((p) => p.id === id), id, item.alternativa));
                      aoLimparErros(Object.keys(erros).filter((c) => c.startsWith(prefixo)));
                    }}
                    opcoes={ativos
                      .filter((p) => p.id === item.produto || !itens.some((x) => x.produto === p.id))
                      .map((p) => ({ valor: p.id, rotulo: p.nome }))}
                    erro={erros[`${k}.produto`]}
                  />
                )}
                <CampoLeitura rotulo="Valor" valor={valor === null ? '—' : formatarMoedaSimples(valor)} />
                {itens.length > 1 && !item.atual?.inviavel && (
                  <div className="acoes">
                    {i > 0 && !itens[i - 1].atual?.inviavel && (
                      <Botao variante="fantasma" tamanho="sm" icone="arrow-up" apenasIcone aria-label="Passar para cima" disabled={desabilitado} onClick={() => reordenar(subirProduto(itens, i))} />
                    )}
                    <Botao variante="fantasma" tamanho="sm" icone="trash" apenasIcone aria-label="Remover produto" disabled={desabilitado} onClick={() => reordenar(itens.filter((_, n) => n !== i))} />
                  </div>
                )}
              </div>
              {!item.atual && pedeServico(produto?.setor) && (
                <CamposServico
                  valor={item.servico}
                  aoMudar={(servico) => mudarItem(i, { ...item, servico })}
                  erros={errosServico}
                  aoLimparErros={(chaves) => aoLimparErros(chaves.map((c) => `${prefixo}${c}`))}
                  desabilitado={desabilitado}
                  setorFixo
                />
              )}
            </li>
          );
        })}
      </ol>
      {erros['venda.produtos'] && (
        <p role="alert" className="text-sm text-perigo">
          {erros['venda.produtos']}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={desabilitado || itens.length >= Math.min(10, ativos.length)} onClick={() => aoMudar([...itens, ITEM_VAZIO])}>
          Produto
        </Botao>
        {itens.length > 1 && !semValor && (
          <p className="text-sm text-texto-suave">
            Contrato <span className="font-semibold tabular-nums text-texto">{formatarMoedaSimples(valorDoContrato(itens, catalogo))}</span>
          </p>
        )}
      </div>
    </div>
  );
}
