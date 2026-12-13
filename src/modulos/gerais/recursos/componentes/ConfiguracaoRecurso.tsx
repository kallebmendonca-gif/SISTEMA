import { useCallback, useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  GRUPO_NOTIFICACAO_META,
  LIMITE_ROTULO_NOTIFICACAO,
  ROTULO_VERTICAL_RECURSO,
  validarConfiguracaoRecurso,
} from '../servicos/codigosRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type {
  ConfiguracaoRecursoModulo,
  GrupoNotificacaoRecurso,
  ModuloRecurso,
} from '../tipos';

export interface PropriedadesConfiguracaoRecurso {
  modulo: ModuloRecurso;
}

const OPCOES_GRUPO = [
  { valor: 'cliente', rotulo: GRUPO_NOTIFICACAO_META.cliente.rotulo },
  { valor: 'sistema', rotulo: GRUPO_NOTIFICACAO_META.sistema.rotulo },
];

const CONFIG_VAZIA: ConfiguracaoRecursoModulo = {
  notificacoes: [],
  criterios: [],
};

/** Configuração de notificações e critérios de quebra de Recursos e acertos, parametrizada por vertical. */
export function ConfiguracaoRecurso({
  modulo,
}: PropriedadesConfiguracaoRecurso) {
  const { irPara } = useNavegacao();
  const { config: configEscritorio } = useConfiguracao();
  const podeEditar = usePermissao('recursos:config:editar');
  const { notificar } = useAviso();

  const rotuloVertical =
    configEscritorio.escritorio.rotulos[modulo] ??
    ROTULO_VERTICAL_RECURSO[modulo];

  const [original, definirOriginal] =
    useState<ConfiguracaoRecursoModulo | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const edicao = useModoEdicao(original ?? CONFIG_VAZIA);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErroCarga(null);
    try {
      const r = await servicoRecursosApi.obterConfiguracao(modulo);
      definirOriginal(r);
    } catch (e) {
      definirErroCarga(
        e instanceof Error ? e.message : 'Erro ao carregar configuração',
      );
    } finally {
      definirCarregando(false);
    }
  }, [modulo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (erroCarga && !original) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (carregando && !original) {
    return <EstadoCarregando variante="ficha" />;
  }
  if (!original) return null;

  const dados = edicao.editando ? edicao.rascunho : original;
  const classeCartao = edicao.editando
    ? 'border-primaria ring-1 ring-primaria/20'
    : undefined;

  function adicionarNotificacao() {
    edicao.atualizar((atual) => ({
      ...atual,
      notificacoes: [
        ...atual.notificacoes,
        {
          id: `novo_notificacao_${Date.now()}_${atual.notificacoes.length}`,
          grupo: 'cliente',
          rotulo: '',
          ativo: true,
          emUso: false,
        },
      ],
    }));
    edicao.limparErro('notificacoes');
  }

  function atualizarNotificacao(
    indice: number,
    parcial: { grupo?: GrupoNotificacaoRecurso; rotulo?: string; ativo?: boolean },
  ) {
    edicao.atualizar((atual) => {
      const proximas = [...atual.notificacoes];
      proximas[indice] = { ...proximas[indice], ...parcial };
      return { ...atual, notificacoes: proximas };
    });
    edicao.limparErro(
      'notificacoes',
      `notificacoes.${indice}.rotulo`,
      `notificacoes.${indice}.grupo`,
    );
  }

  function removerNotificacao(indice: number) {
    edicao.atualizar((atual) => ({
      ...atual,
      notificacoes: atual.notificacoes.filter((_, i) => i !== indice),
    }));
    edicao.definirErros({});
  }

  function adicionarCriterio() {
    edicao.atualizar((atual) => ({
      ...atual,
      criterios: [
        ...atual.criterios,
        {
          id: `novo_criterio_${Date.now()}_${atual.criterios.length}`,
          rotulo: '',
          ativo: true,
          emUso: false,
        },
      ],
    }));
    edicao.limparErro('criterios');
  }

  function atualizarCriterio(
    indice: number,
    parcial: { rotulo?: string; ativo?: boolean },
  ) {
    edicao.atualizar((atual) => {
      const proximos = [...atual.criterios];
      proximos[indice] = { ...proximos[indice], ...parcial };
      return { ...atual, criterios: proximos };
    });
    edicao.limparErro('criterios', `criterios.${indice}.rotulo`);
  }

  function removerCriterio(indice: number) {
    edicao.atualizar((atual) => ({
      ...atual,
      criterios: atual.criterios.filter((_, i) => i !== indice),
    }));
    edicao.definirErros({});
  }

  async function salvar() {
    const errosLocais = validarConfiguracaoRecurso(edicao.rascunho);
    if (Object.keys(errosLocais).length > 0) {
      edicao.definirErros(errosLocais);
      return;
    }

    await edicao.executarSalvamento(async (rascunho) => {
      await servicoRecursosApi.salvarConfiguracao(modulo, rascunho);
      const recarregado = await servicoRecursosApi.obterConfiguracao(modulo);
      definirOriginal(recarregado);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return recarregado;
    });
  }

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Recursos e acertos', rotuloVertical, 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao
              variante="secundaria"
              icone="arrow-left"
              onClick={() => irPara(`/recursos/${modulo}`)}
            >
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

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Notificações */}
        <Cartao className={classeCartao}>
          <CabecalhoCartao
            titulo="Notificações"
            acoes={
              edicao.editando ? (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="plus"
                  disabled={edicao.salvando}
                  onClick={adicionarNotificacao}
                >
                  Notificação
                </Botao>
              ) : undefined
            }
          />
          <CorpoCartao className="space-y-3">
            {dados.notificacoes.length === 0 ? (
              <EstadoVazio icone="list" titulo="Nenhuma notificação" />
            ) : edicao.editando ? (
              dados.notificacoes.map((notificacao, indice) => (
                <div
                  key={notificacao.id}
                  className="grid grid-cols-1 items-start gap-2.5 rounded-padrao border border-borda p-3 sm:grid-cols-[13.5rem_minmax(0,1fr)_auto]"
                >
                  <Selecao
                    aria-label={`Grupo da notificação ${indice + 1}`}
                    disabled={edicao.salvando}
                    valor={notificacao.grupo}
                    aoMudar={(v) =>
                      atualizarNotificacao(indice, {
                        grupo: v as GrupoNotificacaoRecurso,
                      })
                    }
                    opcoes={OPCOES_GRUPO}
                    erro={edicao.erros[`notificacoes.${indice}.grupo`]}
                  />
                  <Campo
                    aria-label={`Rótulo da notificação ${indice + 1}`}
                    caixa="livre"
                    maxCaracteres={LIMITE_ROTULO_NOTIFICACAO}
                    placeholder="Rótulo da notificação"
                    disabled={edicao.salvando}
                    valor={notificacao.rotulo}
                    aoMudar={(v) => atualizarNotificacao(indice, { rotulo: v })}
                    erro={edicao.erros[`notificacoes.${indice}.rotulo`]}
                  />
                  <div className="flex h-campo items-center justify-end gap-2">
                    <Alternador
                      ligado={notificacao.ativo}
                      desabilitado={edicao.salvando}
                      ariaLabel={`Ativar notificação ${notificacao.rotulo || indice + 1}`}
                      aoMudar={(ativo) =>
                        atualizarNotificacao(indice, { ativo })
                      }
                    />
                    {!notificacao.emUso ? (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash-2"
                        apenasIcone
                        disabled={edicao.salvando}
                        aria-label={`Remover notificação ${notificacao.rotulo || indice + 1}`}
                        onClick={() => removerNotificacao(indice)}
                      />
                    ) : (
                      <span className="w-8 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                </div>
              ))
            ) : (
              <ul className="space-y-2">
                {dados.notificacoes.map((notificacao) => (
                  <li
                    key={notificacao.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-padrao border border-borda px-3 py-2 text-sm ${
                      notificacao.ativo
                        ? 'bg-superficie text-texto'
                        : 'bg-superficie-elevada/50 text-texto-suave opacity-70'
                    }`}
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Selo
                        tom={GRUPO_NOTIFICACAO_META[notificacao.grupo].tom}
                        semIcone
                      >
                        {GRUPO_NOTIFICACAO_META[notificacao.grupo].rotulo}
                      </Selo>
                      <span className="truncate">
                        {notificacao.rotulo || '—'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {notificacao.emUso && (
                        <Selo tom="neutro" semIcone>
                          Em uso
                        </Selo>
                      )}
                      <Selo
                        tom={notificacao.ativo ? 'sucesso' : 'neutro'}
                        semIcone
                      >
                        {notificacao.ativo ? 'Ativo' : 'Inativo'}
                      </Selo>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {edicao.editando && edicao.erros.notificacoes && (
              <p className="text-xs font-medium text-perigo">
                {edicao.erros.notificacoes}
              </p>
            )}
          </CorpoCartao>
        </Cartao>

        {/* Critérios da quebra */}
        <Cartao className={classeCartao}>
          <CabecalhoCartao
            titulo="Critérios da quebra"
            acoes={
              edicao.editando ? (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="plus"
                  disabled={edicao.salvando}
                  onClick={adicionarCriterio}
                >
                  Critério
                </Botao>
              ) : undefined
            }
          />
          <CorpoCartao className="space-y-3">
            {dados.criterios.length === 0 ? (
              <EstadoVazio icone="list" titulo="Nenhum critério" />
            ) : edicao.editando ? (
              dados.criterios.map((criterio, indice) => (
                <div
                  key={criterio.id}
                  className="grid grid-cols-1 items-start gap-2.5 rounded-padrao border border-borda p-3 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <Campo
                    aria-label={`Rótulo do critério ${indice + 1}`}
                    caixa="livre"
                    placeholder="Rótulo do critério"
                    disabled={edicao.salvando}
                    valor={criterio.rotulo}
                    aoMudar={(v) => atualizarCriterio(indice, { rotulo: v })}
                    erro={edicao.erros[`criterios.${indice}.rotulo`]}
                  />
                  <div className="flex h-campo items-center justify-end gap-2">
                    <Alternador
                      ligado={criterio.ativo}
                      desabilitado={edicao.salvando}
                      ariaLabel={`Ativar critério ${criterio.rotulo || indice + 1}`}
                      aoMudar={(ativo) => atualizarCriterio(indice, { ativo })}
                    />
                    {!criterio.emUso ? (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash-2"
                        apenasIcone
                        disabled={edicao.salvando}
                        aria-label={`Remover critério ${criterio.rotulo || indice + 1}`}
                        onClick={() => removerCriterio(indice)}
                      />
                    ) : (
                      <span className="w-8 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                </div>
              ))
            ) : (
              <ul className="space-y-2">
                {dados.criterios.map((criterio) => (
                  <li
                    key={criterio.id}
                    className={`flex items-center justify-between gap-2 rounded-padrao border border-borda px-3 py-2 text-sm ${
                      criterio.ativo
                        ? 'bg-superficie text-texto'
                        : 'bg-superficie-elevada/50 text-texto-suave opacity-70'
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      {criterio.rotulo || '—'}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {criterio.emUso && (
                        <Selo tom="neutro" semIcone>
                          Em uso
                        </Selo>
                      )}
                      <Selo
                        tom={criterio.ativo ? 'sucesso' : 'neutro'}
                        semIcone
                      >
                        {criterio.ativo ? 'Ativo' : 'Inativo'}
                      </Selo>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {edicao.editando && edicao.erros.criterios && (
              <p className="text-xs font-medium text-perigo">
                {edicao.erros.criterios}
              </p>
            )}
          </CorpoCartao>
        </Cartao>
      </div>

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
