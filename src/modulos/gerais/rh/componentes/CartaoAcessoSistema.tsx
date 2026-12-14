import { useMemo, useState } from "react";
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
} from "../../../../design-system";
import { ErroApi } from "../../../../nucleo/servicos/api/clienteApi";
import { formatarDataBr } from "../../../../design-system/utilitarios/mascaras";
import type {
  CargoApi,
  FolhaEquipe,
  PayloadRegistrarPromocaoEquipe,
  PayloadSalvarAcessoEquipe,
  PayloadSalvarCargoEquipe,
  PayloadSalvarFolhaEquipe,
  PessoaEquipe,
  RegiaoApi,
  RegimeApi,
  RespostaSalvarAcessoEquipe,
  RespostaSenhaProvisoriaEquipe,
} from "../../../../nucleo/tipos";
import {
  ESTILO_SITUACAO_ACESSO,
  filtrarRegioesParaSelecao,
  formatarDataHoraCompletaBr,
} from "../servicos/regrasEquipe";
import type { DadosSenhaProvisoriaModal } from "./ModalSenhaProvisoria";
import {
  CamposFolha,
  HistoricoFolha,
  LeituraFolha,
  ModalPromocao,
  extrairRascunhoFolha,
  montarFolha,
  useOpcoesFolha,
  type RascunhoFolha,
} from "./PartesFolha";

interface PropriedadesCartaoAcessoSistema {
  pessoa: PessoaEquipe;
  cargosDisponiveis: CargoApi[];
  carregandoCargos: boolean;
  erroCargos: string | null;
  aoRecarregarCargos: () => void;
  regioesDisponiveis: RegiaoApi[];
  /** quem pode ser o responsável (base + responsável) */
  pessoasDisponiveis: Array<Pick<PessoaEquipe, "id" | "nome" | "ativo">>;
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
  /** folha: quem não vê não recebe os dados, só se a pessoa está nela */
  regimesDisponiveis: RegimeApi[];
  podeVerFolha: boolean;
  podeEditarFolha: boolean;
  aoSalvarFolha: (
    dados: PayloadSalvarFolhaEquipe,
  ) => Promise<FolhaEquipe | null>;
  aoRegistrarPromocao: (
    dados: PayloadRegistrarPromocaoEquipe,
  ) => Promise<FolhaEquipe | null>;
}

interface RascunhoAcesso {
  /** acesso sem folha (cargo de fora da folha) ou com folha (cargo, salário e regime da folha) */
  comFolha: boolean;
  cargoId: string;
  regioes: string[];
  responsavelId: string;
  folha: RascunhoFolha;
}

