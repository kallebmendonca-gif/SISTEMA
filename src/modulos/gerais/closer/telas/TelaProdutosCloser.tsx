import { useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  CampoLeitura,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  ListaCamposLeitura,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import type { SetorProduto } from '../../../../nucleo/tipos';
import {
  formatarNumeroParaCampoMoeda,
  parsearMoedaBrl,
} from '../../rh/servicos/regrasEquipe';
import {
  ROTULO_SETOR_PRODUTO,
  servicoProdutosApi,
  type ProdutoEditavel,
} from '../servicos/servicoProdutosApi';

const LISTA_VAZIA: ProdutoEditavel[] = [];

/** Produtos que o closer vende: nome, valor, setor que atende. */
export default function TelaProdutosCloser() {
  const { voltar } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('closer:produto:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ProdutoEditavel[] | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const edicao = useModoEdicao(original ?? LISTA_VAZIA);

  async function carregar() {
    definirErroCarga(null);
    try {
      const lista = (await servicoProdutosApi.listar()).map((p) => ({
        ...p,
        valor: formatarNumeroParaCampoMoeda(p.valor),
      }));
      definirOriginal(lista);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!original) return <EstadoCarregando />;

  const produtos = edicao.editando ? edicao.rascunho : original;

  const mudar = (i: number, m: Partial<ProdutoEditavel>) => {
    edicao.atualizar((atual) =>
      atual.map((p, k) => (k === i ? { ...p, ...m } : p)),
    );
    edicao.limparErro(...Object.keys(m).map((c) => `produtos.${i}.${c}`));
  };

  async function salvar() {
    const faltas: Record<string, string> = {};
    edicao.rascunho.forEach((p, i) => {
      if (p.nome.trim().length < 2)
        faltas[`produtos.${i}.nome`] = 'De 2 a 60 caracteres.';
      if (!(parsearMoedaBrl(p.valor) > 0))
        faltas[`produtos.${i}.valor`] = 'Informe o valor.';
    });
    if (Object.keys(faltas).length) {
      edicao.definirErros(faltas);
      return;
    }

    await edicao.executarSalvamento(async (rascunho) => {
      await servicoProdutosApi.salvar(
        rascunho.map((p) => ({
          ...p,
          nome: p.nome.trim(),
          valor: parsearMoedaBrl(p.valor),
        })),
      );
      await recarregarSessao();
      const recarregados = (await servicoProdutosApi.listar()).map((p) => ({
        ...p,
        valor: formatarNumeroParaCampoMoeda(p.valor),
      }));
      definirOriginal(recarregados);
      notificar({ tom: 'sucesso', titulo: 'Produtos salvos' });
      return recarregados;
    });
  }

  const novo = () =>
    edicao.atualizar((atual) => [
      ...atual,
      { nome: '', valor: '', setor: 'defeso', ativo: true },
    ]);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Canal Closer · Produtos"
        trilha={['Início', 'Canal Closer', 'Produtos']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
              Voltar
            </Botao>
            <BotaoEditarPagina
              podeEditar={podeEditar}
              editando={edicao.editando}
              outroEmEdicao={edicao.outroEmEdicao}
              aoEditar={edicao.editar}
            />
          </div>
        }
      />

      <Cartao
        className={
          edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined
        }
      >
        <CabecalhoCartao
          titulo="Produtos"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                onClick={novo}
                disabled={edicao.salvando}
              >
                Produto
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {produtos.length === 0 ? (
            <EstadoVazio icone="handshake" titulo="Nenhum produto" />
          ) : edicao.editando ? (
            <div className="divide-y divide-borda">
              {produtos.map((p, i) => (
                <div
                  key={p.id ?? `novo-${i}`}
                  className={`grid grid-cols-1 items-start gap-3 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] ${
                    p.ativo ? '' : 'opacity-60'
                  }`}
                >
                  <Campo
                    rotulo="Nome"
                    obrigatorio
                    caixa="livre"
                    maxCaracteres={60}
                    disabled={edicao.salvando}
                    valor={p.nome}
                    aoMudar={(nome) => mudar(i, { nome })}
                    erro={edicao.erros[`produtos.${i}.nome`]}
                  />
                  <Campo
                    rotulo="Valor"
                    obrigatorio
                    tipo="moeda"
                    disabled={edicao.salvando}
                    valor={p.valor}
                    aoMudar={(valor) => mudar(i, { valor })}
                    erro={edicao.erros[`produtos.${i}.valor`]}
                  />
                  <Selecao
                    rotulo="Setor"
                    obrigatorio
                    disabled={edicao.salvando}
                    valor={p.setor}
                    aoMudar={(setor) =>
                      mudar(i, { setor: setor as SetorProduto })
                    }
                    opcoes={(
                      Object.keys(ROTULO_SETOR_PRODUTO) as SetorProduto[]
                    ).map((s) => ({
                      valor: s,
                      rotulo: ROTULO_SETOR_PRODUTO[s],
                    }))}
                    erro={edicao.erros[`produtos.${i}.setor`]}
                  />
                  <div className="flex h-full items-end pb-2">
                    <Alternador
                      rotulo="Ativo"
                      ligado={p.ativo}
                      desabilitado={edicao.salvando}
                      aoMudar={(ativo) => mudar(i, { ativo })}
                    />
                  </div>
                  <div className="flex h-full items-end pb-1">
                    {!p.id && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label="Remover produto"
                        disabled={edicao.salvando}
                        onClick={() =>
                          edicao.atualizar((atual) =>
                            atual.filter((_, k) => k !== i),
                          )
                        }
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-borda">
              {produtos.map((p, i) => (
                <li
                  key={p.id ?? `leitura-${i}`}
                  className={`py-3 first:pt-0 last:pb-0 ${p.ativo ? '' : 'opacity-60'}`}
                >
                  <ListaCamposLeitura colunas={4}>
                    <CampoLeitura rotulo="Nome" valor={p.nome} destaque />
                    <CampoLeitura
                      rotulo="Valor"
                      valor={formatarMoedaBrl(parsearMoedaBrl(p.valor))}
                      tabular
                    />
                    <CampoLeitura
                      rotulo="Setor"
                      valor={ROTULO_SETOR_PRODUTO[p.setor]}
                    />
                    <CampoLeitura
                      rotulo="Situação"
                      valor={
                        <Selo tom={p.ativo ? 'sucesso' : 'neutro'} semIcone>
                          {p.ativo ? 'Ativo' : 'Inativo'}
                        </Selo>
                      }
                    />
                  </ListaCamposLeitura>
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
      </Cartao>

      <RodapeEdicaoPagina
        editando={edicao.editando}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
      />
    </div>
  );
}
