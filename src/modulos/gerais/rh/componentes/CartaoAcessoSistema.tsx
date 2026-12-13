import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Caixa,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  Modal,
  Selecao,
  Selo,
  useAviso,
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
  podeEditarAcesso: boolean;
  ehProprioUsuario: boolean;
  temPerfilSuperior?: boolean;
  aoSalvarCargo: (dados: PayloadSalvarCargoEquipe) => Promise<PessoaEquipe | null>;
  aoSalvarAcesso: (
    dados: PayloadSalvarAcessoEquipe,
  ) => Promise<RespostaSalvarAcessoEquipe | null>;
  aoGerarSenhaProvisoria: () => Promise<RespostaSenhaProvisoriaEquipe | null>;
  aoDesativarAcesso: () => Promise<PessoaEquipe | null>;
  aoReativarAcesso: () => Promise<PessoaEquipe | null>;
  aoAbrirSenhaProvisoria: (dados: DadosSenhaProvisoriaModal) => void;
}

export function CartaoAcessoSistema({
  pessoa,
  cargosDisponiveis,
  carregandoCargos,
  erroCargos,
  aoRecarregarCargos,
  regioesDisponiveis,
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

  const [cargoSelecionado, definirCargoSelecionado] = useState(pessoa.cargoId ?? '');
  const [regioesSelecionadas, definirRegioesSelecionadas] = useState<string[]>(
    pessoa.regioes.map((r) => r.id),
  );
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [gerandoSenha, definirGerandoSenha] = useState(false);
  const [alterandoStatus, definirAlterandoStatus] = useState(false);
  const [confirmarDesativar, definirConfirmarDesativar] = useState(false);

  const podeOperar = podeEditarAcesso && !ehProprioUsuario && !temPerfilSuperior;
  const semAcesso = !pessoa.temConta && pessoa.situacaoAcesso === 'sem_acesso';
  // na folha o cargo vem da folha (muda pela promoção); fora dela, escolhe-se aqui entre os cargos fora da folha
  const cargoPelaFolha = Boolean(pessoa.naFolha);
  const opcoesCargo = useMemo(
    () =>
      cargosDisponiveis
        .filter((c) => !c.folha && ((c.ativo && c.pode_dar !== false) || c.id === pessoa.cargoId))
        .map((c) => ({ valor: c.id, rotulo: c.nome })),
    [cargosDisponiveis, pessoa.cargoId],
  );
  const cargoMudou = !cargoPelaFolha && cargoSelecionado !== (pessoa.cargoId ?? '');

  const regioesExibidas = filtrarRegioesParaSelecao(
    regioesDisponiveis,
    pessoa.regioes.map((r) => r.id),
  );

  const chaveInicializacaoRef = useRef<string>('');
  const chavePessoa = JSON.stringify({
    id: pessoa.id,
    temConta: pessoa.temConta,
    situacao: pessoa.situacaoAcesso,
    cargoId: pessoa.cargoId ?? '',
    regioes: pessoa.regioes.map((r) => r.id),
  });

  useEffect(() => {
    if (chaveInicializacaoRef.current === chavePessoa) return;
    chaveInicializacaoRef.current = chavePessoa;
    definirCargoSelecionado(pessoa.cargoId ?? '');
    definirRegioesSelecionadas(pessoa.regioes.map((r) => r.id));
    definirErros({});
    definirErroGeral(null);
  }, [chavePessoa, pessoa.cargoId, pessoa.regioes]);

  function alternarItem(
    lista: string[],
    id: string,
    definir: (proxima: string[]) => void,
    campoErro: string,
  ) {
    if (lista.includes(id)) {
      definir(lista.filter((item) => item !== id));
    } else {
      definir([...lista, id]);
    }
    if (erros[campoErro]) {
      definirErros((atual) => ({ ...atual, [campoErro]: '' }));
    }
    if (erroGeral) definirErroGeral(null);
  }

  function tratarErroAcao(erro: unknown, padrao: string) {
    if (erro instanceof ErroApi) {
      if (erro.campos) definirErros(erro.campos);
      definirErroGeral(erro.mensagem);
      notificar({ tom: 'perigo', titulo: erro.mensagem });
      return;
    }
    const msg = erro instanceof Error ? erro.message : padrao;
    definirErroGeral(msg);
    notificar({ tom: 'perigo', titulo: msg });
  }

  async function handleSalvar() {
    definirSalvando(true);
    definirErros({});
    definirErroGeral(null);
    try {
      if (cargoMudou) await aoSalvarCargo({ cargo_id: cargoSelecionado || null });
      const resposta = await aoSalvarAcesso({ regioes: regioesSelecionadas });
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
    } catch (e) {
      tratarErroAcao(e, 'Não foi possível salvar o acesso.');
    } finally {
      definirSalvando(false);
    }
  }

  async function handleGerarSenha() {
    definirGerandoSenha(true);
    definirErroGeral(null);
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
      tratarErroAcao(e, 'Não foi possível gerar nova senha provisória.');
    } finally {
      definirGerandoSenha(false);
    }
  }

  async function handleDesativar() {
    definirAlterandoStatus(true);
    definirErroGeral(null);
    try {
      await aoDesativarAcesso();
      definirConfirmarDesativar(false);
      notificar({ tom: 'sucesso', titulo: 'Acesso desativado' });
    } catch (e) {
      tratarErroAcao(e, 'Não foi possível desativar o acesso.');
    } finally {
      definirAlterandoStatus(false);
    }
  }

  async function handleReativar() {
    definirAlterandoStatus(true);
    definirErroGeral(null);
    try {
      await aoReativarAcesso();
      notificar({ tom: 'sucesso', titulo: 'Acesso reativado' });
    } catch (e) {
      tratarErroAcao(e, 'Não foi possível reativar o acesso.');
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

  return (
    <>
      <Cartao>
        <CabecalhoCartao
          titulo="Acesso ao sistema"
          acoes={
            <div className="flex flex-wrap items-center gap-2">
              <Selo tom={estiloSituacao.tom}>{estiloSituacao.rotulo}</Selo>
              {mostrarValidadeProvisoria && pessoa.senhaProvisoriaAte && (
                <span className="text-xs text-texto-suave tabular-nums">
                  Válida até{' '}
                  {formatarDataHoraCompletaBr(pessoa.senhaProvisoriaAte)}
                </span>
              )}
            </div>
          }
        />

        <CorpoCartao className="space-y-5">
          {carregandoCargos ? (
            <EstadoCarregando variante="linhas" quantidade={3} />
          ) : erroCargos ? (
            <EstadoErro
              mensagem={erroCargos}
              aoTentarNovamente={aoRecarregarCargos}
            />
          ) : (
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
                    obrigatorio
                    placeholder="Escolha o cargo"
                    disabled={!podeOperar || salvando}
                    valor={cargoSelecionado}
                    aoMudar={(v) => {
                      definirCargoSelecionado(v);
                      if (erros.cargo_id) definirErros((a) => ({ ...a, cargo_id: '' }));
                      if (erroGeral) definirErroGeral(null);
                    }}
                    opcoes={opcoesCargo}
                    erro={erros.cargo_id || undefined}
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
                          marcado={regioesSelecionadas.includes(regiao.id)}
                          desabilitado={!podeOperar || salvando}
                          aoMudar={() =>
                            alternarItem(
                              regioesSelecionadas,
                              regiao.id,
                              definirRegioesSelecionadas,
                              'regioes',
                            )
                          }
                        />
                      );
                    })}
                  </div>
                )}
                {erros.regioes && (
                  <p role="alert" className="text-xs text-perigo">
                    {erros.regioes}
                  </p>
                )}
              </div>
            </div>
          )}

          {erroGeral && (
            <p
              role="alert"
              className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
            >
              {erroGeral}
            </p>
          )}

          {podeOperar && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borda pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {pessoa.temConta && (
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="key"
                    carregando={gerandoSenha}
                    disabled={salvando || alterandoStatus}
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
                    disabled={salvando || gerandoSenha || alterandoStatus}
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
                    disabled={salvando || gerandoSenha}
                    onClick={() => void handleReativar()}
                  >
                    Reativar acesso
                  </Botao>
                )}
              </div>

              <Botao
                variante="primaria"
                tamanho="sm"
                icone="check"
                carregando={salvando}
                disabled={carregandoCargos || gerandoSenha || alterandoStatus}
                onClick={() => void handleSalvar()}
              >
                Salvar
              </Botao>
            </div>
          )}
        </CorpoCartao>
      </Cartao>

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
