import { useMemo, useState } from 'react';
import {
  Botao,
  Caixa,
  CampoLeitura,
  CartaoEditavel,
  EstadoCarregando,
  EstadoErro,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  CargoApi,
  PayloadSalvarAcessoEquipe,
  PayloadSalvarCargoEquipe,
  PessoaEquipe,
  RegiaoApi,
  RespostaSalvarAcessoEquipe,
  RespostaSenhaProvisoriaEquipe,
} from '../../../../nucleo/tipos';
import {
  ESTILO_SITUACAO_ACESSO,
  filtrarRegioesParaSelecao,
  formatarDataHoraCompletaBr,
} from '../servicos/regrasEquipe';
import type { DadosSenhaProvisoriaModal } from './ModalSenhaProvisoria';

interface PropriedadesCartaoAcessoSistema {
  pessoa: PessoaEquipe;
  cargosDisponiveis: CargoApi[];
  carregandoCargos: boolean;
  erroCargos: string | null;
  aoRecarregarCargos: () => void;
  regioesDisponiveis: RegiaoApi[];
  /** quem pode ser o responsável (base + responsável) */
  pessoasDisponiveis: Array<Pick<PessoaEquipe, 'id' | 'nome' | 'ativo'>>;
  podeEditarAcesso: boolean;
  ehProprioUsuario: boolean;
  temPerfilSuperior?: boolean;
  aoSalvarCargo: (
    dados: PayloadSalvarCargoEquipe,
  ) => Promise<PessoaEquipe | null>;
  aoSalvarAcesso: (
    dados: PayloadSalvarAcessoEquipe,
  ) => Promise<RespostaSalvarAcessoEquipe | null>;
  aoGerarSenhaProvisoria: () => Promise<RespostaSenhaProvisoriaEquipe | null>;
  aoDesativarAcesso: () => Promise<PessoaEquipe | null>;
  aoReativarAcesso: () => Promise<PessoaEquipe | null>;
  aoAbrirSenhaProvisoria: (dados: DadosSenhaProvisoriaModal) => void;
}

interface RascunhoAcesso {
  cargoId: string;
  regioes: string[];
  responsavelId: string;
}

