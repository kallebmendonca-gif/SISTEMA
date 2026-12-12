import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  Modal,
  Selecao,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import {
  formatarDataBr,
  formatarMoedaBrl,
} from '../../../../design-system/utilitarios/mascaras';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  CargoApi,
  EventoFolhaEquipe,
  FolhaEquipe,
  PayloadRegistrarPromocaoEquipe,
  PayloadSalvarFolhaEquipe,
  RegiaoApi,
  RegimeApi,
} from '../../../../nucleo/tipos';
import {
  filtrarCargosParaSelecao,
  filtrarRegimesParaSelecao,
  filtrarRegioesParaSelecao,
  formatarNumeroParaCampoMoeda,
  formatarRotuloMotivoFolha,
  hojeIsoLocal,
  parsearMoedaBrl,
  validarVigenciaPromocao,
} from '../servicos/regrasEquipe';

interface PropriedadesCartaoFolhaPessoa {
  folha: FolhaEquipe | null | undefined;
  cargosDisponiveis: CargoApi[];
  regioesDisponiveis: RegiaoApi[];
  regimesDisponiveis: RegimeApi[];
  podeEditar: boolean;
  aoSalvarFolha: (dados: PayloadSalvarFolhaEquipe) => Promise<FolhaEquipe | null>;
  aoRegistrarPromocao: (
    dados: PayloadRegistrarPromocaoEquipe,
  ) => Promise<FolhaEquipe | null>;
}

