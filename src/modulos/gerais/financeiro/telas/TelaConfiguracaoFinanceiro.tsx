import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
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
import { CentrosDeCusto } from '../componentes/CentrosDeCusto';
import { PlanoDeContas } from '../componentes/PlanoDeContas';
import { FORMAS_RECEBIMENTO, nomeConta, opcoesCategorias } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro } from '../tipos';

const VAZIA: ConfiguracaoFinanceiro = {
  contas: [],
  classes: [],
  categorias: [],
  centros: [],
  centroSede: null,
  regioes: [],
  modulos: [],
  produtos: [],
  ciclos: [],
  contaPorForma: {},
  categoriaPorModulo: {},
  categoriaPorParte: {},
  categoriaComissoes: null,
  categoriaPorFolha: {},
  modulosRecebimento: [],
  partesRecebimento: [],
  partesFolha: [],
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

  const opcoes = (lista: Array<{ id?: string; rotulo: string; ativo: boolean }>) => [
    { valor: '', rotulo: '—' },
    ...lista.filter((x) => x.id && x.ativo).map((x) => ({ valor: x.id!, rotulo: x.rotulo })),
  ];
  const rotuloDe = (lista: Array<{ id?: string; rotulo: string }>, id: string | null | undefined) =>
    (id && lista.find((x) => x.id === id)?.rotulo) || '—';
  const rotuloCategoria = (id: string | null | undefined) => {
    const c = id ? cfg.categorias.find((x) => x.id === id) : undefined;
    return c ? nomeConta(c) : '—';
  };
  const opcoesTipo = (tipo: 'receita' | 'despesa') => [{ valor: '', rotulo: '—' }, ...opcoesCategorias(cfg, tipo)];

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

      <PlanoDeContas
        cfg={cfg}
        editando={edicao.editando}
        salvando={edicao.salvando}
        erros={e}
        classeCartao={classeCartao}
        atualizar={edicao.atualizar}
        limparErro={edicao.limparErro}
        chaveNova={chaveNova}
      />

      <CentrosDeCusto
        cfg={cfg}
        editando={edicao.editando}
        salvando={edicao.salvando}
        erros={e}
        classeCartao={classeCartao}
        atualizar={edicao.atualizar}
        limparErro={edicao.limparErro}
        chaveNova={chaveNova}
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
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Recebimentos: tipo de receita pela origem</p>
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
                    opcoes={opcoesTipo('receita')}
                    erro={e[`categoriaPorModulo.${m.id}`]}
                  />
                ) : (
                  <p key={m.id} className="text-sm">
                    <span className="text-texto-suave">{m.nome}: </span>
                    <span className="font-medium">{rotuloCategoria(cfg.categoriaPorModulo[m.id])}</span>
                  </p>
                ),
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Recebimentos: tipo de receita pela parte</p>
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
                    opcoes={opcoesTipo('receita')}
                    erro={e[`categoriaPorParte.${m.id}`]}
                  />
                ) : (
                  <p key={m.id} className="text-sm">
                    <span className="text-texto-suave">{m.nome}: </span>
                    <span className="font-medium">{rotuloCategoria(cfg.categoriaPorParte[m.id])}</span>
                  </p>
                ),
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Comissões fechadas</p>
            {edicao.editando ? (
              <Selecao
                aria-label="Tipo de gasto das comissões"
                className="max-w-xs"
                valor={cfg.categoriaComissoes ?? ''}
                aoMudar={(v) => {
                  edicao.atualizar((a) => ({ ...a, categoriaComissoes: v || null }));
                  edicao.limparErro('categoriaComissoes');
                }}
                opcoes={opcoesTipo('despesa')}
                erro={e.categoriaComissoes}
              />
            ) : (
              <p className="text-sm font-medium">{rotuloCategoria(cfg.categoriaComissoes)}</p>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Folha de pagamento</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {cfg.partesFolha.map((m) =>
                edicao.editando ? (
                  <Selecao
                    key={m.id}
                    rotulo={m.nome}
                    valor={cfg.categoriaPorFolha[m.id] ?? ''}
                    aoMudar={(v) => {
                      edicao.atualizar((a) => ({ ...a, categoriaPorFolha: { ...a.categoriaPorFolha, [m.id]: v } }));
                      edicao.limparErro(`categoriaPorFolha.${m.id}`);
                    }}
                    opcoes={opcoesTipo('despesa')}
                    erro={e[`categoriaPorFolha.${m.id}`]}
                  />
                ) : (
                  <p key={m.id} className="text-sm">
                    <span className="text-texto-suave">{m.nome}: </span>
                    <span className="font-medium">{rotuloCategoria(cfg.categoriaPorFolha[m.id])}</span>
                  </p>
                ),
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">Gastos sem região: centro de custo</p>
            {edicao.editando ? (
              <Selecao
                aria-label="Centro de custo dos gastos sem região"
                className="max-w-xs"
                valor={cfg.centroSede ?? ''}
                aoMudar={(v) => {
                  edicao.atualizar((a) => ({ ...a, centroSede: v || null }));
                  edicao.limparErro('centroSede');
                }}
                opcoes={opcoes(cfg.centros)}
                erro={e.centroSede}
              />
            ) : (
              <p className="text-sm font-medium">{rotuloDe(cfg.centros, cfg.centroSede)}</p>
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
