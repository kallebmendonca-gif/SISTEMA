import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AreaTexto,
  Botao,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  Tabela,
  useAviso,
  useModoEdicao,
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
  aoSalvarFolha: (
    dados: PayloadSalvarFolhaEquipe,
  ) => Promise<FolhaEquipe | null>;
  aoRegistrarPromocao: (
    dados: PayloadRegistrarPromocaoEquipe,
  ) => Promise<FolhaEquipe | null>;
}

interface RascunhoFolha {
  cargoId: string;
  lotacaoId: string;
  regimeId: string;
  admissao: string;
  salario: string;
  bonificacao: string;
  gratificacao: string;
  desligamento: string;
}

function extrairRascunhoFolha(
  alvo: FolhaEquipe | null | undefined,
): RascunhoFolha {
  return {
    cargoId: alvo?.cargoId ?? '',
    lotacaoId: alvo?.lotacaoId ?? '',
    regimeId: alvo?.regimeId ?? '',
    admissao: (alvo?.admissao ?? '').slice(0, 10),
    salario: alvo ? formatarNumeroParaCampoMoeda(alvo.salario) : '',
    bonificacao: formatarNumeroParaCampoMoeda(alvo?.bonificacao ?? 0),
    gratificacao: formatarNumeroParaCampoMoeda(alvo?.gratificacao ?? 0),
    desligamento: (alvo?.desligamento ?? '').slice(0, 10),
  };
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

  const valorSalvo = useMemo(() => extrairRascunhoFolha(folha), [folha]);
  const edicao = useModoEdicao(valorSalvo);

  const [modalPromocaoAberto, definirModalPromocaoAberto] = useState(false);
  const [promVigencia, definirPromVigencia] = useState(hojeIso);
  const [promCargoId, definirPromCargoId] = useState('');
  const [promSalario, definirPromSalario] = useState('');
  const [promRegimeId, definirPromRegimeId] = useState('');
  const [promObs, definirPromObs] = useState('');
  const [errosProm, definirErrosProm] = useState<Record<string, string>>({});
  const [erroGeralProm, definirErroGeralProm] = useState<string | null>(null);
  const [salvandoProm, definirSalvandoProm] = useState(false);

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

  function limparErroProm(campo: string) {
    if (!errosProm[campo]) return;
    definirErrosProm((atual) => ({ ...atual, [campo]: '' }));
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

  async function submeterFolha() {
    const r = edicao.rascunho;
    const novosErros: Record<string, string> = {};
    if (!r.cargoId) novosErros.cargo_id = 'Selecione o cargo.';
    if (!r.admissao.trim()) novosErros.admissao = 'Informe a data de admissão.';
    const valorSalario = parsearMoedaBrl(r.salario);
    if (!r.salario.trim() || valorSalario <= 0) {
      novosErros.salario = 'Informe o salário.';
    }

    if (Object.keys(novosErros).length > 0) {
      edicao.definirErros(novosErros);
      return;
    }

    const payload: PayloadSalvarFolhaEquipe = {
      cargo_id: r.cargoId,
      lotacao_id: r.lotacaoId || null,
      regime_id: r.regimeId || null,
      admissao: r.admissao.trim(),
      salario: valorSalario,
      bonificacao: parsearMoedaBrl(r.bonificacao),
      gratificacao: parsearMoedaBrl(r.gratificacao),
    };
    if (temFolha) {
      payload.desligamento = r.desligamento.trim() || null;
    }

    await edicao.executarSalvamento(async () => {
      const atualizada = await aoSalvarFolha(payload);
      notificar({
        tom: 'sucesso',
        titulo: temFolha ? 'Folha atualizada' : 'Incluído na folha',
      });
      return atualizada ? extrairRascunhoFolha(atualizada) : r;
    });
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
      <CartaoEditavel
        titulo="Folha"
        acoesCabecalho={
          <>
            {folha &&
              (folha.desligamento ? (
                <Selo tom="perigo">
                  Desligado em {formatarDataBr(folha.desligamento)}
                </Selo>
              ) : (
                <Selo tom="sucesso">Na folha</Selo>
              ))}

            {podeEditar && !edicao.editando && temFolha && !folha?.desligamento && (
              <Botao
                variante="primaria"
                tamanho="sm"
                icone="trending-up"
                disabled={edicao.outroEmEdicao}
                onClick={abrirModalPromocao}
              >
                Registrar promoção
              </Botao>
            )}
          </>
        }
        podeEditar={podeEditar}
        editando={edicao.editando}
        outroEmEdicao={edicao.outroEmEdicao}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        rotuloEditar={temFolha ? 'Editar' : 'Incluir na folha'}
        iconeEditar={temFolha ? 'edit' : 'plus'}
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={submeterFolha}
        leitura={
          !folha ? (
            <p className="text-sm text-texto-suave">Fora da folha</p>
          ) : (
            <ListaCamposLeitura colunas={4}>
              <CampoLeitura
                rotulo="Cargo"
                valor={folha.cargo}
                destaque
                className="sm:col-span-2"
              />
              <CampoLeitura rotulo="Lotação" valor={folha.lotacao || 'Sede'} />
              <CampoLeitura rotulo="Regime" valor={folha.regime} />
              <CampoLeitura
                rotulo="Admissão"
                valor={formatarDataBr(folha.admissao)}
                tabular
              />
              <CampoLeitura
                rotulo="Salário"
                valor={formatarMoedaBrl(folha.salario)}
                tabular
                destaque
              />
              <CampoLeitura
                rotulo="Bonificação"
                valor={formatarMoedaBrl(folha.bonificacao)}
                tabular
              />
              <CampoLeitura
                rotulo="Gratificação"
                valor={formatarMoedaBrl(folha.gratificacao)}
                tabular
              />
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
            </ListaCamposLeitura>
          )
        }
        edicao={
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Selecao
                rotulo="Cargo"
                obrigatorio
                valor={edicao.rascunho.cargoId}
                aoMudar={(v) => {
                  edicao.atualizarCampo('cargoId', v);
                  edicao.limparErro('cargo_id');
                }}
                opcoes={opcoesCargo}
                erro={edicao.erros.cargo_id}
              />
            </div>

            <Selecao
              rotulo="Lotação"
              valor={edicao.rascunho.lotacaoId}
              aoMudar={(v) => {
                edicao.atualizarCampo('lotacaoId', v);
                edicao.limparErro('lotacao_id');
              }}
              opcoes={opcoesLotacao}
              erro={edicao.erros.lotacao_id}
            />

            <Selecao
              rotulo="Regime"
              valor={edicao.rascunho.regimeId}
              aoMudar={(v) => {
                edicao.atualizarCampo('regimeId', v);
                edicao.limparErro('regime_id');
              }}
              opcoes={opcoesRegime}
              erro={edicao.erros.regime_id}
            />

            <Campo
              rotulo="Admissão"
              tipo="data"
              obrigatorio
              max={hojeIso}
              valor={edicao.rascunho.admissao}
              aoMudar={(v) => edicao.atualizarCampo('admissao', v)}
              erro={edicao.erros.admissao}
            />

            <Campo
              rotulo="Salário"
              tipo="moeda"
              obrigatorio
              valor={edicao.rascunho.salario}
              aoMudar={(v) => edicao.atualizarCampo('salario', v)}
              erro={edicao.erros.salario}
            />

            <Campo
              rotulo="Bonificação"
              tipo="moeda"
              valor={edicao.rascunho.bonificacao}
              aoMudar={(v) => edicao.atualizarCampo('bonificacao', v)}
              erro={edicao.erros.bonificacao}
            />

            <Campo
              rotulo="Gratificação"
              tipo="moeda"
              valor={edicao.rascunho.gratificacao}
              aoMudar={(v) => edicao.atualizarCampo('gratificacao', v)}
              erro={edicao.erros.gratificacao}
            />

            {temFolha && (
              <Campo
                rotulo="Desligamento"
                tipo="data"
                min={edicao.rascunho.admissao || undefined}
                valor={edicao.rascunho.desligamento}
                aoMudar={(v) => edicao.atualizarCampo('desligamento', v)}
                erro={edicao.erros.desligamento}
              />
            )}
          </div>
        }
        rodapeExtra={
          folha && !edicao.editando ? (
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
          ) : undefined
        }
      />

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
