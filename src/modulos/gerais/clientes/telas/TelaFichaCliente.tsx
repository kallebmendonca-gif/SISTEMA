import { useEffect, useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  LinhaDoTempo,
  Modal,
  ModeloFicha,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_ORIGEM,
  ESTILO_PENDENCIA,
  ESTILO_SITUACAO_GOV,
  OPCOES_NIVEL_GOV,
  OPCOES_SITUACAO_GOV,
  ROTULO_CANAL,
  formatarDataHoraBr,
  formatarDataIsoBr,
  formatarMoedaSimples,
  rotuloEscolaridade,
  rotuloEstadoCivil,
  rotuloSexo,
} from '../servicos/codigosClientes';
import { useFichaCliente } from '../servicos/useClientes';
import { Acervo } from '../componentes/Acervo';
import { ListaServicos } from '../componentes/ListaServicos';
import { ModalNovoServico } from '../componentes/ModalNovoServico';
import { SITUACOES_DEFESO } from '../../../verticais/defeso/servicos/codigosDefeso';
import type { NivelGov, SituacaoGov } from '../tipos';

const TEMPO_OCULTAR_SENHA_MS = 30_000;

const ROTULOS_SITUACAO: Record<string, Record<string, string>> = {
  defeso: Object.fromEntries(Object.entries(SITUACOES_DEFESO).map(([k, v]) => [k, v.rotulo])),
  previdenciario: { em_preparacao: 'Em preparação' },
};


