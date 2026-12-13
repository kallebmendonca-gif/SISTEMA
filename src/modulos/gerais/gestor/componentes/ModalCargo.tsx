import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Alternador,
  Botao,
  Caixa,
  Campo,
  Dica,
  Modal,
  Selecao,
  useAviso,
} from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { OPCOES_ORIGEM } from '../../clientes/servicos/codigosClientes';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { normalizarTexto } from '../../../../design-system/utilitarios/regrasCampo';
import type {
  CargoApi,
  EscopoPermissao,
  OrigemCliente,
  PayloadCriarCargoApi,
  PayloadEditarCargoApi,
  PermissaoPerfilApi,
} from '../../../../nucleo/tipos';
import {
  alternarSecao,
  compactarPermissoesPerfil,
  DESCRICAO_ESCOPO_PERMISSAO,
  escopoPadraoPermitidoParaUsuario,
  escoposPermitidosParaUsuario,
  expandirPermissoesPerfil,
  montarCatalogoPermissoes,
  permissoesPerfilIguais,
  ROTULO_ESCOPO_PERMISSAO,
  secaoLigada,
} from '../servicos/regrasGestor';
import type { GrupoCatalogoPermissoes } from '../servicos/regrasGestor';

interface PropriedadesModalCargo {
  aberto: boolean;
  cargo: CargoApi | null;
  somenteLeitura?: boolean;
  aoFechar: () => void;
  aoCriar: (dados: PayloadCriarCargoApi) => Promise<unknown>;
  aoEditar: (id: string, dados: PayloadEditarCargoApi) => Promise<unknown>;
}

