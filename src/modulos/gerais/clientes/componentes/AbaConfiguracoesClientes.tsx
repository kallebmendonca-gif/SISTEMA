import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  CampoLeitura,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  LinhaListaEditavel,
  LinhaListaLeitura,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  useConfiguracaoClientes,
  useLocalidadesRegiao,
} from '../servicos/useClientes';
import type { Localidade } from '../tipos';

export function AbaConfiguracoesClientes() {
  const { config } = useConfiguracao();
  const podeEditarConfig = usePermissao('clientes:configuracao:editar');
  const { notificar } = useAviso();

  const {
    reservaExpressDias,
    carregando: carregandoCfg,
    erro: erroCfg,
    recarregar: recarregarCfg,
    salvarReservaExpressDias,
    tiposDocumento,
    salvarTiposDocumento,
    criarLocalidade,
    atualizarLocalidade,
  } = useConfiguracaoClientes();

  const edicaoExpress = useModoEdicao(String(reservaExpressDias));

  const edicaoTipos = useModoEdicao(tiposDocumento);

  const [regiaoSelecionada, definirRegiaoSelecionada] = useState(
    config.unidades[0]?.id ?? '',
  );
  const [novaLocalidadeNome, definirNovaLocalidadeNome] = useState('');
  const [erroNovaLocalidade, definirErroNovaLocalidade] = useState<
    string | undefined
  >(undefined);
  const [adicionandoLocalidade, definirAdicionandoLocalidade] = useState(false);
  const [alterandoLocalidadeId, definirAlterandoLocalidadeId] = useState<
    string | null
  >(null);

  const [localidadeRenomear, definirLocalidadeRenomear] =
    useState<Localidade | null>(null);
  const [nomeRenomear, definirNomeRenomear] = useState('');
  const [erroRenomear, definirErroRenomear] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!regiaoSelecionada && config.unidades.length > 0) {
      definirRegiaoSelecionada(config.unidades[0].id);
    }
  }, [regiaoSelecionada, config.unidades]);

  const {
    localidades,
    carregando: carregandoLocs,
    erro: erroLocs,
    recarregar: recarregarLocs,
  } = useLocalidadesRegiao(regiaoSelecionada || undefined, { todas: true });

  async function handleSalvarReservaExpressDias() {
    const numero = Number(edicaoExpress.rascunho);
    if (!Number.isInteger(numero) || numero < 1 || numero > 365) {
      edicaoExpress.definirErros({
        reserva_express_dias: 'Informe um número inteiro entre 1 e 365.',
      });
      return;
    }

    await edicaoExpress.executarSalvamento(async () => {
      await salvarReservaExpressDias(numero);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return String(numero);
    });
  }

  async function handleSalvarTipos() {
    await edicaoTipos.executarSalvamento(async (rascunho) => {
      const salvos = await salvarTiposDocumento(rascunho);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvos;
    });
  }

  async function handleCriarLocalidade() {
    const nome = novaLocalidadeNome.trim();
    if (!regiaoSelecionada || !nome) return;
    definirAdicionandoLocalidade(true);
    definirErroNovaLocalidade(undefined);
    try {
      await criarLocalidade(regiaoSelecionada, nome);
      definirNovaLocalidadeNome('');
      recarregarLocs();
      notificar({ tom: 'sucesso', titulo: 'Localidade adicionada' });
    } catch (e) {
      const msg =
        e instanceof ErroApi
          ? e.campos?.nome || e.message
          : e instanceof Error
            ? e.message
            : 'Erro ao adicionar localidade';
      definirErroNovaLocalidade(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirAdicionandoLocalidade(false);
    }
  }

  async function handleAlternarAtiva(loc: Localidade) {
    definirAlterandoLocalidadeId(loc.id);
    try {
      await atualizarLocalidade(loc.id, { ativa: !loc.ativa });
      recarregarLocs();
      notificar({
        tom: 'sucesso',
        titulo: loc.ativa ? 'Localidade desativada' : 'Localidade reativada',
      });
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao atualizar localidade',
      });
    } finally {
      definirAlterandoLocalidadeId(null);
    }
  }

  async function handleSalvarRenomear() {
    if (!localidadeRenomear) return;
    const nome = nomeRenomear.trim();
    if (!nome) {
      definirErroRenomear('Informe o nome');
      return;
    }
    definirAlterandoLocalidadeId(localidadeRenomear.id);
    definirErroRenomear(undefined);
    try {
      await atualizarLocalidade(localidadeRenomear.id, { nome });
      definirLocalidadeRenomear(null);
      recarregarLocs();
      notificar({ tom: 'sucesso', titulo: 'Localidade renomeada' });
    } catch (e) {
      const msg =
        e instanceof ErroApi
          ? e.campos?.nome || e.message
          : e instanceof Error
            ? e.message
            : 'Erro ao renomear localidade';
      definirErroRenomear(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirAlterandoLocalidadeId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <CartaoEditavel
          titulo="Cadastro Express"
          podeEditar={podeEditarConfig && !carregandoCfg && !erroCfg}
          editando={edicaoExpress.editando}
          outroEmEdicao={edicaoExpress.outroEmEdicao}
          mudou={edicaoExpress.mudou}
          salvando={edicaoExpress.salvando}
          erroGeral={edicaoExpress.erroGeral}
          aoEditar={edicaoExpress.editar}
          aoCancelar={edicaoExpress.cancelar}
          aoSalvar={handleSalvarReservaExpressDias}
          leitura={
            carregandoCfg ? (
              <EstadoCarregando variante="linhas" quantidade={1} />
            ) : erroCfg ? (
              <EstadoErro
                mensagem={erroCfg}
                aoTentarNovamente={recarregarCfg}
              />
            ) : (
              <ListaCamposLeitura colunas={1}>
                <CampoLeitura
                  rotulo="Reserva do Cadastro Express (dias)"
                  valor={String(reservaExpressDias)}
                  tabular
                />
              </ListaCamposLeitura>
            )
          }
          edicao={
            <Campo
              rotulo="Reserva do Cadastro Express (dias)"
              tipo="numero"
              min={1}
              max={365}
              disabled={edicaoExpress.salvando}
              valor={edicaoExpress.rascunho}
              aoMudar={(v) => {
                edicaoExpress.atualizar(v);
                edicaoExpress.limparErro('reserva_express_dias');
              }}
              erro={edicaoExpress.erros.reserva_express_dias}
            />
          }
        />

        <CartaoEditavel
          titulo="Tipos de documento"
          podeEditar={podeEditarConfig && !carregandoCfg && !erroCfg}
          editando={edicaoTipos.editando}
          outroEmEdicao={edicaoTipos.outroEmEdicao}
          mudou={edicaoTipos.mudou}
          salvando={edicaoTipos.salvando}
          erroGeral={edicaoTipos.erroGeral}
          aoEditar={edicaoTipos.editar}
          aoCancelar={edicaoTipos.cancelar}
          aoSalvar={handleSalvarTipos}
          leitura={
            carregandoCfg ? (
              <EstadoCarregando variante="linhas" quantidade={4} />
            ) : erroCfg ? (
              <EstadoErro mensagem={erroCfg} aoTentarNovamente={recarregarCfg} />
            ) : (
              <ul className="space-y-2">
                {tiposDocumento.map((t) => (
                  <LinhaListaLeitura key={t.id} item={{ chave: t.id!, rotulo: t.rotulo, ativo: t.ativo }} />
                ))}
              </ul>
            )
          }
          edicao={
            <div className="space-y-2.5">
              {edicaoTipos.rascunho.map((t, i) => (
                <LinhaListaEditavel
                  key={t.id ?? `novo-${i}`}
                  item={{ chave: t.id ?? `novo-${i}`, rotulo: t.rotulo, ativo: t.ativo }}
                  rotuloItem="Tipo"
                  salvando={edicaoTipos.salvando}
                  erro={edicaoTipos.erros[`tipos_documento.${i}`]}
                  aoMudarRotulo={(rotulo) => {
                    edicaoTipos.atualizar((atual) => atual.map((x, k) => (k === i ? { ...x, rotulo } : x)));
                    edicaoTipos.limparErro(`tipos_documento.${i}`);
                  }}
                  aoMudarAtivo={(ativo) => edicaoTipos.atualizar((atual) => atual.map((x, k) => (k === i ? { ...x, ativo } : x)))}
                  aoRemover={() => edicaoTipos.atualizar((atual) => atual.filter((_, k) => k !== i))}
                />
              ))}
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={edicaoTipos.salvando}
                onClick={() => edicaoTipos.atualizar((atual) => [...atual, { rotulo: '', ativo: true }])}
              >
                Tipo
              </Botao>
            </div>
          }
        />
      </div>

      <Cartao>
        <CabecalhoCartao titulo="Localidades por região" />
        <CorpoCartao>
          <div className="space-y-4">
            <Selecao
              rotulo={config.escritorio.rotulos.unidade ?? 'Região'}
              valor={regiaoSelecionada}
              aoMudar={(v) => {
                definirRegiaoSelecionada(v);
                definirErroNovaLocalidade(undefined);
              }}
              placeholder="Selecionar região"
              opcoes={config.unidades.map((u) => ({
                valor: u.id,
                rotulo: u.nome,
              }))}
            />

            {regiaoSelecionada && (
              <>
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <Campo
                      rotulo="Nova localidade"
                      valor={novaLocalidadeNome}
                      aoMudar={(v) => {
                        definirNovaLocalidadeNome(v);
                        if (erroNovaLocalidade)
                          definirErroNovaLocalidade(undefined);
                      }}
                      placeholder="Nome da localidade"
                      erro={erroNovaLocalidade}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCriarLocalidade();
                        }
                      }}
                    />
                  </div>
                  <div className="pt-6">
                    <Botao
                      variante="primaria"
                      icone="plus"
                      carregando={adicionandoLocalidade}
                      disabled={
                        !novaLocalidadeNome.trim() || adicionandoLocalidade
                      }
                      onClick={() => void handleCriarLocalidade()}
                    >
                      Adicionar
                    </Botao>
                  </div>
                </div>

                {carregandoLocs ? (
                  <EstadoCarregando variante="linhas" quantidade={4} />
                ) : erroLocs ? (
                  <EstadoErro
                    mensagem={erroLocs}
                    aoTentarNovamente={recarregarLocs}
                  />
                ) : localidades.length === 0 ? (
                  <EstadoVazio
                    icone="building"
                    titulo="Nenhuma localidade cadastrada"
                  />
                ) : (
                  <ul className="divide-y divide-borda rounded-padrao border border-borda">
                    {localidades.map((loc) => (
                      <li
                        key={loc.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-texto truncate">
                              {loc.nome}
                            </span>
                            <Selo tom={loc.ativa ? 'sucesso' : 'neutro'}>
                              {loc.ativa ? 'Ativa' : 'Inativa'}
                            </Selo>
                          </div>
                          {typeof loc.clientes === 'number' && (
                            <p className="text-xs text-texto-suave tabular-nums">
                              {loc.clientes}{' '}
                              {loc.clientes === 1 ? 'cliente' : 'clientes'}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Botao
                            variante="secundaria"
                            tamanho="sm"
                            icone="edit"
                            disabled={alterandoLocalidadeId === loc.id}
                            onClick={() => {
                              definirLocalidadeRenomear(loc);
                              definirNomeRenomear(loc.nome);
                              definirErroRenomear(undefined);
                            }}
                          >
                            Renomear
                          </Botao>
                          <Botao
                            variante="secundaria"
                            tamanho="sm"
                            carregando={alterandoLocalidadeId === loc.id}
                            onClick={() => void handleAlternarAtiva(loc)}
                          >
                            {loc.ativa ? 'Desativar' : 'Reativar'}
                          </Botao>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </CorpoCartao>
      </Cartao>

      <Modal
        aberto={localidadeRenomear !== null}
        aoFechar={() => definirLocalidadeRenomear(null)}
        titulo="Renomear localidade"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirLocalidadeRenomear(null)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={
                localidadeRenomear !== null &&
                alterandoLocalidadeId === localidadeRenomear.id
              }
              onClick={() => void handleSalvarRenomear()}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <Campo
          rotulo="Nome da localidade"
          obrigatorio
          valor={nomeRenomear}
          aoMudar={(v) => {
            definirNomeRenomear(v);
            if (erroRenomear) definirErroRenomear(undefined);
          }}
          erro={erroRenomear}
        />
      </Modal>
    </div>
  );
}