export default function TelaFichaCliente() {
  const { config } = useConfiguracao();
  const { irPara, buscaAtual } = useNavegacao();
  const { clienteId } = useParametrosRota<{ clienteId: string }>();
  const { notificar } = useAviso();

  const permissaoEditar = usePermissao('clientes:cliente:editar');
  const permissaoVerSenha = usePermissao('clientes:senhagov:ver');
  const permissaoVerEquipe = usePermissao('rh:equipe:ver');
  const permissaoAbrirServico = usePermissao('clientes:cliente:criar');

  const {
    cliente,
    historico,
    carregando,
    erro,
    recarregar,
    revelarSenhaGov,
    atualizarSenhaGov,
  } = useFichaCliente(clienteId);

  const abaPedida = new URLSearchParams(buscaAtual).get('aba');
  const [abaAtiva, definirAbaAtiva] = useState(
    abaPedida && ['dados', 'servicos', 'acervo', 'historico'].includes(abaPedida) ? abaPedida : 'dados',
  );
  const [modalServicoAberto, definirModalServicoAberto] = useState(false);

  function fecharModalServico() {
    definirModalServicoAberto(false);
  }
  const [subpastaAcervo, definirSubpastaAcervo] = useState<string | null>(null);
  const [senhaVisivel, definirSenhaVisivel] = useState<string | null>(null);
  const [revelandoSenha, definirRevelandoSenha] = useState(false);

  const [modalSenhaAberto, definirModalSenhaAberto] = useState(false);
  const [novaSenha, definirNovaSenha] = useState('');
  const [novoNivel, definirNovoNivel] = useState<NivelGov>('nao_identificado');
  const [novaSituacao, definirNovaSituacao] =
    useState<SituacaoGov>('aguardando');
  const [errosModalSenha, definirErrosModalSenha] = useState<
    Record<string, string>
  >({});
  const [salvandoSenha, definirSalvandoSenha] = useState(false);

  useEffect(() => {
    if (!senhaVisivel) return;
    const temporizador = window.setTimeout(() => {
      definirSenhaVisivel(null);
    }, TEMPO_OCULTAR_SENHA_MS);
    return () => window.clearTimeout(temporizador);
  }, [senhaVisivel]);

  const nomeRegiao = useMemo(() => {
    if (!cliente) return '';
    return (
      cliente.regiaoNome ||
      config.unidades.find((u) => u.id === cliente.regiaoId)?.nome ||
      cliente.regiaoId
    );
  }, [cliente, config.unidades]);

  async function copiarTexto(texto: string, mensagemSucesso: string) {
    try {
      await navigator.clipboard.writeText(texto);
      notificar({ tom: 'sucesso', titulo: mensagemSucesso });
    } catch {
      notificar({ tom: 'alerta', titulo: 'Não foi possível copiar' });
    }
  }

  async function alternarSenhaGov() {
    if (senhaVisivel) {
      definirSenhaVisivel(null);
      return;
    }
    definirRevelandoSenha(true);
    try {
      const senha = await revelarSenhaGov();
      definirSenhaVisivel(senha);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao revelar senha',
      });
    } finally {
      definirRevelandoSenha(false);
    }
  }

  function abrirModalAlterarSenha() {
    if (!cliente) return;
    definirNovaSenha('');
    definirNovoNivel(cliente.senhaGov?.nivel ?? 'nao_identificado');
    definirNovaSituacao(cliente.senhaGov?.situacao ?? 'aguardando');
    definirErrosModalSenha({});
    definirModalSenhaAberto(true);
  }

  async function salvarAlteracaoSenha() {
    if (!cliente) return;
    const payload: {
      senha?: string;
      nivel?: NivelGov;
      situacao?: SituacaoGov;
    } = {};

    if (novaSenha.trim()) {
      payload.senha = novaSenha.trim();
    }
    if (novoNivel !== (cliente.senhaGov?.nivel ?? 'nao_identificado')) {
      payload.nivel = novoNivel;
    }
    if (novaSituacao !== (cliente.senhaGov?.situacao ?? 'aguardando')) {
      payload.situacao = novaSituacao;
    }

    if (Object.keys(payload).length === 0) {
      definirModalSenhaAberto(false);
      return;
    }

    definirSalvandoSenha(true);
    definirErrosModalSenha({});
    try {
      await atualizarSenhaGov(payload);
      definirSenhaVisivel(null);
      definirModalSenhaAberto(false);
      notificar({ tom: 'sucesso', titulo: 'Senha Gov atualizada' });
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErrosModalSenha(e.campos);
        notificar({
          tom: 'perigo',
          titulo: e.message || 'Erro ao atualizar Senha Gov',
        });
      } else {
        notificar({
          tom: 'perigo',
          titulo:
            e instanceof Error ? e.message : 'Erro ao atualizar Senha Gov',
        });
      }
    } finally {
      definirSalvandoSenha(false);
    }
  }

  if (carregando) {
    return <EstadoCarregando variante="ficha" />;
  }

  if (erro) {
    return <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />;
  }

  if (!cliente) {
    return (
      <EstadoVazio
        icone="user"
        titulo="Cliente não encontrado"
        acao={
          <Botao variante="secundaria" onClick={() => irPara('/clientes')}>
            Voltar
          </Botao>
        }
      />
    );
  }

  const podeEditar =
    cliente.podeEditar !== undefined ? cliente.podeEditar : permissaoEditar;
  const podeVerSenha =
    cliente.podeVerSenha !== undefined
      ? cliente.podeVerSenha
      : permissaoVerSenha;

  const nivelGov = cliente.senhaGov?.nivel ?? 'nao_identificado';
  const situacaoGov = cliente.senhaGov?.situacao ?? 'aguardando';
  const estNivelGov = ESTILO_NIVEL_GOV[nivelGov];
  const estSitGov = ESTILO_SITUACAO_GOV[situacaoGov];
  const servicos = cliente.servicos ?? [];

  const textoIndicacao = cliente.indicadoPorNome
    ? `Indicado por ${cliente.indicadoPorNome}${cliente.indicadoEm ? ` em ${formatarDataIsoBr(cliente.indicadoEm)}` : ''}`
    : undefined;

  return (
    <ModeloFicha
      titulo={cliente.nome}
      subtitulo={`${cliente.cpf} · ${nomeRegiao}${cliente.localidadeNome ? ` · ${cliente.localidadeNome}` : ''}`}
      metadados={textoIndicacao ? [textoIndicacao] : undefined}
      aoVoltar={() => irPara('/clientes')}
      rotuloVoltar="Clientes"
      selos={
        <div className="flex flex-wrap items-center gap-1.5">
          <Selo tom={cliente.situacao === 'ativo' ? 'sucesso' : 'neutro'}>
            {cliente.situacao === 'ativo' ? 'Ativo' : 'Inativo'}
          </Selo>
          <Selo tom={estNivelGov.tom}>gov.br {estNivelGov.rotulo}</Selo>
          <Selo tom={estSitGov.tom}>{estSitGov.rotulo}</Selo>
          {(cliente.saldoRemanescente ?? 0) > 0 && (
            <Selo tom="alerta" icone="wallet">
              Saldo {formatarMoedaSimples(cliente.saldoRemanescente)}
            </Selo>
          )}
          {cliente.pendencias.filter((p) => p !== 'saldo_devedor').map((p) => {
            const cfg = ESTILO_PENDENCIA[p];
            return (
              <Selo key={p} tom={cfg.tom} icone={cfg.icone}>
                {cfg.rotulo}
              </Selo>
            );
          })}
        </div>
      }
      acoes={
        podeEditar ? (
          <Botao
            variante="primaria"
            tamanho="sm"
            icone="edit"
            onClick={() => irPara(`/clientes/${cliente.id}/editar`)}
          >
            Editar
          </Botao>
        ) : undefined
      }
      abas={{
        ativa: abaAtiva,
        aoSelecionar: definirAbaAtiva,
        itens: [
          { id: 'dados', rotulo: 'Dados pessoais', icone: 'user' },
          {
            id: 'servicos',
            rotulo: 'Serviços',
            icone: 'briefcase',
            contador: servicos.length,
          },
          { id: 'acervo', rotulo: 'Acervo', icone: 'folder' },
          {
            id: 'historico',
            rotulo: 'Histórico',
            icone: 'clock',
            contador: historico.length,
          },
        ],
      }}
    >
      {abaAtiva === 'dados' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <Cartao>
              <CabecalhoCartao titulo="Identificação" />
              <CorpoCartao>
                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                  <CampoDado rotulo="CPF" valor={cliente.cpf} tabular />
                  <CampoDado rotulo="RG" valor={cliente.rg} />
                  <CampoDado
                    rotulo="Data de nascimento"
                    valor={
                      cliente.nascimento
                        ? formatarDataIsoBr(cliente.nascimento)
                        : undefined
                    }
                    tabular
                  />
                  <CampoDado
                    rotulo="Sexo"
                    valor={rotuloSexo(cliente.sexo)}
                  />
                  <CampoDado
                    rotulo="Estado civil"
                    valor={rotuloEstadoCivil(cliente.estadoCivil)}
                  />
                  <CampoDado
                    rotulo="Naturalidade"
                    valor={cliente.naturalidade}
                  />
                  <CampoDado rotulo="Nome da mãe" valor={cliente.nomeMae} />
                  <CampoDado rotulo="Nome do pai" valor={cliente.nomePai} />
                  <CampoDado
                    rotulo="Escolaridade"
                    valor={rotuloEscolaridade(cliente.escolaridade)}
                  />
                </dl>
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CabecalhoCartao titulo="Contato e endereço" />
              <CorpoCartao>
                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                  <CampoDado
                    rotulo="Telefone"
                    valor={cliente.telefone}
                    tabular
                  />
                  <CampoDado
                    rotulo="Telefone secundário"
                    valor={cliente.telefone2}
                    tabular
                  />
                  <CampoDado rotulo="E-mail" valor={cliente.email} />
                  <CampoDado
                    rotulo="CEP"
                    valor={cliente.endereco?.cep}
                    tabular
                  />
                  <CampoDado
                    rotulo="Logradouro"
                    valor={
                      cliente.endereco?.logradouro
                        ? `${cliente.endereco.logradouro}${cliente.endereco.numero ? `, ${cliente.endereco.numero}` : ''}${cliente.endereco.complemento ? ` · ${cliente.endereco.complemento}` : ''}`
                        : undefined
                    }
                    larguraTotal
                  />
                  <CampoDado
                    rotulo="Bairro"
                    valor={cliente.endereco?.bairro}
                  />
                  <CampoDado
                    rotulo="Cidade / UF"
                    valor={
                      cliente.endereco?.cidade
                        ? `${cliente.endereco.cidade}${cliente.endereco.uf ? ` / ${cliente.endereco.uf}` : ''}`
                        : cliente.endereco?.uf
                    }
                  />
                </dl>
              </CorpoCartao>
            </Cartao>
          </div>

          <div className="space-y-4">
            <Cartao>
              <CabecalhoCartao titulo="Vínculo" />
              <CorpoCartao>
                <dl className="space-y-3 text-sm">
                  <CampoDado
                    rotulo={config.escritorio.rotulos.unidade ?? 'Região'}
                    valor={nomeRegiao}
                  />
                  <CampoDado
                    rotulo="Localidade"
                    valor={cliente.localidadeNome}
                  />
                  <div>
                    <dt className="text-xs text-texto-suave">Pasta</dt>
                    <dd className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-texto break-all">
                        {cliente.pastaServidor || '—'}
                      </span>
                      {cliente.pastaServidor && (
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="copy"
                          onClick={() =>
                            void copiarTexto(
                              cliente.pastaServidor ?? '',
                              'Pasta copiada',
                            )
                          }
                        >
                          Copiar
                        </Botao>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-texto-suave">Origem</dt>
                    <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-texto">
                      <Selo tom={ESTILO_ORIGEM[cliente.origem].tom}>
                        {ESTILO_ORIGEM[cliente.origem].rotulo}
                      </Selo>
                      {cliente.indicadoPorNome &&
                        (permissaoVerEquipe && cliente.indicadoPorId ? (
                          <button
                            type="button"
                            className="text-marca hover:underline"
                            onClick={() => irPara(`/rh/equipe/${cliente.indicadoPorId}`)}
                          >
                            · {cliente.indicadoPorNome}
                          </button>
                        ) : (
                          <span>· {cliente.indicadoPorNome}</span>
                        ))}
                    </dd>
                  </div>
                  <CampoDado rotulo="Canal" valor={ROTULO_CANAL[cliente.canal]} />
                  <CampoDado
                    rotulo="Cadastrado em"
                    valor={formatarDataIsoBr(cliente.criadoEm)}
                    tabular
                  />
                  {cliente.obs && (
                    <CampoDado rotulo="Observações" valor={cliente.obs} />
                  )}
                </dl>
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CabecalhoCartao
                titulo="Senha Gov"
                acoes={
                  podeEditar ? (
                    <Botao
                      variante="secundaria"
                      tamanho="sm"
                      icone="edit"
                      onClick={abrirModalAlterarSenha}
                    >
                      Alterar
                    </Botao>
                  ) : undefined
                }
              />
              <CorpoCartao>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-texto-suave">Nível</span>
                    <Selo tom={estNivelGov.tom}>{estNivelGov.rotulo}</Selo>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-texto-suave">Situação</span>
                    <Selo tom={estSitGov.tom}>{estSitGov.rotulo}</Selo>
                  </div>

                  {podeVerSenha && (
                    <div className="pt-2 border-t border-borda space-y-2">
                      <div className="flex items-center justify-between gap-2 rounded-padrao bg-superficie-elevada px-3 py-2">
                        <span className="font-mono text-sm text-texto truncate">
                          {senhaVisivel ?? '••••••••••'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {senhaVisivel && (
                            <Botao
                              variante="fantasma"
                              tamanho="sm"
                              icone="copy"
                              aria-label="Copiar senha"
                              onClick={() =>
                                void copiarTexto(senhaVisivel, 'Senha copiada')
                              }
                            >
                              Copiar
                            </Botao>
                          )}
                          <Botao
                            variante="secundaria"
                            tamanho="sm"
                            icone={senhaVisivel ? 'eye-off' : 'eye'}
                            carregando={revelandoSenha}
                            onClick={() => void alternarSenhaGov()}
                          >
                            {senhaVisivel ? 'Ocultar' : 'Revelar'}
                          </Botao>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CorpoCartao>
            </Cartao>
          </div>
        </div>
      )}

      {abaAtiva === 'servicos' && permissaoAbrirServico && (
        <div className="flex justify-end">
          <Botao tamanho="sm" icone="plus" onClick={() => definirModalServicoAberto(true)}>
            Novo serviço
          </Botao>
        </div>
      )}

      {abaAtiva === 'servicos' && (
        <ListaServicos
          servicos={servicos}
          rotulosSituacao={ROTULOS_SITUACAO}
          aoVerArquivos={(sub) => {
            definirSubpastaAcervo(sub);
            definirAbaAtiva('acervo');
          }}
        />
      )}

      {abaAtiva === 'acervo' && (
        <Acervo
          origem={{ tipo: 'cliente', id: cliente.id }}
          subpasta={subpastaAcervo}
          aoLimparSubpasta={() => definirSubpastaAcervo(null)}
        />
      )}

      {abaAtiva === 'historico' &&
        (historico.length === 0 ? (
          <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
        ) : (
          <Cartao>
            <CorpoCartao>
              <LinhaDoTempo
                eventos={historico.map((ev) => ({
                  id: ev.id,
                  titulo: ev.titulo,
                  descricao: ev.detalhe,
                  autor: ev.autor,
                  data: formatarDataHoraBr(ev.data),
                  icone: ev.icone,
                  tom: ev.tom,
                }))}
              />
            </CorpoCartao>
          </Cartao>
        ))}

      {permissaoAbrirServico && (
        <ModalNovoServico
          aberto={modalServicoAberto}
          clienteId={cliente.id}
          aoFechar={fecharModalServico}
          aoEnviar={() => {
            fecharModalServico();
            notificar({ tom: 'sucesso', titulo: 'Enviado para validação' });
          }}
        />
      )}

      <Modal
        aberto={modalSenhaAberto}
        aoFechar={() => definirModalSenhaAberto(false)}
        titulo="Alterar Senha Gov"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalSenhaAberto(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvandoSenha}
              onClick={() => void salvarAlteracaoSenha()}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <Campo
            rotulo="Nova senha"
            tipo="senha"
            valor={novaSenha}
            aoMudar={(v) => {
              definirNovaSenha(v);
              definirErrosModalSenha((a) => {
                const p = { ...a };
                delete p.senha;
                return p;
              });
            }}
            placeholder="Deixe em branco para manter a atual"
            erro={errosModalSenha.senha}
          />

          <Selecao
            rotulo="Nível"
            valor={novoNivel}
            aoMudar={(v) => definirNovoNivel(v as NivelGov)}
            erro={errosModalSenha.nivel}
            opcoes={OPCOES_NIVEL_GOV.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            }))}
          />

          <Selecao
            rotulo="Situação"
            valor={novaSituacao}
            aoMudar={(v) => definirNovaSituacao(v as SituacaoGov)}
            erro={errosModalSenha.situacao}
            opcoes={OPCOES_SITUACAO_GOV.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            }))}
          />
        </div>
      </Modal>
    </ModeloFicha>
  );
}

function CampoDado({
  rotulo,
  valor,
  tabular,
  larguraTotal,
}: {
  rotulo: string;
  valor?: string;
  tabular?: boolean;
  larguraTotal?: boolean;
}) {
  return (
    <div className={larguraTotal ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-texto-suave">{rotulo}</dt>
      <dd
        className={`mt-0.5 text-sm text-texto ${tabular ? 'tabular-nums' : ''}`}
      >
        {valor && valor.trim() ? valor : '—'}
      </dd>
    </div>
  );
}