export function CartaoFolhaPessoa({
  folha,
  cargosDisponiveis,
  regioesDisponiveis,
  regimesDisponiveis,
  podeEditar,
  aoSalvarFolha,
  aoRegistrarPromocao,
}: PropriedadesCartaoFolhaPessoa) {
  const { notificar } = useAviso();
  const hojeIso = hojeIsoLocal();

  const temFolha = Boolean(folha);

  const [editando, definirEditando] = useState(false);
  const [cargoId, definirCargoId] = useState(folha?.cargoId ?? '');
  const [lotacaoId, definirLotacaoId] = useState(folha?.lotacaoId ?? '');
  const [regimeId, definirRegimeId] = useState(folha?.regimeId ?? '');
  const [admissao, definirAdmissao] = useState(
    (folha?.admissao ?? '').slice(0, 10),
  );
  const [salario, definirSalario] = useState(
    folha ? formatarNumeroParaCampoMoeda(folha.salario) : '',
  );
  const [bonificacao, definirBonificacao] = useState(
    formatarNumeroParaCampoMoeda(folha?.bonificacao ?? 0),
  );
  const [gratificacao, definirGratificacao] = useState(
    formatarNumeroParaCampoMoeda(folha?.gratificacao ?? 0),
  );
  const [desligamento, definirDesligamento] = useState(
    (folha?.desligamento ?? '').slice(0, 10),
  );
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  const [modalPromocaoAberto, definirModalPromocaoAberto] = useState(false);
  const [promVigencia, definirPromVigencia] = useState(hojeIso);
  const [promCargoId, definirPromCargoId] = useState('');
  const [promSalario, definirPromSalario] = useState('');
  const [promRegimeId, definirPromRegimeId] = useState('');
  const [promObs, definirPromObs] = useState('');
  const [errosProm, definirErrosProm] = useState<Record<string, string>>({});
  const [erroGeralProm, definirErroGeralProm] = useState<string | null>(null);
  const [salvandoProm, definirSalvandoProm] = useState(false);

  function sincronizarFormulario(alvo: FolhaEquipe | null | undefined) {
    definirCargoId(alvo?.cargoId ?? '');
    definirLotacaoId(alvo?.lotacaoId ?? '');
    definirRegimeId(alvo?.regimeId ?? '');
    definirAdmissao((alvo?.admissao ?? '').slice(0, 10));
    definirSalario(alvo ? formatarNumeroParaCampoMoeda(alvo.salario) : '');
    definirBonificacao(formatarNumeroParaCampoMoeda(alvo?.bonificacao ?? 0));
    definirGratificacao(formatarNumeroParaCampoMoeda(alvo?.gratificacao ?? 0));
    definirDesligamento((alvo?.desligamento ?? '').slice(0, 10));
    definirErros({});
    definirErroGeral(null);
  }

  useEffect(() => {
    sincronizarFormulario(folha);
  }, [folha]);

  const opcoesCargo = useMemo(() => {
    const filtrados = filtrarCargosParaSelecao(
      cargosDisponiveis,
      folha?.cargoId,
    );
    const lista = filtrados.map((c) => ({
      valor: c.id,
      rotulo: c.ativo === false ? `${c.nome} — Inativo` : c.nome,
    }));
    if (
      folha?.cargoId &&
      folha.cargo &&
      !lista.some((o) => o.valor === folha.cargoId)
    ) {
      lista.push({
        valor: folha.cargoId,
        rotulo: `${folha.cargo} — Inativo`,
      });
    }
    return [{ valor: '', rotulo: 'Selecione' }, ...lista];
  }, [cargosDisponiveis, folha?.cargoId, folha?.cargo]);

  const opcoesLotacao = useMemo(() => {
    const filtradas = filtrarRegioesParaSelecao(
      regioesDisponiveis,
      folha?.lotacaoId ? [folha.lotacaoId] : [],
    );
    const lista = filtradas.map((r) => {
      const base = r.codigo ? `${r.nome} (${r.codigo})` : r.nome;
      return {
        valor: r.id,
        rotulo: r.ativa === false ? `${base} — Inativa` : base,
      };
    });
    if (
      folha?.lotacaoId &&
      folha.lotacao &&
      !lista.some((o) => o.valor === folha.lotacaoId)
    ) {
      lista.push({
        valor: folha.lotacaoId,
        rotulo: `${folha.lotacao} — Inativa`,
      });
    }
    return [{ valor: '', rotulo: 'Sede' }, ...lista];
  }, [regioesDisponiveis, folha?.lotacaoId, folha?.lotacao]);

  const opcoesRegime = useMemo(() => {
    const filtrados = filtrarRegimesParaSelecao(
      regimesDisponiveis,
      folha?.regimeId,
    );
    const lista = filtrados.map((r) => ({
      valor: r.id,
      rotulo: r.ativo === false ? `${r.nome} — Inativo` : r.nome,
    }));
    if (
      folha?.regimeId &&
      folha.regime &&
      !lista.some((o) => o.valor === folha.regimeId)
    ) {
      lista.push({
        valor: folha.regimeId,
        rotulo: `${folha.regime} — Inativo`,
      });
    }
    return [{ valor: '', rotulo: 'Nenhum' }, ...lista];
  }, [regimesDisponiveis, folha?.regimeId, folha?.regime]);

  const colunasHistorico: ColunaTabela<EventoFolhaEquipe>[] = useMemo(
    () => [
      {
        id: 'vigencia',
        cabecalho: 'Vigência',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 whitespace-nowrap tabular-nums text-xs text-texto',
        renderizar: (item) => formatarDataBr(item.vigencia),
      },
      {
        id: 'motivo',
        cabecalho: 'Motivo',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 whitespace-nowrap',
        renderizar: (item) => (
          <Selo
            tom={item.motivo === 'promocao' ? 'sucesso' : 'info'}
            semIcone
          >
            {formatarRotuloMotivoFolha(item.motivo)}
          </Selo>
        ),
      },
      {
        id: 'cargo',
        cabecalho: 'Cargo',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 text-xs text-texto',
        renderizar: (item) => item.cargo || '—',
      },
      {
        id: 'salario',
        cabecalho: 'Salário',
        classeCabecalho: 'px-2.5',
        classeCelula:
          'px-2.5 whitespace-nowrap tabular-nums text-xs font-medium text-texto',
        renderizar: (item) => formatarMoedaBrl(item.salario),
      },
      {
        id: 'regime',
        cabecalho: 'Regime',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 text-xs text-texto-suave',
        renderizar: (item) => item.regime || '—',
      },
      {
        id: 'observacao',
        cabecalho: 'Observação',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 text-xs text-texto-suave max-w-[200px]',
        renderizar: (item) => (
          <span
            className="block truncate"
            title={item.observacao ?? undefined}
          >
            {item.observacao || '—'}
          </span>
        ),
      },
      {
        id: 'autor',
        cabecalho: 'Autor',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 text-xs text-texto-suave whitespace-nowrap',
        renderizar: (item) => item.autor || '—',
      },
    ],
    [],
  );

  function limparErro(campo: string) {
    if (!erros[campo]) return;
    definirErros((atual) => ({ ...atual, [campo]: '' }));
  }

  function limparErroProm(campo: string) {
    if (!errosProm[campo]) return;
    definirErrosProm((atual) => ({ ...atual, [campo]: '' }));
  }

  function abrirEdicao() {
    sincronizarFormulario(folha);
    definirEditando(true);
  }

  function cancelarEdicao() {
    sincronizarFormulario(folha);
    definirEditando(false);
  }

  function abrirModalPromocao() {
    if (!folha) return;
    definirPromVigencia(hojeIso);
    definirPromCargoId(folha.cargoId ?? '');
    definirPromSalario(formatarNumeroParaCampoMoeda(folha.salario));
    definirPromRegimeId(folha.regimeId ?? '');
    definirPromObs('');
    definirErrosProm({});
    definirErroGeralProm(null);
    definirModalPromocaoAberto(true);
  }

  async function submeterFolha(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    const novosErros: Record<string, string> = {};
    if (!cargoId) novosErros.cargo_id = 'Selecione o cargo.';
    if (!admissao.trim()) novosErros.admissao = 'Informe a data de admissão.';
    const valorSalario = parsearMoedaBrl(salario);
    if (!salario.trim() || valorSalario <= 0) {
      novosErros.salario = 'Informe o salário.';
    }

    if (Object.keys(novosErros).length > 0) {
      definirErros(novosErros);
      return;
    }

    const payload: PayloadSalvarFolhaEquipe = {
      cargo_id: cargoId,
      lotacao_id: lotacaoId || null,
      regime_id: regimeId || null,
      admissao: admissao.trim(),
      salario: valorSalario,
      bonificacao: parsearMoedaBrl(bonificacao),
      gratificacao: parsearMoedaBrl(gratificacao),
    };
    if (temFolha) {
      payload.desligamento = desligamento.trim() || null;
    }

    definirSalvando(true);
    definirErros({});
    try {
      await aoSalvarFolha(payload);
      notificar({
        tom: 'sucesso',
        titulo: temFolha ? 'Folha atualizada' : 'Incluído na folha',
      });
      definirEditando(false);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível salvar a folha.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  async function submeterPromocao(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeralProm(null);

    const novosErros: Record<string, string> = {};
    const erroVigencia = validarVigenciaPromocao(
      promVigencia,
      folha?.admissao ?? '',
      hojeIso,
    );
    if (erroVigencia) novosErros.vigencia = erroVigencia;
    if (!promCargoId) novosErros.cargo_id = 'Selecione o cargo.';
    const valorSalario = parsearMoedaBrl(promSalario);
    if (!promSalario.trim() || valorSalario <= 0) {
      novosErros.salario = 'Informe o salário.';
    }

    if (Object.keys(novosErros).length > 0) {
      definirErrosProm(novosErros);
      return;
    }

    const payload: PayloadRegistrarPromocaoEquipe = {
      vigencia: promVigencia.trim(),
      cargo_id: promCargoId,
      salario: valorSalario,
      regime_id: promRegimeId || null,
      observacao: promObs.trim() || null,
    };

    definirSalvandoProm(true);
    definirErrosProm({});
    try {
      await aoRegistrarPromocao(payload);
      notificar({ tom: 'sucesso', titulo: 'Promoção registrada' });
      definirModalPromocaoAberto(false);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErrosProm(e.campos);
        definirErroGeralProm(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error
            ? e.message
            : 'Não foi possível registrar a promoção.';
        definirErroGeralProm(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvandoProm(false);
    }
  }

  return (
    <>
      <Cartao>
        <CabecalhoCartao
          titulo="Folha"
          acoes={
            <div className="flex flex-wrap items-center gap-2">
              {folha &&
                (folha.desligamento ? (
                  <Selo tom="perigo">
                    Desligado em {formatarDataBr(folha.desligamento)}
                  </Selo>
                ) : (
                  <Selo tom="sucesso">Na folha</Selo>
                ))}

              {podeEditar && !editando && temFolha && (
                <>
                  {!folha?.desligamento && (
                    <Botao
                      variante="primaria"
                      tamanho="sm"
                      icone="trending-up"
                      onClick={abrirModalPromocao}
                    >
                      Registrar promoção
                    </Botao>
                  )}
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="edit"
                    onClick={abrirEdicao}
                  >
                    Editar
                  </Botao>
                </>
              )}

              {podeEditar && !editando && !temFolha && (
                <Botao
                  variante="primaria"
                  tamanho="sm"
                  icone="plus"
                  onClick={abrirEdicao}
                >
                  Incluir na folha
                </Botao>
              )}
            </div>
          }
        />

        <CorpoCartao className="space-y-6">
          {editando ? (
            <form
              onSubmit={(e) => void submeterFolha(e)}
              noValidate
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Selecao
                    rotulo="Cargo"
                    obrigatorio
                    valor={cargoId}
                    aoMudar={(v) => {
                      definirCargoId(v);
                      limparErro('cargo_id');
                    }}
                    opcoes={opcoesCargo}
                    erro={erros.cargo_id}
                  />
                </div>

                <Selecao
                  rotulo="Lotação"
                  valor={lotacaoId}
                  aoMudar={(v) => {
                    definirLotacaoId(v);
                    limparErro('lotacao_id');
                  }}
                  opcoes={opcoesLotacao}
                  erro={erros.lotacao_id}
                />

                <Selecao
                  rotulo="Regime"
                  valor={regimeId}
                  aoMudar={(v) => {
                    definirRegimeId(v);
                    limparErro('regime_id');
                  }}
                  opcoes={opcoesRegime}
                  erro={erros.regime_id}
                />

                <Campo
                  rotulo="Admissão"
                  tipo="data"
                  obrigatorio
                  max={hojeIso}
                  valor={admissao}
                  aoMudar={(v) => {
                    definirAdmissao(v);
                    limparErro('admissao');
                  }}
                  erro={erros.admissao}
                />

                <Campo
                  rotulo="Salário"
                  tipo="moeda"
                  obrigatorio
                  valor={salario}
                  aoMudar={(v) => {
                    definirSalario(v);
                    limparErro('salario');
                  }}
                  erro={erros.salario}
                />

                <Campo
                  rotulo="Bonificação"
                  tipo="moeda"
                  valor={bonificacao}
                  aoMudar={(v) => {
                    definirBonificacao(v);
                    limparErro('bonificacao');
                  }}
                  erro={erros.bonificacao}
                />

                <Campo
                  rotulo="Gratificação"
                  tipo="moeda"
                  valor={gratificacao}
                  aoMudar={(v) => {
                    definirGratificacao(v);
                    limparErro('gratificacao');
                  }}
                  erro={erros.gratificacao}
                />

                {temFolha && (
                  <Campo
                    rotulo="Desligamento"
                    tipo="data"
                    min={admissao || undefined}
                    valor={desligamento}
                    aoMudar={(v) => {
                      definirDesligamento(v);
                      limparErro('desligamento');
                    }}
                    erro={erros.desligamento}
                  />
                )}
              </div>

              {erroGeral && (
                <p
                  role="alert"
                  className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
                >
                  {erroGeral}
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <Botao
                  variante="secundaria"
                  disabled={salvando}
                  onClick={cancelarEdicao}
                >
                  Cancelar
                </Botao>
                <Botao
                  type="submit"
                  variante="primaria"
                  carregando={salvando}
                >
                  Salvar
                </Botao>
              </div>
            </form>
          ) : !folha ? (
            <p className="text-sm text-texto-suave">Fora da folha</p>
          ) : (
            <>
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-texto-suave">Cargo</dt>
                  <dd className="mt-1 text-sm font-medium text-texto">
                    {folha.cargo}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-texto-suave">
                    Lotação
                  </dt>
                  <dd className="mt-1 text-sm text-texto">
                    {folha.lotacao || 'Sede'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-texto-suave">
                    Regime
                  </dt>
                  <dd className="mt-1 text-sm text-texto">
                    {folha.regime || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-texto-suave">
                    Admissão
                  </dt>
                  <dd className="mt-1 text-sm tabular-nums text-texto">
                    {formatarDataBr(folha.admissao)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-texto-suave">
                    Salário
                  </dt>
                  <dd className="mt-1 text-sm font-medium tabular-nums text-texto">
                    {formatarMoedaBrl(folha.salario)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-texto-suave">
                    Bonificação
                  </dt>
                  <dd className="mt-1 text-sm tabular-nums text-texto">
                    {formatarMoedaBrl(folha.bonificacao)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-texto-suave">
                    Gratificação
                  </dt>
                  <dd className="mt-1 text-sm tabular-nums text-texto">
                    {formatarMoedaBrl(folha.gratificacao)}
                  </dd>
                </div>
                {folha.desligamento && (
                  <div>
                    <dt className="text-xs font-medium text-texto-suave">
                      Desligamento
                    </dt>
                    <dd className="mt-1 text-sm tabular-nums text-perigo">
                      {formatarDataBr(folha.desligamento)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="space-y-3 border-t border-borda pt-5">
                <h3 className="text-sm font-semibold text-texto">
                  Histórico da folha
                </h3>
                <Tabela
                  dados={folha.historico}
                  colunas={colunasHistorico}
                  obterChave={(item) => item.id}
                  vazioTitulo="Sem movimentações"
                  compacta
                  itensPorPagina={10}
                />
              </div>
            </>
          )}
        </CorpoCartao>
      </Cartao>

      <Modal
        aberto={modalPromocaoAberto}
        aoFechar={() => {
          if (!salvandoProm) definirModalPromocaoAberto(false);
        }}
        titulo="Registrar promoção"
        tamanho="md"
        rodape={
          <>
            <Botao
              variante="secundaria"
              disabled={salvandoProm}
              onClick={() => definirModalPromocaoAberto(false)}
            >
              Cancelar
            </Botao>
            <Botao
              type="submit"
              form="form-promocao-equipe"
              variante="primaria"
              carregando={salvandoProm}
            >
              Registrar
            </Botao>
          </>
        }
      >
        <form
          id="form-promocao-equipe"
          onSubmit={(e) => void submeterPromocao(e)}
          noValidate
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo
              rotulo="Vigência"
              tipo="data"
              obrigatorio
              min={(folha?.admissao ?? '').slice(0, 10) || undefined}
              max={hojeIso}
              valor={promVigencia}
              aoMudar={(v) => {
                definirPromVigencia(v);
                limparErroProm('vigencia');
              }}
              erro={errosProm.vigencia}
            />

            <Campo
              rotulo="Salário"
              tipo="moeda"
              obrigatorio
              valor={promSalario}
              aoMudar={(v) => {
                definirPromSalario(v);
                limparErroProm('salario');
              }}
              erro={errosProm.salario}
            />

            <div className="sm:col-span-2">
              <Selecao
                rotulo="Cargo"
                obrigatorio
                valor={promCargoId}
                aoMudar={(v) => {
                  definirPromCargoId(v);
                  limparErroProm('cargo_id');
                }}
                opcoes={opcoesCargo}
                erro={errosProm.cargo_id}
              />
            </div>

            <div className="sm:col-span-2">
              <Selecao
                rotulo="Regime"
                valor={promRegimeId}
                aoMudar={(v) => {
                  definirPromRegimeId(v);
                  limparErroProm('regime_id');
                }}
                opcoes={opcoesRegime}
                erro={errosProm.regime_id}
              />
            </div>

            <div className="sm:col-span-2">
              <AreaTexto
                rotulo="Observação"
                linhas={2}
                valor={promObs}
                aoMudar={(v) => {
                  definirPromObs(v);
                  limparErroProm('observacao');
                }}
                erro={errosProm.observacao}
              />
            </div>
          </div>

          {erroGeralProm && (
            <p
              role="alert"
              className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
            >
              {erroGeralProm}
            </p>
          )}
        </form>
      </Modal>
    </>
  );
}
