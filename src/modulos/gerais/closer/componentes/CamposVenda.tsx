import { AreaTexto, Botao, Caixa, Campo, Selecao } from '../../../../design-system';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { CamposServico } from '../../clientes/componentes/CamposServico';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { parsearMoedaBrl } from '../../rh/servicos/regrasEquipe';
import {
  ITEM_VAZIO,
  ORIGENS_LEAD,
  itemDoProduto,
  pedeServico,
  type DadosVenda,
  type ItemVenda,
} from '../servicos/codigosCloser';

export interface PropriedadesCamposVenda {
  valor: DadosVenda;
  aoMudar: (v: DadosVenda) => void;
  erros: Record<string, string>;
  aoLimparErros: (chaves: string[]) => void;
  desabilitado?: boolean;
}

const hojeIso = () => new Date().toISOString().slice(0, 10);

/** O que o closer informa da venda, no cadastro do cliente: os produtos (cada um com valor e serviço) e o contrato. */
export function CamposVenda({ valor: v, aoMudar, erros, aoLimparErros, desabilitado }: PropriedadesCamposVenda) {
  const { config } = useConfiguracao();
  const catalogo = config.closer.produtos;
  const ativos = catalogo.filter((p) => p.ativo);
  const mudar = (parcial: Partial<DadosVenda>, chave: string) => {
    aoMudar({ ...v, ...parcial });
    aoLimparErros([chave]);
  };
  const mudarItem = (i: number, item: ItemVenda) =>
    aoMudar({ ...v, produtos: v.produtos.map((x, k) => (k === i ? item : x)) });
  const errosDoItem = (i: number) => Object.keys(erros).filter((k) => k.startsWith(`venda.produtos.${i}.`));
  const remover = (i: number) => {
    aoMudar({ ...v, produtos: v.produtos.filter((_, k) => k !== i) });
    // os erros dos itens seguintes mudam de posição: limpa os de todos
    aoLimparErros(Object.keys(erros).filter((k) => k.startsWith('venda.produtos')));
  };
  const horaDigitada = (t: string) => {
    const n = t.replace(/\D/g, '').slice(0, 4);
    return n.length > 2 ? `${n.slice(0, 2)}:${n.slice(2)}` : n;
  };
  const total = v.produtos.reduce((s, item) => s + (parsearMoedaBrl(item.valor) || 0), 0);

  return (
    <div className="space-y-5">
      <div className="divide-y divide-borda">
        {v.produtos.map((item, i) => {
          const k = `venda.produtos.${i}`;
          const produto = catalogo.find((p) => p.id === item.produto);
          const prefixo = `${k}.`;
          const errosServico = Object.fromEntries(
            Object.entries(erros)
              .filter(([c]) => c.startsWith(prefixo) && c !== `${k}.produto` && c !== `${k}.valor`)
              .map(([c, m]) => [c.slice(prefixo.length), m]),
          );
          return (
            <div key={i} className="space-y-4 py-4 first:pt-0 last:pb-0">
              <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
                <Selecao
                  rotulo="Produto"
                  obrigatorio
                  placeholder="Escolha"
                  disabled={desabilitado}
                  valor={item.produto}
                  aoMudar={(id) => {
                    mudarItem(i, itemDoProduto(catalogo.find((p) => p.id === id), id));
                    aoLimparErros(errosDoItem(i));
                  }}
                  opcoes={ativos
                    .filter((p) => p.id === item.produto || !v.produtos.some((x) => x.produto === p.id))
                    .map((p) => ({ valor: p.id, rotulo: p.nome }))}
                  erro={erros[`${k}.produto`]}
                />
                <Campo
                  rotulo="Valor"
                  obrigatorio
                  tipo="moeda"
                  disabled={desabilitado || !produto}
                  valor={item.valor}
                  aoMudar={(valor) => {
                    mudarItem(i, { ...item, valor });
                    aoLimparErros([`${k}.valor`]);
                  }}
                  erro={erros[`${k}.valor`]}
                />
                <div className="flex h-full items-end pb-1">
                  {v.produtos.length > 1 && (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="trash"
                      apenasIcone
                      aria-label="Remover produto"
                      disabled={desabilitado}
                      onClick={() => remover(i)}
                    />
                  )}
                </div>
              </div>
              {pedeServico(produto?.setor) && (
                <CamposServico
                  valor={item.servico}
                  aoMudar={(servico) => mudarItem(i, { ...item, servico })}
                  erros={errosServico}
                  aoLimparErros={(chaves) => aoLimparErros(chaves.map((c) => `${prefixo}${c}`))}
                  desabilitado={desabilitado}
                  setorFixo
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Botao
          variante="secundaria"
          tamanho="sm"
          icone="plus"
          disabled={desabilitado || v.produtos.length >= Math.min(10, ativos.length)}
          onClick={() => aoMudar({ ...v, produtos: [...v.produtos, ITEM_VAZIO] })}
        >
          Produto
        </Botao>
        {v.produtos.length > 1 && (
          <p className="text-sm text-texto-suave">
            Total{' '}
            <span className="font-semibold tabular-nums text-texto">{formatarMoedaSimples(total)}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-borda pt-5 md:grid-cols-2">
        <Selecao
          rotulo="Origem do lead"
          obrigatorio
          placeholder="Escolha"
          disabled={desabilitado}
          valor={v.origemLead}
          aoMudar={(o) => mudar({ origemLead: o }, 'venda.origem_lead')}
          opcoes={ORIGENS_LEAD}
          erro={erros['venda.origem_lead']}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
          <Campo
            rotulo="Assinatura do contrato"
            obrigatorio
            tipo="data"
            max={hojeIso()}
            disabled={desabilitado}
            valor={v.assinadoData}
            aoMudar={(d) => mudar({ assinadoData: d }, 'venda.assinado_data')}
            erro={erros['venda.assinado_data']}
          />
          <Campo
            rotulo="Hora"
            obrigatorio
            caixa="livre"
            inputMode="numeric"
            placeholder="00:00"
            maxCaracteres={5}
            disabled={desabilitado}
            valor={v.assinadoHora}
            aoMudar={(h) => mudar({ assinadoHora: horaDigitada(h) }, 'venda.assinado_hora')}
            erro={erros['venda.assinado_hora']}
          />
        </div>
        <Caixa
          rotulo="Fechado via IA"
          marcado={v.viaIa}
          desabilitado={desabilitado}
          aoMudar={(m) => aoMudar({ ...v, viaIa: m })}
          className="md:col-span-2"
        />
        <AreaTexto
          rotulo="Observações"
          caixa="livre"
          linhas={3}
          maxCaracteres={2000}
          disabled={desabilitado}
          valor={v.observacoes}
          aoMudar={(o) => aoMudar({ ...v, observacoes: o })}
          className="md:col-span-2"
        />
      </div>
    </div>
  );
}
