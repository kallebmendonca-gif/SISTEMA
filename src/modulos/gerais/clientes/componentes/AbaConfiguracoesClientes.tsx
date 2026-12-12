import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Modal,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { normalizarTextoBusca } from '../servicos/codigosClientes';
import {
  useConfiguracaoClientes,
  useLocalidadesRegiao,
} from '../servicos/useClientes';
import type { Localidade } from '../tipos';

export function AbaConfiguracoesClientes() {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();

  const {
    checklistApp,
    reservaExpressDias,
    carregando: carregandoCfg,
    erro: erroCfg,
    recarregar: recarregarCfg,
    salvarChecklist,
    salvarReservaExpressDias,
    criarLocalidade,
    atualizarLocalidade,
  } = useConfiguracaoClientes();

  const [itensChecklist, definirItensChecklist] = useState<string[]>([]);
  const [novoItemTexto, definirNovoItemTexto] = useState('');
  const [erroChecklist, definirErroChecklist] = useState<string | null>(null);
  const [salvandoChecklist, definirSalvandoChecklist] = useState(false);

  const [diasReserva, definirDiasReserva] = useState(
    String(reservaExpressDias),
  );
  const [erroDiasReserva, definirErroDiasReserva] = useState<
    string | undefined
  >(undefined);
  const [salvandoDiasReserva, definirSalvandoDiasReserva] = useState(false);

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
    definirItensChecklist(checklistApp);
  }, [checklistApp]);

  useEffect(() => {
    definirDiasReserva(String(reservaExpressDias));
  }, [reservaExpressDias]);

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

  function adicionarItemChecklist() {
    const texto = novoItemTexto.trim();
    if (!texto) return;
    if (itensChecklist.length >= 30) {
      definirErroChecklist('Máximo de 30 itens no checklist.');
      return;
    }
    const norm = normalizarTextoBusca(texto);
    if (itensChecklist.some((i) => normalizarTextoBusca(i) === norm)) {
      definirErroChecklist('Este item já existe na lista.');
      return;
    }
    definirItensChecklist((lista) => [...lista, texto]);
    definirNovoItemTexto('');
    definirErroChecklist(null);
  }

  function atualizarTextoItem(indice: number, valor: string) {
    definirItensChecklist((lista) =>
      lista.map((item, i) => (i === indice ? valor : item)),
    );
    definirErroChecklist(null);
  }

  function removerItem(indice: number) {
    definirItensChecklist((lista) => lista.filter((_, i) => i !== indice));
    definirErroChecklist(null);
  }

  function moverItem(indice: number, delta: -1 | 1) {
    const destino = indice + delta;
    if (destino < 0 || destino >= itensChecklist.length) return;
    definirItensChecklist((lista) => {
      const copia = [...lista];
      const [item] = copia.splice(indice, 1);
      copia.splice(destino, 0, item);
      return copia;
    });
  }

  async function handleSalvarChecklist() {
    const limpos = itensChecklist.map((i) => i.trim()).filter(Boolean);
    if (limpos.length < 1 || limpos.length > 30) {
      definirErroChecklist('Informe entre 1 e 30 itens.');
      return;
    }
    const vistos = new Set<string>();
    for (const item of limpos) {
      const chave = normalizarTextoBusca(item);
      if (vistos.has(chave)) {
        definirErroChecklist(`Item repetido: "${item}"`);
        return;
      }
      vistos.add(chave);
    }

    definirSalvandoChecklist(true);
    definirErroChecklist(null);
    try {
      await salvarChecklist(limpos);
      notificar({ tom: 'sucesso', titulo: 'Checklist salvo' });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro ao salvar checklist';
      definirErroChecklist(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirSalvandoChecklist(false);
    }
  }

  async function handleSalvarReservaExpressDias() {
    const numero = Number(diasReserva);
    if (!Number.isInteger(numero) || numero < 1 || numero > 365) {
      definirErroDiasReserva('Informe um número inteiro entre 1 e 365.');
      return;
    }

    definirSalvandoDiasReserva(true);
    definirErroDiasReserva(undefined);
    try {
      await salvarReservaExpressDias(numero);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
    } catch (e) {
      const msgCampo =
        e instanceof ErroApi ? e.campos?.reserva_express_dias : undefined;
      const msg =
        msgCampo ||
        (e instanceof Error ? e.message : 'Erro ao salvar configuração');
      definirErroDiasReserva(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirSalvandoDiasReserva(false);
    }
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
        <Cartao>
          <CabecalhoCartao
            titulo="Cadastro Express"
            acoes={
              <Botao
                variante="primaria"
                tamanho="sm"
                icone="check"
                carregando={salvandoDiasReserva}
                disabled={carregandoCfg || salvandoDiasReserva}
                onClick={() => void handleSalvarReservaExpressDias()}
              >
                Salvar
              </Botao>
            }
          />
          <CorpoCartao>
            {carregandoCfg ? (
              <EstadoCarregando variante="linhas" quantidade={1} />
            ) : erroCfg ? (
              <EstadoErro
                mensagem={erroCfg}
                aoTentarNovamente={recarregarCfg}
              />
            ) : (
              <Campo
                rotulo="Reserva do Cadastro Express (dias)"
                tipo="numero"
                min={1}
                max={365}
                valor={diasReserva}
                aoMudar={(v) => {
                  definirDiasReserva(v);
                  if (erroDiasReserva) definirErroDiasReserva(undefined);
                }}
                erro={erroDiasReserva}
              />
            )}
          </CorpoCartao>
        </Cartao>

        <Cartao>
          <CabecalhoCartao
            titulo="Checklist da validação do APP"
          acoes={
            <Botao
              variante="primaria"
              tamanho="sm"
              icone="check"
              carregando={salvandoChecklist}
              disabled={carregandoCfg || salvandoChecklist}
              onClick={() => void handleSalvarChecklist()}
            >
              Salvar
            </Botao>
          }
        />
        <CorpoCartao>
          {carregandoCfg ? (
            <EstadoCarregando variante="linhas" quantidade={4} />
          ) : erroCfg ? (
            <EstadoErro
              mensagem={erroCfg}
              aoTentarNovamente={recarregarCfg}
            />
          ) : (
            <div className="space-y-4">
              {erroChecklist && (
                <p role="alert" className="text-sm text-perigo">
                  {erroChecklist}
                </p>
              )}

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Campo
                    rotulo="Novo item"
                    valor={novoItemTexto}
                    aoMudar={(v) => {
                      definirNovoItemTexto(v);
                      if (erroChecklist) definirErroChecklist(null);
                    }}
                    placeholder="Ex.: RG frente e verso legível"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        adicionarItemChecklist();
                      }
                    }}
                  />
                </div>
                <Botao
                  variante="secundaria"
                  icone="plus"
                  disabled={!novoItemTexto.trim() || itensChecklist.length >= 30}
                  onClick={adicionarItemChecklist}
                >
                  Adicionar
                </Botao>
              </div>

              {itensChecklist.length === 0 ? (
                <EstadoVazio
                  icone="check-circle"
                  titulo="Nenhum item no checklist"
                />
              ) : (
                <ul className="space-y-2">
                  {itensChecklist.map((item, idx) => (
                    <li
                      key={`chk-cfg-${idx}`}
                      className="flex items-center gap-2 rounded-padrao border border-borda bg-superficie-elevada/40 p-2"
                    >
                      <span className="w-6 text-center text-xs tabular-nums text-texto-suave shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <Campo
                          aria-label={`Item ${idx + 1} do checklist`}
                          valor={item}
                          aoMudar={(v) => atualizarTextoItem(idx, v)}
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="arrow-up"
                          aria-label="Mover para cima"
                          disabled={idx === 0}
                          onClick={() => moverItem(idx, -1)}
                        />
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="arrow-down"
                          aria-label="Mover para baixo"
                          disabled={idx === itensChecklist.length - 1}
                          onClick={() => moverItem(idx, 1)}
                        />
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="trash"
                          aria-label="Remover item"
                          onClick={() => removerItem(idx)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </CorpoCartao>
      </Cartao>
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
