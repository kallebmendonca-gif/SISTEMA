import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Botao,
  Caixa,
  Campo,
  Modal,
  Selecao,
  useAviso,
} from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  EscopoPermissao,
  PayloadCriarPerfilApi,
  PayloadEditarPerfilApi,
  PerfilApi,
  PermissaoPerfilApi,
} from '../../../../nucleo/tipos';
import {
  compactarPermissoesPerfil,
  escopoPadraoPermitidoParaUsuario,
  escoposPermitidosParaUsuario,
  expandirPermissoesPerfil,
  montarCatalogoPermissoes,
  permissoesPerfilIguais,
  ROTULO_ESCOPO_PERMISSAO,
} from '../servicos/regrasGestor';

interface PropriedadesModalPerfil {
  aberto: boolean;
  perfil: PerfilApi | null;
  somenteLeitura?: boolean;
  aoFechar: () => void;
  aoCriar: (dados: PayloadCriarPerfilApi) => Promise<unknown>;
  aoEditar: (id: string, dados: PayloadEditarPerfilApi) => Promise<unknown>;
}

export function ModalPerfil({
  aberto,
  perfil,
  somenteLeitura = false,
  aoFechar,
  aoCriar,
  aoEditar,
}: PropriedadesModalPerfil) {
  const usuarioAtual = useUsuarioAtual();
  const { notificar } = useAviso();

  const catalogo = useMemo(
    () => montarCatalogoPermissoes(MANIFESTOS_MODULOS),
    [],
  );

  const [nome, definirNome] = useState('');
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
    payload: PayloadEditarPerfilApi;
    pessoas: number;
  } | null>(null);

  const bloqueado = somenteLeitura || Boolean(perfil?.sistema);

  useEffect(() => {
    if (!aberto) return;
    const expandidas = perfil
      ? expandirPermissoesPerfil(perfil.permissoes, catalogo)
      : {};
    definirNome(perfil?.nome ?? '');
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
    payload: PayloadEditarPerfilApi,
  ) {
    definirSalvando(true);
    definirErroGeral(null);
    definirErros({});
    try {
      await aoEditar(id, payload);
      definirConfirmacaoPendente(null);
      notificar({ tom: 'sucesso', titulo: 'Perfil atualizado' });
      aoFechar();
    } catch (e) {
      definirConfirmacaoPendente(null);
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível salvar o perfil.';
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
    if (!nome.trim()) {
      novosErros.nome = 'Informe o nome do perfil.';
    }

    const compactadas = compactarPermissoesPerfil(selecionadas, catalogo);
    if (compactadas.length === 0) {
      novosErros.permissoes = 'Selecione ao menos uma permissão.';
    }

    if (Object.keys(novosErros).length > 0) {
      definirErros(novosErros);
      return;
    }

    if (perfil) {
      const mudouPermissoes = !permissoesPerfilIguais(
        iniciaisCompactadas,
        compactadas,
      );
      const payload: PayloadEditarPerfilApi = {};
      if (nome.trim() !== perfil.nome.trim()) {
        payload.nome = nome.trim();
      }
      if (mudouPermissoes) {
        payload.permissoes = compactadas;
      }

      if (Object.keys(payload).length === 0) {
        aoFechar();
        return;
      }

      if (mudouPermissoes) {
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
      await aoCriar({ nome: nome.trim(), permissoes: compactadas });
      notificar({ tom: 'sucesso', titulo: 'Perfil criado' });
      aoFechar();
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível criar o perfil.';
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
      : 'Editar perfil'
    : 'Novo perfil';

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
                form="form-perfil-gestor"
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
          id="form-perfil-gestor"
          onSubmit={(e) => void submeter(e)}
          noValidate
          className="space-y-5"
        >
          <Campo
            rotulo="Nome"
            caixa="livre"
            obrigatorio={!bloqueado}
            valor={nome}
            disabled={bloqueado || salvando}
            aoMudar={(v) => {
              definirNome(v);
              if (erros.nome) definirErros((a) => ({ ...a, nome: '' }));
            }}
            erro={erros.nome}
            placeholder="Ex.: Atendimento"
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-texto">Permissões</p>
              {erros.permissoes && (
                <p role="alert" className="text-xs text-perigo">
                  {erros.permissoes}
                </p>
              )}
            </div>

            <div className="max-h-[52vh] space-y-4 overflow-y-auto pr-1">
              {catalogo.map((grupo) => (
                <div
                  key={grupo.moduloId}
                  className="rounded-lg border border-borda bg-superficie-elevada/40 p-4 space-y-3"
                >
                  <p className="text-sm font-semibold text-texto">
                    {grupo.moduloNome}
                  </p>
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