export function CartaoAcessoSistema({
  pessoa,
  cargosDisponiveis,
  carregandoCargos,
  erroCargos,
  aoRecarregarCargos,
  regioesDisponiveis,
  pessoasDisponiveis,
  podeEditarAcesso,
  ehProprioUsuario,
  temPerfilSuperior = false,
  aoSalvarCargo,
  aoSalvarAcesso,
  aoGerarSenhaProvisoria,
  aoDesativarAcesso,
  aoReativarAcesso,
  aoAbrirSenhaProvisoria,
}: PropriedadesCartaoAcessoSistema) {
  const { notificar } = useAviso();

  const valorSalvo = useMemo<RascunhoAcesso>(
    () => ({
      cargoId: pessoa.cargoId ?? '',
      regioes: pessoa.regioes.map((r) => r.id),
      responsavelId: pessoa.responsavelId ?? '',
    }),
    [pessoa.cargoId, pessoa.regioes, pessoa.responsavelId],
  );
  const edicao = useModoEdicao(valorSalvo);

  const [gerandoSenha, definirGerandoSenha] = useState(false);
  const [alterandoStatus, definirAlterandoStatus] = useState(false);
  const [confirmarDesativar, definirConfirmarDesativar] = useState(false);

  const podeOperar = podeEditarAcesso && !ehProprioUsuario && !temPerfilSuperior;
  const semAcesso = !pessoa.temConta && pessoa.situacaoAcesso === 'sem_acesso';
  const cargoPelaFolha = Boolean(pessoa.naFolha);

  const opcoesCargo = useMemo(
    () =>
      cargosDisponiveis
        .filter(
          (c) =>
            !c.folha &&
            ((c.ativo && c.pode_dar !== false) || c.id === pessoa.cargoId),
        )
        .map((c) => ({ valor: c.id, rotulo: c.nome })),
    [cargosDisponiveis, pessoa.cargoId],
  );

  const opcoesResponsavel = useMemo(
    () =>
      pessoasDisponiveis
        .filter(
          (p) =>
            p.id !== pessoa.id &&
            (p.ativo || p.id === pessoa.responsavelId),
        )
        .map((p) => ({ valor: p.id, rotulo: p.nome })),
    [pessoasDisponiveis, pessoa.id, pessoa.responsavelId],
  );

  const regioesExibidas = filtrarRegioesParaSelecao(
    regioesDisponiveis,
    pessoa.regioes.map((r) => r.id),
  );

  function alternarRegiao(id: string) {
    edicao.atualizar((atual) => ({
      ...atual,
      regioes: atual.regioes.includes(id)
        ? atual.regioes.filter((item) => item !== id)
        : [...atual.regioes, id],
    }));
    edicao.limparErro('regioes');
  }

  function notificarErroAcao(erro: unknown, padrao: string) {
    const msg =
      erro instanceof ErroApi
        ? erro.mensagem
        : erro instanceof Error
          ? erro.message
          : padrao;
    notificar({ tom: 'perigo', titulo: msg });
  }

  async function handleSalvar() {
    await edicao.executarSalvamento(async (r) => {
      const cargoMudou = !cargoPelaFolha && r.cargoId !== (pessoa.cargoId ?? '');
      if (cargoMudou) {
        await aoSalvarCargo({ cargo_id: r.cargoId || null });
      }
      const resposta = await aoSalvarAcesso({
        regioes: r.regioes,
        responsavel_id: r.responsavelId || null,
      });
      if (resposta?.senhaProvisoria && resposta.validaAte) {
        notificar({ tom: 'sucesso', titulo: 'Acesso criado' });
        aoAbrirSenhaProvisoria({
          senhaProvisoria: resposta.senhaProvisoria,
          validaAte: resposta.validaAte,
          telefone: resposta.pessoa.telefone,
          cpf: resposta.pessoa.cpf,
          email: resposta.pessoa.email,
        });
      } else {
        notificar({ tom: 'sucesso', titulo: 'Acesso salvo' });
      }
      return r;
    });
  }

  async function handleGerarSenha() {
    definirGerandoSenha(true);
    try {
      const resposta = await aoGerarSenhaProvisoria();
      if (resposta) {
        notificar({ tom: 'sucesso', titulo: 'Nova senha provisória gerada' });
        aoAbrirSenhaProvisoria({
          senhaProvisoria: resposta.senhaProvisoria,
          validaAte: resposta.validaAte,
          telefone: resposta.pessoa?.telefone ?? pessoa.telefone,
          cpf: resposta.pessoa?.cpf ?? pessoa.cpf,
          email: resposta.pessoa?.email ?? pessoa.email,
        });
      }
    } catch (e) {
      notificarErroAcao(e, 'Não foi possível gerar nova senha provisória.');
    } finally {
      definirGerandoSenha(false);
    }
  }

  async function handleDesativar() {
    definirAlterandoStatus(true);
    try {
      await aoDesativarAcesso();
      definirConfirmarDesativar(false);
      notificar({ tom: 'sucesso', titulo: 'Acesso desativado' });
    } catch (e) {
      notificarErroAcao(e, 'Não foi possível desativar o acesso.');
    } finally {
      definirAlterandoStatus(false);
    }
  }

  async function handleReativar() {
    definirAlterandoStatus(true);
    try {
      await aoReativarAcesso();
      notificar({ tom: 'sucesso', titulo: 'Acesso reativado' });
    } catch (e) {
      notificarErroAcao(e, 'Não foi possível reativar o acesso.');
    } finally {
      definirAlterandoStatus(false);
    }
  }

  const estiloSituacao =
    ESTILO_SITUACAO_ACESSO[pessoa.situacaoAcesso] ??
    ESTILO_SITUACAO_ACESSO.sem_acesso;

  const mostrarValidadeProvisoria =
    Boolean(pessoa.senhaProvisoriaAte) &&
    (pessoa.situacaoAcesso === 'aguardando_primeiro_acesso' ||
      pessoa.situacaoAcesso === 'provisoria_vencida');

  const podeDesativar =
    pessoa.temConta && pessoa.situacaoAcesso !== 'desativado';
  const podeReativar =
    pessoa.temConta && pessoa.situacaoAcesso === 'desativado';

  const temAcoesConta =
    podeOperar && (pessoa.temConta || podeDesativar || podeReativar);

  const nomeCargoAtual =
    pessoa.cargo ??
    cargosDisponiveis.find((c) => c.id === pessoa.cargoId)?.nome ??
    null;

  return (
    <>
      <CartaoEditavel
        titulo="Acesso ao sistema"
        acoesCabecalho={
          <>
            <Selo tom={estiloSituacao.tom}>{estiloSituacao.rotulo}</Selo>
            {mostrarValidadeProvisoria && pessoa.senhaProvisoriaAte && (
              <span className="text-xs text-texto-suave tabular-nums">
                Válida até{' '}
                {formatarDataHoraCompletaBr(pessoa.senhaProvisoriaAte)}
              </span>
            )}
          </>
        }
        podeEditar={podeOperar && !carregandoCargos && !erroCargos}
        editando={edicao.editando}
        outroEmEdicao={edicao.outroEmEdicao}
        mudou={edicao.mudou || semAcesso}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={handleSalvar}
        leitura={
          carregandoCargos ? (
            <EstadoCarregando variante="linhas" quantidade={3} />
          ) : erroCargos ? (
            <EstadoErro
              mensagem={erroCargos}
              aoTentarNovamente={aoRecarregarCargos}
            />
          ) : (
            <ListaCamposLeitura colunas={2}>
              <CampoLeitura
                rotulo="Cargo"
                valor={
                  cargoPelaFolha ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{nomeCargoAtual ?? '—'}</span>
                      <Selo tom="sucesso" semIcone>
                        Folha
                      </Selo>
                    </div>
                  ) : (
                    nomeCargoAtual ?? 'Sem cargo'
                  )
                }
              />
              <CampoLeitura
                rotulo="Responsável"
                valor={pessoa.responsavelNome ?? 'Sem responsável'}
              />
              <CampoLeitura
                rotulo="Regiões"
                valor={
                  pessoa.regioes.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {pessoa.regioes.map((r) => (
                        <Selo key={r.id} tom="neutro" semIcone>
                          {r.codigo ? `${r.nome} (${r.codigo})` : r.nome}
                        </Selo>
                      ))}
                    </div>
                  ) : null
                }
              />
            </ListaCamposLeitura>
          )
        }
        edicao={
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2.5">
              {cargoPelaFolha ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-texto">Cargo</p>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-texto">
                    <span>{pessoa.cargo ?? '—'}</span>
                    <Selo tom="sucesso" semIcone>
                      Folha
                    </Selo>
                  </div>
                </div>
              ) : (
                <Selecao
                  rotulo="Cargo"
                  placeholder="Sem cargo"
                  disabled={edicao.salvando}
                  valor={edicao.rascunho.cargoId}
                  aoMudar={(v) => {
                    edicao.atualizarCampo('cargoId', v);
                    edicao.limparErro('cargo_id');
                  }}
                  opcoes={opcoesCargo}
                  erro={edicao.erros.cargo_id || undefined}
                />
              )}
              <Selecao
                rotulo="Responsável"
                placeholder="Sem responsável"
                disabled={edicao.salvando}
                valor={edicao.rascunho.responsavelId}
                aoMudar={(v) => {
                  edicao.atualizarCampo('responsavelId', v);
                  edicao.limparErro('responsavel_id');
                }}
                opcoes={opcoesResponsavel}
                erro={edicao.erros.responsavel_id || undefined}
              />
            </div>

            <div className="space-y-2.5">
              <p className="text-sm font-medium text-texto">Regiões</p>
              {regioesExibidas.length === 0 ? (
                <p className="text-sm text-texto-suave">—</p>
              ) : (
                <div className="flex flex-col items-start gap-2.5">
                  {regioesExibidas.map((regiao) => {
                    const baseRotulo = regiao.codigo
                      ? `${regiao.nome} (${regiao.codigo})`
                      : regiao.nome;
                    const rotulo =
                      regiao.ativa === false
                        ? `${baseRotulo} — Inativa`
                        : baseRotulo;
                    return (
                      <Caixa
                        key={regiao.id}
                        rotulo={rotulo}
                        marcado={edicao.rascunho.regioes.includes(regiao.id)}
                        desabilitado={edicao.salvando}
                        aoMudar={() => alternarRegiao(regiao.id)}
                      />
                    );
                  })}
                </div>
              )}
              {edicao.erros.regioes && (
                <p role="alert" className="text-xs text-perigo">
                  {edicao.erros.regioes}
                </p>
              )}
            </div>
          </div>
        }
        rodapeExtra={
          temAcoesConta ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-borda pt-4">
              {pessoa.temConta && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="key"
                  carregando={gerandoSenha}
                  disabled={edicao.salvando || alterandoStatus}
                  onClick={() => void handleGerarSenha()}
                >
                  Gerar nova senha provisória
                </Botao>
              )}

              {podeDesativar && (
                <Botao
                  variante="perigo"
                  tamanho="sm"
                  icone="ban"
                  disabled={edicao.salvando || gerandoSenha || alterandoStatus}
                  onClick={() => definirConfirmarDesativar(true)}
                >
                  Desativar acesso
                </Botao>
              )}

              {podeReativar && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="check-circle"
                  carregando={alterandoStatus}
                  disabled={edicao.salvando || gerandoSenha}
                  onClick={() => void handleReativar()}
                >
                  Reativar acesso
                </Botao>
              )}
            </div>
          ) : undefined
        }
      />

      <Modal
        aberto={confirmarDesativar}
        aoFechar={() => {
          if (!alterandoStatus) definirConfirmarDesativar(false);
        }}
        titulo="Desativar acesso"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              disabled={alterandoStatus}
              onClick={() => definirConfirmarDesativar(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              carregando={alterandoStatus}
              onClick={() => void handleDesativar()}
            >
              Desativar acesso
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto">{pessoa.nome}</p>
      </Modal>
    </>
  );
}
