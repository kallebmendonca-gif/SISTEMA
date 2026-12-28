import { useCallback, useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  CartaoListaEditavel,
  CabecalhoPagina,
  Campo,
  CartaoEditavel,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Selecao,
  Selo,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
  Bloco,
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

const CARTOES = {
  notificacoes: { titulo: 'Notificações', erros: /^notificacoes/ },
  criterios: { titulo: 'Critérios da quebra', erros: /^criterios/ },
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
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: salvar });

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
        aoVoltar={() => irPara(`/recursos/${modulo}`)}
      />

      <div className="space-y-5">
        {/* Notificações */}
        <CartaoEditavel
          {...cartao('notificacoes')}
          titulo="Notificações"
          acoesCabecalho={
            cartao('notificacoes').editando ? (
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
          classNameCorpo="space-y-3"
        >
          {dados.notificacoes.length === 0 ? (
            <EstadoVazio icone="list" titulo="Nenhuma notificação" />
          ) : cartao('notificacoes').editando ? (
            dados.notificacoes.map((notificacao, indice) => (
              <Bloco key={notificacao.id}
                className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-[13.5rem_minmax(0,1fr)_auto]"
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
              </Bloco>
            ))
          ) : (
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 md:[&>:last-child:nth-child(odd)]:col-span-2">
              {dados.notificacoes.map((notificacao) => (
                <Bloco key={notificacao.id}
                  como="li" disposicao="linha" inativo={!notificacao.ativo} className="flex-wrap"
>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Selo
                      tom={GRUPO_NOTIFICACAO_META[notificacao.grupo].tom}
                    >
                      {GRUPO_NOTIFICACAO_META[notificacao.grupo].rotulo}
                    </Selo>
                    <span className="truncate">
                      {notificacao.rotulo || '—'}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {!notificacao.ativo && <Selo tom="neutro">Inativo</Selo>}
                  </div>
                </Bloco>
              ))}
            </ul>
          )}
          {cartao('notificacoes').editando && edicao.erros.notificacoes && (
            <p className="text-xs font-medium text-perigo">
              {edicao.erros.notificacoes}
            </p>
          )}
        </CartaoEditavel>

        {/* Critérios da quebra */}
        <CartaoListaEditavel
          {...cartao('criterios')}
          titulo="Critérios da quebra"
          duasColunas
          rotuloItem="Critério"
          placeholder="Rótulo do critério"
          itens={dados.criterios.map((c) => ({ ...c, chave: c.id }))}
          erroItem={(indice) => edicao.erros[`criterios.${indice}.rotulo`]}
          erroLista={edicao.erros.criterios}
          aoAdicionar={adicionarCriterio}
          aoMudarRotulo={(indice, rotulo) => atualizarCriterio(indice, { rotulo })}
          aoMudarAtivo={(indice, ativo) => atualizarCriterio(indice, { ativo })}
          aoRemover={removerCriterio}
        />
      </div>
    </div>
  );
}