export function ModalCargo({
  aberto,
  cargo: perfil,
  somenteLeitura = false,
  aoFechar,
  aoCriar,
  aoEditar,
}: PropriedadesModalCargo) {
  const usuarioAtual = useUsuarioAtual();
  const { notificar } = useAviso();

  const { config } = useConfiguracao();
  const catalogo = useMemo(
    () => montarCatalogoPermissoes(MANIFESTOS_MODULOS, config),
    [config],
  );

  const [nome, definirNome] = useState('');
  const [origem, definirOrigem] = useState<OrigemCliente | ''>('');
  const [foraDaFolha, definirForaDaFolha] = useState(false);
  const [selecionadas, definirSelecionadas] = useState<
    Record<string, EscopoPermissao>
  >({});
  const [iniciaisCompactadas, definirIniciaisCompactadas] = useState<
    PermissaoPerfilApi[]
  >([]);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [confirmacaoPendente, definirConfirmacaoPendente] = useState<{
    payload: PayloadEditarCargoApi;
    pessoas: number;
  } | null>(null);

  const bloqueado = somenteLeitura || Boolean(perfil?.sistema);

  useEffect(() => {
    if (!aberto) return;
    const expandidas = perfil
      ? expandirPermissoesPerfil(perfil.permissoes, catalogo)
      : {};
    definirNome(perfil?.nome ?? '');
    definirOrigem(perfil?.origem ?? '');
    definirForaDaFolha(perfil ? !perfil.folha : false);
    definirSelecionadas(expandidas);
    definirIniciaisCompactadas(compactarPermissoesPerfil(expandidas, catalogo));
    definirErros({});
    definirErroGeral(null);
    definirConfirmacaoPendente(null);
  }, [aberto, perfil, catalogo]);

  function alternarPermissao(chave: string, marcado: boolean) {
    if (bloqueado) return;
    definirSelecionadas((atual) => {
      const proximo = { ...atual };
      if (marcado) {
        proximo[chave] = escopoPadraoPermitidoParaUsuario(usuarioAtual, chave);
      } else {
        delete proximo[chave];
      }
      return proximo;
    });
    if (erros.permissoes) {
      definirErros((a) => ({ ...a, permissoes: '' }));
    }
  }

  /** atalho: o mesmo alcance em todas as permissões marcadas (onde o usuário pode dar esse alcance) */
  function aplicarEscopoATodas(escopo: EscopoPermissao) {
    if (bloqueado) return;
    definirSelecionadas((atual) =>
      Object.fromEntries(
        Object.entries(atual).map(([chave, esc]) => [
          chave,
          escoposPermitidosParaUsuario(usuarioAtual, chave).includes(escopo) ? escopo : esc,
        ]),
      ),
    );
    if (erros.permissoes) {
      definirErros((a) => ({ ...a, permissoes: '' }));
    }
  }

  function mudarSecao(grupo: GrupoCatalogoPermissoes, ligar: boolean) {
    if (bloqueado) return;
    const escopo = escopoPadraoPermitidoParaUsuario(usuarioAtual, grupo.chaveEntrada);
    definirSelecionadas((atual) => alternarSecao(atual, grupo, ligar, escopo));
    if (erros.permissoes) {
      definirErros((a) => ({ ...a, permissoes: '' }));
    }
  }

  function alterarEscopo(chave: string, escopo: EscopoPermissao) {
    if (bloqueado) return;
    definirSelecionadas((atual) => ({
      ...atual,
      [chave]: escopo,
    }));
    if (erros.permissoes) {
      definirErros((a) => ({ ...a, permissoes: '' }));
    }
  }

  async function persistirEdicao(
    id: string,
    payload: PayloadEditarCargoApi,
  ) {
    definirSalvando(true);
    definirErroGeral(null);
    definirErros({});
    try {
      await aoEditar(id, payload);
      definirConfirmacaoPendente(null);
      notificar({ tom: 'sucesso', titulo: 'Cargo atualizado' });
      aoFechar();
    } catch (e) {
      definirConfirmacaoPendente(null);
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível salvar o cargo.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    if (bloqueado) return;
    definirErroGeral(null);

    const novosErros: Record<string, string> = {};
    const nomeLimpo = normalizarTexto(nome);
    if (!nomeLimpo) {
      novosErros.nome = 'Informe o nome.';
    }

    const compactadas = compactarPermissoesPerfil(selecionadas, catalogo);

    if (Object.keys(novosErros).length > 0) {
      definirErros(novosErros);
      return;
    }

    if (perfil) {
      const mudouPermissoes = !permissoesPerfilIguais(
        iniciaisCompactadas,
        compactadas,
      );
      const payload: PayloadEditarCargoApi = {};
      if (nomeLimpo !== normalizarTexto(perfil.nome)) {
        payload.nome = nomeLimpo;
      }
      if ((origem || null) !== perfil.origem) payload.origem = origem || null;
      if (foraDaFolha === perfil.folha) payload.folha = !foraDaFolha;
      if (mudouPermissoes) {
        payload.permissoes = compactadas;
      }

      if (Object.keys(payload).length === 0) {
        aoFechar();
        return;
      }

      if (mudouPermissoes && (perfil.pessoas ?? 0) > 0) {
        definirConfirmacaoPendente({
          payload,
          pessoas: perfil.pessoas ?? 0,
        });
        return;
      }

      await persistirEdicao(perfil.id, payload);
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      await aoCriar({
        nome: nomeLimpo,
        origem: origem || null,
        folha: !foraDaFolha,
        permissoes: compactadas,
      });
      notificar({ tom: 'sucesso', titulo: 'Cargo criado' });
      aoFechar();
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível criar o cargo.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  const titulo = perfil
    ? bloqueado
      ? perfil.nome
      : 'Editar cargo'
    : 'Novo cargo';

  return (
    <>
      <Modal
        aberto={aberto}
        aoFechar={aoFechar}
        titulo={titulo}
        tamanho="lg"
        rodape={
          bloqueado ? (
            <Botao variante="secundaria" onClick={aoFechar}>
              Fechar
            </Botao>
          ) : (
            <>
              <Botao
                variante="secundaria"
                disabled={salvando}
                onClick={aoFechar}
              >
                Cancelar
              </Botao>
              <Botao
                type="submit"
                form="form-cargo-gestor"
                variante="primaria"
                carregando={salvando}
              >
                Salvar
              </Botao>
            </>
          )
        }
      >
        <form
          id="form-cargo-gestor"
          onSubmit={(e) => void submeter(e)}
          noValidate
          className="space-y-5"
        >
          <Campo
            rotulo="Nome"
            obrigatorio={!bloqueado}
            valor={nome}
            disabled={bloqueado || salvando}
            aoMudar={(v) => {
              definirNome(v);
              if (erros.nome) definirErros((a) => ({ ...a, nome: '' }));
            }}
            erro={erros.nome}
            placeholder="Ex.: ANALISTA"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
            <Selecao
              rotulo="Origem dos clientes"
              disabled={bloqueado || salvando}
              valor={origem}
              aoMudar={(v) => definirOrigem(v as OrigemCliente | '')}
              opcoes={[
                { valor: '', rotulo: 'Não faz cadastro' },
                ...OPCOES_ORIGEM.map((o) => ({ valor: o.valor, rotulo: o.rotulo })),
              ]}
              erro={erros.origem}
            />
            <div className="pb-2">
              <Caixa
                rotulo="Não adicionar na folha de pagamento"
                marcado={foraDaFolha}
                desabilitado={bloqueado || salvando}
                aoMudar={(v) => {
                  definirForaDaFolha(v);
                  if (erros.folha) definirErros((a) => ({ ...a, folha: '' }));
                }}
              />
              {erros.folha && (
                <p role="alert" className="mt-1 text-xs text-perigo">
                  {erros.folha}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-medium text-texto">Permissões</p>
                <Dica rotulo="Alcance das permissões">
                  <ul className="space-y-1.5">
                    {(['proprios', 'minhas-unidades', 'todas'] as const).map((esc) => (
                      <li key={esc}>
                        <span className="font-semibold">{ROTULO_ESCOPO_PERMISSAO[esc]}:</span>{' '}
                        {DESCRICAO_ESCOPO_PERMISSAO[esc]}
                      </li>
                    ))}
                  </ul>
                </Dica>
              </div>
              {!bloqueado && (
                <div className="w-full sm:w-52">
                  <Selecao
                    aria-label="Alcance de todas as marcadas"
                    placeholder="Alcance de todas"
                    valor=""
                    disabled={salvando || Object.keys(selecionadas).length === 0}
                    opcoes={(['proprios', 'minhas-unidades', 'todas'] as const).map((esc) => ({
                      valor: esc,
                      rotulo: ROTULO_ESCOPO_PERMISSAO[esc],
                    }))}
                    aoMudar={(v) => {
                      if (v) aplicarEscopoATodas(v as EscopoPermissao);
                    }}
                  />
                </div>
              )}
            </div>
            {erros.permissoes && (
              <div>
                <p role="alert" className="text-xs text-perigo">
                  {erros.permissoes}
                </p>
              </div>
            )}

            <div className="max-h-[52vh] space-y-4 overflow-y-auto pr-1">
              {catalogo.map((grupo) => (
                <div
                  key={grupo.moduloId}
                  className="rounded-lg border border-borda bg-superficie-elevada/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-texto">
                      {grupo.moduloNome}
                    </p>
                    {!grupo.paraTodos && (
                    <Alternador
                      ariaLabel={`Mostrar ${grupo.moduloNome} na barra lateral`}
                      ligado={secaoLigada(selecionadas, grupo)}
                      desabilitado={
                        bloqueado ||
                        salvando ||
                        escoposPermitidosParaUsuario(usuarioAtual, grupo.chaveEntrada).length === 0
                      }
                      aoMudar={(ligar) => mudarSecao(grupo, ligar)}
                    />
                    )}
                  </div>
                  {(grupo.paraTodos || grupo.permissoes.some((p) => selecionadas[p.chave])) && (
                  <div className="divide-y divide-borda/60">
                    {grupo.permissoes.map((item) => {
                      const escopoAtual = selecionadas[item.chave];
                      const marcado = Boolean(escopoAtual);
                      const escoposPermitidos = escoposPermitidosParaUsuario(
                        usuarioAtual,
                        item.chave,
                      );
                      const desabilitado =
                        bloqueado ||
                        salvando ||
                        escoposPermitidos.length === 0;

                      const opcoesEscopo = escoposPermitidos.map((esc) => ({
                        valor: esc,
                        rotulo: ROTULO_ESCOPO_PERMISSAO[esc],
                      }));

                      if (
                        escopoAtual &&
                        !opcoesEscopo.some((o) => o.valor === escopoAtual)
                      ) {
                        opcoesEscopo.push({
                          valor: escopoAtual,
                          rotulo: ROTULO_ESCOPO_PERMISSAO[escopoAtual],
                        });
                      }

                      return (
                        <div
                          key={item.chave}
                          className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <Caixa
                            rotulo={item.rotulo}
                            marcado={marcado}
                            desabilitado={desabilitado}
                            aoMudar={(checked) =>
                              alternarPermissao(item.chave, checked)
                            }
                          />

                          {marcado && escopoAtual && (
                            <div className="w-full sm:w-44 shrink-0">
                              <Selecao
                                aria-label={`Escopo de ${item.rotulo}`}
                                title={DESCRICAO_ESCOPO_PERMISSAO[escopoAtual]}
                                valor={escopoAtual}
                                disabled={desabilitado}
                                opcoes={opcoesEscopo}
                                aoMudar={(v) =>
                                  alterarEscopo(
                                    item.chave,
                                    v as EscopoPermissao,
                                  )
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {erroGeral && (
            <p
              role="alert"
              className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
            >
              {erroGeral}
            </p>
          )}
        </form>
      </Modal>

      <Modal
        aberto={Boolean(confirmacaoPendente)}
        aoFechar={() => definirConfirmacaoPendente(null)}
        titulo="Confirmar alteração"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              disabled={salvando}
              onClick={() => definirConfirmacaoPendente(null)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvando}
              onClick={() => {
                if (perfil && confirmacaoPendente) {
                  void persistirEdicao(perfil.id, confirmacaoPendente.payload);
                }
              }}
            >
              Confirmar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto">
          Afeta {confirmacaoPendente?.pessoas ?? 0} pessoas
        </p>
      </Modal>
    </>
  );
}
