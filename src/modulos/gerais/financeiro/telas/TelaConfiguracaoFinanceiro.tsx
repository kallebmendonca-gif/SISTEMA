import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CartaoListaEditavel,
  converterMoedaBrl,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  formatarMoedaBrl,
  RodapeCartao,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { FORMAS_RECEBIMENTO } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, TipoLancamento } from '../tipos';

const VAZIA: ConfiguracaoFinanceiro = {
  contas: [],
  categorias: [],
  centros: [],
  contaPorForma: {},
  categoriaPorModulo: {},
  categoriaPorParte: {},
  categoriaComissoes: null,
  categoriaFolha: null,
  modulosRecebimento: [],
  partesRecebimento: [],
};

export default function TelaConfiguracaoFinanceiro() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('financeiro:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<ConfiguracaoFinanceiro | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const edicao = useModoEdicao(original ?? VAZIA);
  const seq = useRef(0);

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(await servicoFinanceiroApi.obterConfiguracao());
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!original) return <EstadoCarregando />;

  const cfg = edicao.editando ? edicao.rascunho : original;
  const e = edicao.erros;
  const classeCartao = edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined;
  const chaveNova = (prefixo: string) => {
    seq.current += 1;
    return `${prefixo}-novo-${seq.current}`;
  };

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const salvo = await servicoFinanceiroApi.salvarConfiguracao(rascunho);
      definirOriginal(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvo;
    });
  }

  /** a lista de categorias de um tipo, com as posições na lista inteira (os erros vêm por posição) */
  function cartaoCategorias(tipo: TipoLancamento, titulo: string) {
    const posicoes = cfg.categorias.map((c, i) => ({ c, i })).filter(({ c }) => c.tipo === tipo);
    return (
      <CartaoListaEditavel
        titulo={titulo}
        rotuloItem="Categoria"
        genero="f"
        placeholder="Nome da categoria"
        itens={posicoes.map(({ c }) => c)}
        editando={edicao.editando}
        salvando={edicao.salvando}
        duasColunas
        erroItem={(k) => e[`categorias.${posicoes[k]?.i}.rotulo`]}
        erroLista={e.categorias}
        aoAdicionar={() =>
          edicao.atualizar((a) => ({
            ...a,
            categorias: [...a.categorias, { chave: chaveNova('cat'), rotulo: '', tipo, ativo: true, emUso: false }],
          }))
        }
        aoMudarRotulo={(k, v) => {
          const i = posicoes[k].i;
          edicao.atualizar((a) => ({ ...a, categorias: a.categorias.map((x, idx) => (idx === i ? { ...x, rotulo: v } : x)) }));
          edicao.limparErro(`categorias.${i}.rotulo`);
        }}
        aoMudarAtivo={(k, v) => {
          const i = posicoes[k].i;
          edicao.atualizar((a) => ({ ...a, categorias: a.categorias.map((x, idx) => (idx === i ? { ...x, ativo: v } : x)) }));
        }}
        aoRemover={(k) => {
          const i = posicoes[k].i;
          edicao.atualizar((a) => ({ ...a, categorias: a.categorias.filter((_, idx) => idx !== i) }));
        }}
      />
    );
  }

  const opcoes = (lista: Array<{ id?: string; rotulo: string; ativo: boolean }>) => [
    { valor: '', rotulo: '—' },
    ...lista.filter((x) => x.id && x.ativo).map((x) => ({ valor: x.id!, rotulo: x.rotulo })),
  ];
  const rotuloDe = (lista: Array<{ id?: string; rotulo: string }>, id: string | null | undefined) =>
    (id && lista.find((x) => x.id === id)?.rotulo) || '—';
  const receitas = cfg.categorias.filter((c) => c.tipo === 'receita');
  const despesas = cfg.categorias.filter((c) => c.tipo === 'despesa');

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Financeiro', 'Configuração']}
        aoVoltar={() => irPara('/financeiro')}
        acoes={
          <BotaoEditarPagina
            podeEditar={podeEditar}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            aoEditar={edicao.editar}
          />
        }
      />

      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo="Contas"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={edicao.salvando}
                onClick={() =>
                  edicao.atualizar((a) => ({
                    ...a,
                    contas: [...a.contas, { chave: chaveNova('conta'), rotulo: '', saldoInicial: 0, ativo: true, emUso: false }],
                  }))
                }
              >
                Conta
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao className="space-y-2.5">
          {cfg.contas.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma conta</p>
          ) : edicao.editando ? (
            cfg.contas.map((c, i) => (
              <div key={c.chave} className="flex flex-wrap items-start gap-3 rounded-lg border border-borda px-3 py-2.5">
                <Campo
                  aria-label={`Nome da conta ${i + 1}`}
                  maxCaracteres={80}
                  placeholder="Nome da conta"
                  className="min-w-48 flex-1"
                  disabled={edicao.salvando}
                  valor={c.rotulo}
                  aoMudar={(v) => {
                    edicao.atualizar((a) => ({ ...a, contas: a.contas.map((x, idx) => (idx === i ? { ...x, rotulo: v } : x)) }));
                    edicao.limparErro(`contas.${i}.rotulo`);
                  }}
                  erro={e[`contas.${i}.rotulo`]}
                />
                <Campo
                  aria-label={`Saldo inicial da conta ${i + 1}`}
                  tipo="moeda"
                  className="w-44"
                  disabled={edicao.salvando}
                  valor={formatarMoedaBrl(c.saldoInicial)}
                  aoMudar={(v) =>
                    edicao.atualizar((a) => ({
                      ...a,
                      contas: a.contas.map((x, idx) => (idx === i ? { ...x, saldoInicial: converterMoedaBrl(v) ?? 0 } : x)),
                    }))
                  }
                  erro={e[`contas.${i}.saldoInicial`]}
                />
                <div className="flex h-10 items-center gap-3">
                  <Alternador
                    ariaLabel={`Conta ativa ${c.rotulo || i + 1}`}
                    ligado={c.ativo}
                    desabilitado={edicao.salvando}
                    aoMudar={(v) =>
                      edicao.atualizar((a) => ({ ...a, contas: a.contas.map((x, idx) => (idx === i ? { ...x, ativo: v } : x)) }))
                    }
                  />
                  {c.emUso ? (
                    <Dica rotulo="Em uso">Em uso</Dica>
                  ) : (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="trash"
                      apenasIcone
                      aria-label={`Remover conta ${c.rotulo || i + 1}`}
                      disabled={edicao.salvando}
                      onClick={() => edicao.atualizar((a) => ({ ...a, contas: a.contas.filter((_, idx) => idx !== i) }))}
                    />
                  )}
                </div>
              </div>
            ))
          ) : (
            <ul className="space-y-2">
              {cfg.contas.map((c) => (
                <li
                  key={c.chave}
                  className={`flex items-center justify-between gap-3 rounded-lg border border-borda px-3 py-2 text-sm ${c.ativo ? '' : 'opacity-70'}`}
                >
                  <span className="font-medium">{c.rotulo}</span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-texto-suave">{formatarMoedaBrl(c.saldoInicial)}</span>
                    <Selo tom={c.ativo ? 'sucesso' : 'neutro'} semIcone>
                      {c.ativo ? 'Ativa' : 'Inativa'}
                    </Selo>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
        {e.contas && (
          <RodapeCartao>
            <p role="alert" className="text-sm text-perigo">
              {e.contas}
            </p>
          </RodapeCartao>
        )}
      </Cartao>

      {cartaoCategorias('receita', 'Categorias de receita')}
      {cartaoCategorias('despesa', 'Categorias de despesa')}

      <CartaoListaEditavel
        titulo="Centros de custo"
        rotuloItem="Centro"
        placeholder="Nome do centro de custo"
        itens={cfg.centros}
        editando={edicao.editando}
        salvando={edicao.salvando}
        duasColunas
        erroItem={(i) => e[`centros.${i}.rotulo`]}
        erroLista={e.centros}
        aoAdicionar={() =>
          edicao.atualizar((a) => ({ ...a, centros: [...a.centros, { chave: chaveNova('centro'), rotulo: '', ativo: true, emUso: false }] }))
        }
        aoMudarRotulo={(i, v) => {
          edicao.atualizar((a) => ({ ...a, centros: a.centros.map((x, idx) => (idx === i ? { ...x, rotulo: v } : x)) }));
          edicao.limparErro(`centros.${i}.rotulo`);
        }}
        aoMudarAtivo={(i, v) =>
          edicao.atualizar((a) => ({ ...a, centros: a.centros.map((x, idx) => (idx === i ? { ...x, ativo: v } : x)) }))
        }
        aoRemover={(i) => edicao.atualizar((a) => ({ ...a, centros: a.centros.filter((_, idx) => idx !== i) }))}
      />

      <Cartao className={classeCartao}>
        <CabecalhoCartao titulo="Lançamentos automáticos" />
        <CorpoCartao className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Recebimentos: conta pela forma</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {Object.entries(FORMAS_RECEBIMENTO).map(([forma, rotulo]) =>
                edicao.editando ? (
                  <Selecao
                    key={forma}
                    rotulo={rotulo}
                    valor={cfg.contaPorForma[forma] ?? ''}
                    aoMudar={(v) => {
                      edicao.atualizar((a) => ({ ...a, contaPorForma: { ...a.contaPorForma, [forma]: v } }));
                      edicao.limparErro(`contaPorForma.${forma}`);
                    }}
                    opcoes={opcoes(cfg.contas)}
                    erro={e[`contaPorForma.${forma}`]}
                  />
                ) : (
                  <p key={forma} className="text-sm">
                    <span className="text-texto-suave">{rotulo}: </span>
                    <span className="font-medium">{rotuloDe(cfg.contas, cfg.contaPorForma[forma])}</span>
                  </p>
                ),
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Recebimentos: categoria pelo módulo</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {cfg.modulosRecebimento.map((m) =>
                edicao.editando ? (
                  <Selecao
                    key={m.id}
                    rotulo={m.nome}
                    valor={cfg.categoriaPorModulo[m.id] ?? ''}
                    aoMudar={(v) => {
                      edicao.atualizar((a) => ({ ...a, categoriaPorModulo: { ...a.categoriaPorModulo, [m.id]: v } }));
                      edicao.limparErro(`categoriaPorModulo.${m.id}`);
                    }}
                    opcoes={opcoes(receitas)}
                    erro={e[`categoriaPorModulo.${m.id}`]}
                  />
                ) : (
                  <p key={m.id} className="text-sm">
                    <span className="text-texto-suave">{m.nome}: </span>
                    <span className="font-medium">{rotuloDe(receitas, cfg.categoriaPorModulo[m.id])}</span>
                  </p>
                ),
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Recebimentos: categoria pela parte</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {cfg.partesRecebimento.map((m) =>
                edicao.editando ? (
                  <Selecao
                    key={m.id}
                    rotulo={m.nome}
                    valor={cfg.categoriaPorParte[m.id] ?? ''}
                    aoMudar={(v) => {
                      edicao.atualizar((a) => ({ ...a, categoriaPorParte: { ...a.categoriaPorParte, [m.id]: v } }));
                      edicao.limparErro(`categoriaPorParte.${m.id}`);
                    }}
                    opcoes={opcoes(receitas)}
                    erro={e[`categoriaPorParte.${m.id}`]}
                  />
                ) : (
                  <p key={m.id} className="text-sm">
                    <span className="text-texto-suave">{m.nome}: </span>
                    <span className="font-medium">{rotuloDe(receitas, cfg.categoriaPorParte[m.id])}</span>
                  </p>
                ),
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Comissões fechadas</p>
            {edicao.editando ? (
              <Selecao
                aria-label="Categoria das comissões"
                className="max-w-xs"
                valor={cfg.categoriaComissoes ?? ''}
                aoMudar={(v) => {
                  edicao.atualizar((a) => ({ ...a, categoriaComissoes: v || null }));
                  edicao.limparErro('categoriaComissoes');
                }}
                opcoes={opcoes(despesas)}
                erro={e.categoriaComissoes}
              />
            ) : (
              <p className="text-sm font-medium">{rotuloDe(despesas, cfg.categoriaComissoes)}</p>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Folha de pagamento</p>
            {edicao.editando ? (
              <Selecao
                aria-label="Categoria da folha de pagamento"
                className="max-w-xs"
                valor={cfg.categoriaFolha ?? ''}
                aoMudar={(v) => {
                  edicao.atualizar((a) => ({ ...a, categoriaFolha: v || null }));
                  edicao.limparErro('categoriaFolha');
                }}
                opcoes={opcoes(despesas)}
                erro={e.categoriaFolha}
              />
            ) : (
              <p className="text-sm font-medium">{rotuloDe(despesas, cfg.categoriaFolha)}</p>
            )}
          </div>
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