const OPCOES_FOLHA = [
  { valor: "sem", rotulo: "Sem folha" },
  { valor: "com", rotulo: "Com folha" },
];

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
  regimesDisponiveis,
  podeVerFolha,
  podeEditarFolha,
  aoSalvarFolha,
  aoRegistrarPromocao,
}: PropriedadesCartaoAcessoSistema) {
  const { notificar } = useAviso();
  const folha = podeVerFolha ? pessoa.folha : null;
  const naFolha = Boolean(pessoa.naFolha);

  const valorSalvo = useMemo<RascunhoAcesso>(
    () => ({
      comFolha: naFolha,
      cargoId: pessoa.cargoId ?? "",
      regioes: pessoa.regioes.map((r) => r.id),
      responsavelId: pessoa.responsavelId ?? "",
      folha: extrairRascunhoFolha(folha),
    }),
    [naFolha, pessoa.cargoId, pessoa.regioes, pessoa.responsavelId, folha],
  );
  const edicao = useModoEdicao(valorSalvo);
  const opcoesFolha = useOpcoesFolha(
    folha,
    cargosDisponiveis,
    regioesDisponiveis,
    regimesDisponiveis,
  );

  const [gerandoSenha, definirGerandoSenha] = useState(false);
  const [alterandoStatus, definirAlterandoStatus] = useState(false);
  const [confirmarDesativar, definirConfirmarDesativar] = useState(false);
  const [promovendo, definirPromovendo] = useState(false);

  const podeOperar =
    podeEditarAcesso && !ehProprioUsuario && !temPerfilSuperior;
  const semAcesso = !pessoa.temConta && pessoa.situacaoAcesso === "sem_acesso";
  // na folha, sair é pelo desligamento; fora dela, quem edita a folha escolhe
  const escolheFolha = podeEditarFolha && !naFolha;
  const comFolha = edicao.editando ? edicao.rascunho.comFolha : naFolha;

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
            p.id !== pessoa.id && (p.ativo || p.id === pessoa.responsavelId),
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
    edicao.limparErro("regioes");
  }

  function notificarErroAcao(erro: unknown, padrao: string) {
    const msg =
      erro instanceof ErroApi
        ? erro.mensagem
        : erro instanceof Error
          ? erro.message
          : padrao;
    notificar({ tom: "perigo", titulo: msg });
  }

  function mudarFolha(
    campo: keyof RascunhoFolha,
    valor: string,
    chaveErro: string,
  ) {
    edicao.atualizar((atual) => ({
      ...atual,
      folha: { ...atual.folha, [campo]: valor },
    }));
    edicao.limparErro(chaveErro);
  }

  async function handleSalvar() {
    const r = edicao.rascunho;
    const folhaMudou =
      podeEditarFolha &&
      r.comFolha &&
      (!naFolha ||
        JSON.stringify(r.folha) !== JSON.stringify(valorSalvo.folha));
    const folhaMontada = folhaMudou
      ? montarFolha(r.folha, Boolean(folha))
      : null;
    if (folhaMontada && !folhaMontada.payload) {
      edicao.definirErros(folhaMontada.erros);
      return;
    }
    const regioesMudaram =
      [...r.regioes].sort().join() !== [...valorSalvo.regioes].sort().join() ||
      r.responsavelId !== valorSalvo.responsavelId;
    const cargoMudou =
      podeOperar && !r.comFolha && r.cargoId !== valorSalvo.cargoId;
    const salvaAcesso =
      podeOperar &&
      (regioesMudaram || cargoMudou || (semAcesso && !folhaMudou));

    await edicao.executarSalvamento(async () => {
      if (folhaMontada?.payload) {
        await aoSalvarFolha(folhaMontada.payload);
        if (!salvaAcesso)
          notificar({
            tom: "sucesso",
            titulo: folha ? "Folha atualizada" : "Incluído na folha",
          });
      }
      if (cargoMudou) {
        await aoSalvarCargo({ cargo_id: r.cargoId || null });
      }
      if (!salvaAcesso) return r;
      const resposta = await aoSalvarAcesso({
        regioes: r.regioes,
        responsavel_id: r.responsavelId || null,
      });
      if (resposta?.senhaProvisoria && resposta.validaAte) {
        notificar({ tom: "sucesso", titulo: "Acesso criado" });
        aoAbrirSenhaProvisoria({
          senhaProvisoria: resposta.senhaProvisoria,
          validaAte: resposta.validaAte,
          telefone: resposta.pessoa.telefone,
          cpf: resposta.pessoa.cpf,
          email: resposta.pessoa.email,
        });
      } else {
        notificar({ tom: "sucesso", titulo: "Acesso salvo" });
      }
      return r;
    });
  }

  async function handleGerarSenha() {
    definirGerandoSenha(true);
    try {
      const resposta = await aoGerarSenhaProvisoria();
      if (resposta) {
        notificar({ tom: "sucesso", titulo: "Nova senha provisória gerada" });
        aoAbrirSenhaProvisoria({
          senhaProvisoria: resposta.senhaProvisoria,
          validaAte: resposta.validaAte,
          telefone: resposta.pessoa?.telefone ?? pessoa.telefone,
          cpf: resposta.pessoa?.cpf ?? pessoa.cpf,
          email: resposta.pessoa?.email ?? pessoa.email,
        });
      }
    } catch (e) {
      notificarErroAcao(e, "Não foi possível gerar nova senha provisória.");
    } finally {
      definirGerandoSenha(false);
    }
  }

  async function handleDesativar() {
    definirAlterandoStatus(true);
    try {
      await aoDesativarAcesso();
      definirConfirmarDesativar(false);
      notificar({ tom: "sucesso", titulo: "Acesso desativado" });
    } catch (e) {
      notificarErroAcao(e, "Não foi possível desativar o acesso.");
    } finally {
      definirAlterandoStatus(false);
    }
  }

  async function handleReativar() {
    definirAlterandoStatus(true);
    try {
      await aoReativarAcesso();
      notificar({ tom: "sucesso", titulo: "Acesso reativado" });
    } catch (e) {
      notificarErroAcao(e, "Não foi possível reativar o acesso.");
    } finally {
      definirAlterandoStatus(false);
    }
  }

  const estiloSituacao =
    ESTILO_SITUACAO_ACESSO[pessoa.situacaoAcesso] ??
    ESTILO_SITUACAO_ACESSO.sem_acesso;

  const mostrarValidadeProvisoria =
    Boolean(pessoa.senhaProvisoriaAte) &&
    (pessoa.situacaoAcesso === "aguardando_primeiro_acesso" ||
      pessoa.situacaoAcesso === "provisoria_vencida");

  const podeDesativar =
    pessoa.temConta && pessoa.situacaoAcesso !== "desativado";
  const podeReativar =
    pessoa.temConta && pessoa.situacaoAcesso === "desativado";

  const temAcoesConta =
    podeOperar && (pessoa.temConta || podeDesativar || podeReativar);

  const nomeCargoAtual =
    pessoa.cargo ??
    cargosDisponiveis.find((c) => c.id === pessoa.cargoId)?.nome ??
    null;

  const rotuloFolha = naFolha
    ? "Com folha"
    : folha?.desligamento
      ? `Desligado em ${formatarDataBr(folha.desligamento)}`
      : "Sem folha";
  const podePromover =
    podeEditarFolha && naFolha && Boolean(folha) && !folha?.desligamento;
  const mostraHistorico = Boolean(folha) && !edicao.editando;

  return (
    <>
      <CartaoEditavel
        titulo="Acesso ao sistema"
        acoesCabecalho={
          <>
            <Selo tom={estiloSituacao.tom}>{estiloSituacao.rotulo}</Selo>
            {mostrarValidadeProvisoria && pessoa.senhaProvisoriaAte && (
              <span className="text-xs text-texto-suave tabular-nums">
                Válida até{" "}
                {formatarDataHoraCompletaBr(pessoa.senhaProvisoriaAte)}
              </span>
            )}
            {podePromover && !edicao.editando && (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="trending-up"
                disabled={edicao.outroEmEdicao}
                onClick={() => definirPromovendo(true)}
              >
                Registrar promoção
              </Botao>
            )}
          </>
        }
        podeEditar={
          (podeOperar || podeEditarFolha) && !carregandoCargos && !erroCargos
        }
        editando={edicao.editando}
        outroEmEdicao={edicao.outroEmEdicao}
        mudou={edicao.mudou || (semAcesso && podeOperar)}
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
            <ListaCamposLeitura colunas={4}>
              <CampoLeitura rotulo="Folha" valor={rotuloFolha} />
              <CampoLeitura
                rotulo="Cargo"
                valor={nomeCargoAtual ?? "Sem cargo"}
                destaque
              />
              <CampoLeitura
                rotulo="Responsável"
                valor={pessoa.responsavelNome ?? "Sem responsável"}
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
              {folha && (naFolha || folha.desligamento) && (
                <LeituraFolha folha={folha} />
              )}
            </ListaCamposLeitura>
          )
        }
        edicao={
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2.5">
              {escolheFolha ? (
                <Selecao
                  rotulo="Folha"
                  disabled={edicao.salvando}
                  valor={edicao.rascunho.comFolha ? "com" : "sem"}
                  aoMudar={(v) => {
                    edicao.atualizar((atual) => ({
                      ...atual,
                      comFolha: v === "com",
                    }));
                    edicao.definirErros({});
                  }}
                  opcoes={OPCOES_FOLHA}
                />
              ) : (
                <CampoLeitura rotulo="Folha" valor={rotuloFolha} />
              )}
              {comFolha && podeEditarFolha ? (
                <Selecao
                  rotulo="Cargo"
                  obrigatorio
                  disabled={edicao.salvando}
                  valor={edicao.rascunho.folha.cargoId}
                  aoMudar={(v) => mudarFolha("cargoId", v, "cargo_id")}
                  opcoes={opcoesFolha.cargo}
                  erro={edicao.erros.cargo_id || undefined}
                />
              ) : !comFolha && podeOperar ? (
                <Selecao
                  rotulo="Cargo"
                  placeholder="Sem cargo"
                  disabled={edicao.salvando}
                  valor={edicao.rascunho.cargoId}
                  aoMudar={(v) => {
                    edicao.atualizarCampo("cargoId", v);
                    edicao.limparErro("cargo_id");
                  }}
                  opcoes={opcoesCargo}
                  erro={edicao.erros.cargo_id || undefined}
                />
              ) : (
                <CampoLeitura
                  rotulo="Cargo"
                  valor={nomeCargoAtual ?? "Sem cargo"}
                />
              )}
              {podeOperar ? (
                <Selecao
                  rotulo="Responsável"
                  placeholder="Sem responsável"
                  disabled={edicao.salvando}
                  valor={edicao.rascunho.responsavelId}
                  aoMudar={(v) => {
                    edicao.atualizarCampo("responsavelId", v);
                    edicao.limparErro("responsavel_id");
                  }}
                  opcoes={opcoesResponsavel}
                  erro={edicao.erros.responsavel_id || undefined}
                />
              ) : (
                <CampoLeitura
                  rotulo="Responsável"
                  valor={pessoa.responsavelNome ?? "Sem responsável"}
                />
              )}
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
                        desabilitado={edicao.salvando || !podeOperar}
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

            {comFolha && podeEditarFolha && (
              <div className="grid grid-cols-1 gap-4 border-t border-borda pt-5 sm:grid-cols-2 md:col-span-2">
                <CamposFolha
                  rascunho={edicao.rascunho.folha}
                  erros={edicao.erros}
                  opcoes={opcoesFolha}
                  temFolha={Boolean(folha)}
                  desabilitado={edicao.salvando}
                  aoMudar={mudarFolha}
                />
              </div>
            )}
          </div>
        }
        rodapeExtra={
          temAcoesConta || mostraHistorico ? (
            <div className="space-y-5">
              {mostraHistorico && folha && (
                <div className="border-t border-borda pt-5">
                  <HistoricoFolha folha={folha} />
                </div>
              )}
              {temAcoesConta && (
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
                      disabled={
                        edicao.salvando || gerandoSenha || alterandoStatus
                      }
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
              )}
            </div>
          ) : undefined
        }
      />

      {promovendo && folha && (
        <ModalPromocao
          folha={folha}
          opcoes={opcoesFolha}
          aoFechar={() => definirPromovendo(false)}
          aoRegistrar={aoRegistrarPromocao}
        />
      )}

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
