import { useCallback, useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Selecao,
  useAviso,
} from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  GRUPO_MOTIVO_META,
  ROTULO_VERTICAL_RECURSO,
  validarConfiguracaoRecurso,
} from '../servicos/codigosRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type {
  ConfiguracaoRecursoModulo,
  GrupoMotivoRecurso,
  ModuloRecurso,
} from '../tipos';

export interface PropriedadesConfiguracaoRecurso {
  modulo: ModuloRecurso;
}

const OPCOES_GRUPO = [
  { valor: 'cliente', rotulo: GRUPO_MOTIVO_META.cliente.rotulo },
  { valor: 'sistema', rotulo: GRUPO_MOTIVO_META.sistema.rotulo },
];

/** Configuração de motivos e critérios de quebra do Recurso, parametrizada por vertical. */
export function ConfiguracaoRecurso({ modulo }: PropriedadesConfiguracaoRecurso) {
  const { irPara } = useNavegacao();
  const { config: configEscritorio } = useConfiguracao();
  const { notificar } = useAviso();

  const rotuloVertical =
    configEscritorio.escritorio.rotulos[modulo] ?? ROTULO_VERTICAL_RECURSO[modulo];

  const [dados, definirDados] = useState<ConfiguracaoRecursoModulo | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErroCarga(null);
    try {
      const r = await servicoRecursosApi.obterConfiguracao(modulo);
      definirDados(r);
      definirErros({});
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar configuração');
    } finally {
      definirCarregando(false);
    }
  }, [modulo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (erroCarga && !dados) {
    return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  }
  if (carregando && !dados) {
    return <EstadoCarregando variante="ficha" />;
  }
  if (!dados) return null;

  function limparErro(chave: string) {
    definirErros((atual) => {
      if (!(chave in atual)) return atual;
      const { [chave]: _removido, ...resto } = atual;
      return resto;
    });
  }

  function adicionarMotivo() {
    definirDados((atual) =>
      atual
        ? {
            ...atual,
            motivos: [
              ...atual.motivos,
              {
                id: `novo_motivo_${Date.now()}_${atual.motivos.length}`,
                grupo: 'cliente',
                rotulo: '',
                ativo: true,
                emUso: false,
              },
            ],
          }
        : atual,
    );
  }

  function atualizarMotivo(
    indice: number,
    parcial: { grupo?: GrupoMotivoRecurso; rotulo?: string; ativo?: boolean },
  ) {
    definirDados((atual) => {
      if (!atual) return atual;
      const proximos = [...atual.motivos];
      proximos[indice] = { ...proximos[indice], ...parcial };
      return { ...atual, motivos: proximos };
    });
    limparErro(`motivos.${indice}.rotulo`);
  }

  function removerMotivo(indice: number) {
    definirDados((atual) =>
      atual
        ? { ...atual, motivos: atual.motivos.filter((_, i) => i !== indice) }
        : atual,
    );
    definirErros({});
  }

  function adicionarCriterio() {
    definirDados((atual) =>
      atual
        ? {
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
          }
        : atual,
    );
  }

  function atualizarCriterio(indice: number, parcial: { rotulo?: string; ativo?: boolean }) {
    definirDados((atual) => {
      if (!atual) return atual;
      const proximos = [...atual.criterios];
      proximos[indice] = { ...proximos[indice], ...parcial };
      return { ...atual, criterios: proximos };
    });
    limparErro(`criterios.${indice}.rotulo`);
  }

  function removerCriterio(indice: number) {
    definirDados((atual) =>
      atual
        ? { ...atual, criterios: atual.criterios.filter((_, i) => i !== indice) }
        : atual,
    );
    definirErros({});
  }

  async function salvar() {
    if (!dados) return;
    const errosLocais = validarConfiguracaoRecurso(dados);
    if (Object.keys(errosLocais).length > 0) {
      definirErros(errosLocais);
      notificar({ tom: 'perigo', titulo: 'Verifique os campos destacados' });
      return;
    }

    definirSalvando(true);
    try {
      await servicoRecursosApi.salvarConfiguracao(modulo, dados);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Recursos', rotuloVertical, 'Configuração']}
        acoes={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() => irPara(`/recursos/${modulo}`)}
          >
            Voltar
          </Botao>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Motivos */}
        <Cartao>
          <CabecalhoCartao
            titulo="Motivos"
            acoes={
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={salvando}
                onClick={adicionarMotivo}
              >
                Motivo
              </Botao>
            }
          />
          <CorpoCartao className="space-y-3">
            {dados.motivos.length === 0 ? (
              <EstadoVazio icone="list" titulo="Nenhum motivo" />
            ) : (
              dados.motivos.map((motivo, indice) => (
                <div
                  key={motivo.id}
                  className="grid grid-cols-1 items-start gap-2.5 rounded-padrao border border-borda p-3 sm:grid-cols-[13.5rem_minmax(0,1fr)_auto]"
                >
                  <Selecao
                    aria-label={`Tipo do motivo ${indice + 1}`}
                    disabled={salvando}
                    valor={motivo.grupo}
                    aoMudar={(v) =>
                      atualizarMotivo(indice, { grupo: v as GrupoMotivoRecurso })
                    }
                    opcoes={OPCOES_GRUPO}
                  />
                  <Campo
                    aria-label={`Rótulo do motivo ${indice + 1}`}
                    caixa="livre"
                    placeholder="Rótulo do motivo"
                    disabled={salvando}
                    valor={motivo.rotulo}
                    aoMudar={(v) => atualizarMotivo(indice, { rotulo: v })}
                    erro={erros[`motivos.${indice}.rotulo`]}
                  />
                  <div className="flex h-campo items-center justify-end gap-2">
                    <Alternador
                      ligado={motivo.ativo}
                      desabilitado={salvando}
                      ariaLabel={`Ativar motivo ${motivo.rotulo || indice + 1}`}
                      aoMudar={(ativo) => atualizarMotivo(indice, { ativo })}
                    />
                    {!motivo.emUso ? (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash-2"
                        apenasIcone
                        disabled={salvando}
                        aria-label={`Remover motivo ${motivo.rotulo || indice + 1}`}
                        onClick={() => removerMotivo(indice)}
                      />
                    ) : (
                      <span className="w-8 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                </div>
              ))
            )}
          </CorpoCartao>
        </Cartao>

        {/* Critérios da quebra */}
        <Cartao>
          <CabecalhoCartao
            titulo="Critérios da quebra"
            acoes={
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={salvando}
                onClick={adicionarCriterio}
              >
                Critério
              </Botao>
            }
          />
          <CorpoCartao className="space-y-3">
            {dados.criterios.length === 0 ? (
              <EstadoVazio icone="list" titulo="Nenhum critério" />
            ) : (
              dados.criterios.map((criterio, indice) => (
                <div
                  key={criterio.id}
                  className="grid grid-cols-1 items-start gap-2.5 rounded-padrao border border-borda p-3 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <Campo
                    aria-label={`Rótulo do critério ${indice + 1}`}
                    caixa="livre"
                    placeholder="Rótulo do critério"
                    disabled={salvando}
                    valor={criterio.rotulo}
                    aoMudar={(v) => atualizarCriterio(indice, { rotulo: v })}
                    erro={erros[`criterios.${indice}.rotulo`]}
                  />
                  <div className="flex h-campo items-center justify-end gap-2">
                    <Alternador
                      ligado={criterio.ativo}
                      desabilitado={salvando}
                      ariaLabel={`Ativar critério ${criterio.rotulo || indice + 1}`}
                      aoMudar={(ativo) => atualizarCriterio(indice, { ativo })}
                    />
                    {!criterio.emUso ? (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash-2"
                        apenasIcone
                        disabled={salvando}
                        aria-label={`Remover critério ${criterio.rotulo || indice + 1}`}
                        onClick={() => removerCriterio(indice)}
                      />
                    ) : (
                      <span className="w-8 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                </div>
              ))
            )}
          </CorpoCartao>
        </Cartao>
      </div>

      <div className="flex justify-end border-t border-borda pt-4">
        <Botao
          variante="primaria"
          icone="save"
          carregando={salvando}
          disabled={salvando}
          onClick={() => void salvar()}
        >
          Salvar
        </Botao>
      </div>
    </div>
  );
}
