import { useEffect, useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Caixa,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  Modal,
  Selo,
  useAviso,
} from '../../../../design-system';
import type { TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_SITUACAO_GOV,
  formatarDataHoraBr,
  formatarDataIsoBr,
  rotuloEscolaridade,
  rotuloEstadoCivil,
  rotuloSexo,
} from '../servicos/codigosClientes';
import { formatarTamanhoArquivo } from '../servicos/regrasClientes';
import type {
  CadastroApp,
  ItemChecklistApp,
  SituacaoCadastroApp,
} from '../tipos';
import { SeletorLocalidade } from './SeletorLocalidade';

const ROTULO_SITUACAO: Record<
  SituacaoCadastroApp,
  { texto: string; tom: TomSemantico }
> = {
  em_analise: { texto: 'Em análise', tom: 'alerta' },
  aprovado: { texto: 'Aprovado', tom: 'sucesso' },
  devolvido: { texto: 'Devolvido', tom: 'perigo' },
  encerrado: { texto: 'Encerrado', tom: 'neutro' },
};

export interface PropriedadesPainelAnaliseCadastroApp {
  cadastro: CadastroApp | null;
  carregando: boolean;
  erro: string | null;
  aoTentarNovamente: () => void;
  processando: boolean;
  aoVoltar: () => void;
  aoSalvarChecklist: (
    checklist: Array<{ item: string; ok: boolean }>,
  ) => Promise<void>;
  aoAprovar: (opcoes?: {
    localidadeId?: string;
    localidadeNova?: string;
  }) => Promise<{ clienteId: string; atualizado?: boolean }>;
  aoDevolver: (texto: string) => Promise<{ situacao: string }>;
  aoEncerrar: (texto: string) => Promise<{ situacao: string }>;
}

export function PainelAnaliseCadastroApp({
  cadastro,
  carregando,
  erro,
  aoTentarNovamente,
  processando,
  aoVoltar,
  aoSalvarChecklist,
  aoAprovar,
  aoDevolver,
  aoEncerrar,
}: PropriedadesPainelAnaliseCadastroApp) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [checklistLocal, definirChecklistLocal] = useState<ItemChecklistApp[]>(
    [],
  );
  const [salvandoChecklist, definirSalvandoChecklist] = useState(false);
  const [erroAprovacao, definirErroAprovacao] = useState<{
    mensagem: string;
    sugerirDevolver?: boolean;
  } | null>(null);

  const [modalLocalidadeAberto, definirModalLocalidadeAberto] = useState(false);
  const [localidadeIdEscolhida, definirLocalidadeIdEscolhida] = useState<
    string | undefined
  >(undefined);
  const [localidadeNovaEscolhida, definirLocalidadeNovaEscolhida] = useState<
    string | undefined
  >(undefined);
  const [erroLocalidadeModal, definirErroLocalidadeModal] = useState<
    string | undefined
  >(undefined);

  const [modalAcao, definirModalAcao] = useState<
    null | 'devolver' | 'encerrar'
  >(null);
  const [textoAcao, definirTextoAcao] = useState('');

  useEffect(() => {
    definirChecklistLocal(cadastro?.checklist ?? []);
    definirErroAprovacao(null);
    definirModalLocalidadeAberto(false);
    definirLocalidadeIdEscolhida(cadastro?.localidadeId);
    definirLocalidadeNovaEscolhida(undefined);
    definirErroLocalidadeModal(undefined);
  }, [cadastro?.id, cadastro?.checklist, cadastro?.localidadeId]);

  const nomeRegiao = useMemo(() => {
    if (!cadastro) return '';
    return (
      cadastro.regiaoNome ||
      config.unidades.find((u) => u.id === cadastro.regiaoId)?.nome ||
      cadastro.regiaoId
    );
  }, [config.unidades, cadastro]);

  if (carregando) {
    return (
      <div className="space-y-4">
        <Botao
          variante="secundaria"
          tamanho="sm"
          icone="arrow-left"
          onClick={aoVoltar}
        >
          Voltar à fila
        </Botao>
        <EstadoCarregando variante="ficha" />
      </div>
    );
  }

  if (erro) {
    return (
      <div className="space-y-4">
        <Botao
          variante="secundaria"
          tamanho="sm"
          icone="arrow-left"
          onClick={aoVoltar}
        >
          Voltar à fila
        </Botao>
        <EstadoErro mensagem={erro} aoTentarNovamente={aoTentarNovamente} />
      </div>
    );
  }

  if (!cadastro) {
    return (
      <div className="space-y-4">
        <Botao
          variante="secundaria"
          tamanho="sm"
          icone="arrow-left"
          onClick={aoVoltar}
        >
          Voltar à fila
        </Botao>
        <EstadoVazio icone="file" titulo="Cadastro não encontrado" />
      </div>
    );
  }

  const podeEditar = cadastro.situacao === 'em_analise';
  const seloSituacao =
    ROTULO_SITUACAO[cadastro.situacao] ?? ROTULO_SITUACAO.em_analise;
  const seloGovNivel = ESTILO_NIVEL_GOV[cadastro.govNivel];
  const seloGovSit = ESTILO_SITUACAO_GOV[cadastro.govSituacao];
  const arquivos = cadastro.arquivosFinais ?? [];
  const anteriores = cadastro.anteriores ?? [];

  async function alternarItemChecklist(itemId: string, marcado: boolean) {
    const anterior = checklistLocal;
    const proximo = checklistLocal.map((item) =>
      item.id === itemId ? { ...item, marcado } : item,
    );
    definirChecklistLocal(proximo);
    definirErroAprovacao(null);
    definirSalvandoChecklist(true);
    try {
      await aoSalvarChecklist(
        proximo.map((item) => ({ item: item.rotulo, ok: item.marcado })),
      );
    } catch (e) {
      definirChecklistLocal(anterior);
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao salvar conferência',
      });
    } finally {
      definirSalvandoChecklist(false);
    }
  }

  async function executarAprovar(opcoes?: {
    localidadeId?: string;
    localidadeNova?: string;
  }) {
    definirErroAprovacao(null);
    definirErroLocalidadeModal(undefined);
    try {
      const resultado = await aoAprovar(opcoes);
      definirModalLocalidadeAberto(false);
      notificar({
        tom: 'sucesso',
        titulo:
          resultado.atualizado || cadastro?.clienteExistenteId
            ? 'Cadastro aprovado e ficha atualizada'
            : 'Cadastro aprovado',
      });
      irPara(`/clientes/${resultado.clienteId}`);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.status === 400 && e.campos?.localidade_id) {
          definirErroLocalidadeModal(e.campos.localidade_id);
          definirModalLocalidadeAberto(true);
          return;
        }
        if (
          e.codigo === 'gov_invalido' ||
          e.codigo === 'checklist_incompleto'
        ) {
          definirErroAprovacao({ mensagem: e.message });
          notificar({ tom: 'perigo', titulo: e.message });
          return;
        }
        if (e.codigo === 'dados_invalidos') {
          const detalhes = e.campos
            ? Object.entries(e.campos)
                .map(([k, v]) => `${k}: ${v}`)
                .join('; ')
            : e.message;
          const mensagem = `Dados do APP inválidos: ${detalhes}`;
          definirErroAprovacao({ mensagem, sugerirDevolver: true });
          notificar({ tom: 'perigo', titulo: mensagem });
          return;
        }
        definirErroAprovacao({ mensagem: e.message });
        notificar({ tom: 'perigo', titulo: e.message });
      } else {
        const msg = e instanceof Error ? e.message : 'Erro ao aprovar';
        definirErroAprovacao({ mensagem: msg });
        notificar({ tom: 'perigo', titulo: msg });
      }
    }
  }

  async function confirmarLocalidadeEAprovar() {
    if (!localidadeIdEscolhida && !localidadeNovaEscolhida?.trim()) {
      definirErroLocalidadeModal('Selecione ou informe uma localidade');
      return;
    }
    await executarAprovar({
      localidadeId: localidadeIdEscolhida,
      localidadeNova: localidadeNovaEscolhida,
    });
  }

  async function confirmarModal() {
    if (!textoAcao.trim()) {
      notificar({ tom: 'alerta', titulo: 'Informe o motivo' });
      return;
    }
    try {
      if (modalAcao === 'devolver') {
        await aoDevolver(textoAcao.trim());
        notificar({ tom: 'sucesso', titulo: 'Cadastro devolvido' });
      } else if (modalAcao === 'encerrar') {
        await aoEncerrar(textoAcao.trim());
        notificar({ tom: 'sucesso', titulo: 'Cadastro encerrado' });
      }
      definirModalAcao(null);
      definirTextoAcao('');
      aoVoltar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao processar',
      });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="arrow-left"
            onClick={aoVoltar}
          >
            Voltar à fila
          </Botao>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-titulo text-lg font-semibold text-texto">
                {cadastro.nome}
              </h2>
              <Selo tom={seloSituacao.tom}>{seloSituacao.texto}</Selo>
              <Selo tom="neutro">v{cadastro.versao}</Selo>
              <Selo tom={seloGovNivel.tom}>gov.br {seloGovNivel.rotulo}</Selo>
              <Selo tom={seloGovSit.tom}>{seloGovSit.rotulo}</Selo>
            </div>
            <p className="text-xs text-texto-suave tabular-nums">
              {cadastro.cpf} · {nomeRegiao} · Enviado por{' '}
              {cadastro.enviadoPorNome} em{' '}
              {formatarDataHoraBr(cadastro.recebidoEm)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {podeEditar && (
            <>
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="x"
                disabled={processando}
                onClick={() => {
                  definirTextoAcao('');
                  definirModalAcao('encerrar');
                }}
              >
                Encerrar
              </Botao>
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="rotate-ccw"
                disabled={processando}
                onClick={() => {
                  definirTextoAcao('');
                  definirModalAcao('devolver');
                }}
              >
                Devolver
              </Botao>
              <Botao
                variante="primaria"
                tamanho="sm"
                icone="check"
                carregando={processando}
                disabled={processando || salvandoChecklist}
                onClick={() => void executarAprovar()}
              >
                Aprovar
              </Botao>
            </>
          )}
        </div>
      </div>

      {erroAprovacao && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-perigo/40 bg-perigo-suave/50 px-4 py-3 text-sm text-perigo"
        >
          <p className="font-medium">{erroAprovacao.mensagem}</p>
          {erroAprovacao.sugerirDevolver && podeEditar && (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="rotate-ccw"
              onClick={() => {
                definirTextoAcao('');
                definirModalAcao('devolver');
              }}
            >
              Devolver
            </Botao>
          )}
        </div>
      )}

      {cadastro.clienteExistenteId && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-info/40 bg-info-suave px-4 py-3 text-sm"
        >
          <p className="font-medium text-texto">
            Este CPF já é cliente: a aprovação atualiza a ficha
          </p>
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="arrow-right"
            onClick={() => irPara(`/clientes/${cadastro.clienteExistenteId}`)}
          >
            Abrir ficha
          </Botao>
        </div>
      )}

      {cadastro.devolutiva && (
        <div
          role="status"
          className="rounded-lg border border-alerta/40 bg-alerta-suave px-4 py-3 text-sm"
        >
          <p className="font-medium text-alerta">{cadastro.devolutiva}</p>
        </div>
      )}

      {anteriores.length > 0 && (
        <Cartao>
          <CabecalhoCartao titulo="Versões anteriores" />
          <CorpoCartao>
            <div className="space-y-2.5">
              {anteriores.map((ant) => {
                const sit =
                  ROTULO_SITUACAO[ant.situacao as SituacaoCadastroApp] ?? {
                    texto: ant.situacao,
                    tom: 'neutro' as TomSemantico,
                  };
                return (
                  <div
                    key={`v-${ant.versao}`}
                    className="rounded-padrao border border-borda bg-superficie-elevada/40 px-3 py-2.5 text-sm space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Selo tom="neutro">v{ant.versao}</Selo>
                        <Selo tom={sit.tom}>{sit.texto}</Selo>
                      </div>
                      {ant.analisadoEm && (
                        <span className="text-xs text-texto-suave tabular-nums">
                          {formatarDataHoraBr(ant.analisadoEm)}
                        </span>
                      )}
                    </div>
                    {ant.devolutiva && (
                      <p className="text-sm text-texto">{ant.devolutiva}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </CorpoCartao>
        </Cartao>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Cartao>
            <CabecalhoCartao titulo="Dados do cadastro" />
            <CorpoCartao>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
                <ItemDado rotulo="Nome" valor={cadastro.nome} />
                <ItemDado rotulo="CPF" valor={cadastro.cpf} tabular />
                <ItemDado rotulo="RG" valor={cadastro.rg} />
                <ItemDado
                  rotulo="Data de nascimento"
                  valor={
                    cadastro.nascimento
                      ? formatarDataIsoBr(cadastro.nascimento)
                      : undefined
                  }
                  tabular
                />
                <ItemDado rotulo="Sexo" valor={rotuloSexo(cadastro.sexo)} />
                <ItemDado
                  rotulo="Estado civil"
                  valor={rotuloEstadoCivil(cadastro.estadoCivil)}
                />
                <ItemDado
                  rotulo="Naturalidade"
                  valor={cadastro.naturalidade}
                />
                <ItemDado rotulo="Nome da mãe" valor={cadastro.nomeMae} />
                <ItemDado rotulo="Nome do pai" valor={cadastro.nomePai} />
                <ItemDado
                  rotulo="Escolaridade"
                  valor={rotuloEscolaridade(cadastro.escolaridade)}
                />
                <ItemDado
                  rotulo="Alfabetizado"
                  valor={
                    cadastro.alfabetizado === undefined
                      ? undefined
                      : cadastro.alfabetizado
                        ? 'Sim'
                        : 'Não'
                  }
                />
                <ItemDado
                  rotulo="Telefone"
                  valor={cadastro.telefone}
                  tabular
                />
                <ItemDado
                  rotulo="Telefone secundário"
                  valor={cadastro.telefone2}
                  tabular
                />
                <ItemDado rotulo="E-mail" valor={cadastro.email} />
                <ItemDado rotulo="Região" valor={nomeRegiao} />
                <ItemDado
                  rotulo="Localidade"
                  valor={cadastro.localidadeNome}
                />
                <ItemDado
                  rotulo="Senha Gov"
                  valor={
                    cadastro.temSenhaGov === undefined
                      ? undefined
                      : cadastro.temSenhaGov
                        ? 'Informada'
                        : 'Não informada'
                  }
                />
                {cadastro.pastaFinal && (
                  <ItemDado rotulo="Pasta" valor={cadastro.pastaFinal} />
                )}
                {cadastro.endereco && (
                  <div className="sm:col-span-2">
                    <ItemDado
                      rotulo="Endereço"
                      valor={[
                        cadastro.endereco.logradouro,
                        cadastro.endereco.numero,
                        cadastro.endereco.complemento,
                        cadastro.endereco.bairro,
                        cadastro.endereco.cidade,
                        cadastro.endereco.uf,
                        cadastro.endereco.cep,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    />
                  </div>
                )}
              </dl>
            </CorpoCartao>
          </Cartao>

          <Cartao>
            <CabecalhoCartao titulo="Conferência" />
            <CorpoCartao>
              {checklistLocal.length === 0 ? (
                <p className="text-sm text-texto-suave">
                  Sem itens de conferência.
                </p>
              ) : (
                <div className="space-y-3">
                  {checklistLocal.map((item) => (
                    <Caixa
                      key={item.id}
                      rotulo={item.rotulo}
                      marcado={item.marcado}
                      desabilitado={!podeEditar || processando}
                      aoMudar={(marcado) =>
                        void alternarItemChecklist(item.id, marcado)
                      }
                    />
                  ))}
                </div>
              )}
            </CorpoCartao>
          </Cartao>
        </div>

        <Cartao>
          <CabecalhoCartao titulo={`Arquivos (${arquivos.length})`} />
          <CorpoCartao>
            {arquivos.length === 0 ? (
              <EstadoVazio icone="file" titulo="Nenhum arquivo enviado" />
            ) : (
              <div className="space-y-2">
                {arquivos.map((arq) => {
                  const tamanho = formatarTamanhoArquivo(arq.tamanho);
                  return (
                    <div
                      key={arq.chave}
                      className="flex items-center justify-between gap-3 rounded-padrao border border-borda bg-superficie-elevada/40 px-3 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icone
                          nome="file"
                          tamanho={16}
                          className="shrink-0 text-texto-suave"
                        />
                        <span className="truncate font-medium text-texto">
                          {arq.nome}
                        </span>
                      </div>
                      {tamanho && (
                        <span className="shrink-0 text-xs tabular-nums text-texto-suave">
                          {tamanho}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CorpoCartao>
        </Cartao>
      </div>

      <Modal
        aberto={modalLocalidadeAberto}
        aoFechar={() => definirModalLocalidadeAberto(false)}
        titulo="Selecionar localidade"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalLocalidadeAberto(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={processando}
              onClick={() => void confirmarLocalidadeEAprovar()}
            >
              Aprovar
            </Botao>
          </>
        }
      >
        <div className="space-y-3">
          <SeletorLocalidade
            rotulo="Localidade"
            obrigatorio
            regiaoId={cadastro.regiaoId}
            localidadeId={localidadeIdEscolhida}
            localidadeNova={localidadeNovaEscolhida}
            aoMudar={({ localidadeId, localidadeNova }) => {
              definirLocalidadeIdEscolhida(localidadeId);
              definirLocalidadeNovaEscolhida(localidadeNova);
              definirErroLocalidadeModal(undefined);
            }}
            erro={erroLocalidadeModal}
          />
        </div>
      </Modal>

      <Modal
        aberto={modalAcao !== null}
        aoFechar={() => definirModalAcao(null)}
        titulo={
          modalAcao === 'devolver' ? 'Devolver cadastro' : 'Encerrar cadastro'
        }
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirModalAcao(null)}>
              Cancelar
            </Botao>
            <Botao
              variante={modalAcao === 'encerrar' ? 'perigo' : 'primaria'}
              carregando={processando}
              onClick={() => void confirmarModal()}
            >
              {modalAcao === 'devolver' ? 'Devolver' : 'Encerrar'}
            </Botao>
          </>
        }
      >
        <div className="space-y-2">
          <label
            htmlFor="motivo-acao-app"
            className="text-sm font-medium text-texto"
          >
            {modalAcao === 'devolver'
              ? 'O que precisa ser corrigido *'
              : 'Motivo do encerramento *'}
          </label>
          <textarea
            id="motivo-acao-app"
            rows={4}
            value={textoAcao}
            onChange={(e) => definirTextoAcao(e.target.value)}
            placeholder={
              modalAcao === 'devolver'
                ? 'Descreva o ajuste necessário'
                : 'Descreva o motivo'
            }
            className="w-full rounded-padrao border border-borda bg-superficie px-3 py-2 text-sm text-texto placeholder:text-texto-suave/70 focus:border-primaria focus:outline-none focus:ring-2 focus:ring-primaria/25"
          />
        </div>
      </Modal>
    </div>
  );
}

function ItemDado({
  rotulo,
  valor,
  tabular,
}: {
  rotulo: string;
  valor?: string;
  tabular?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-texto-suave">{rotulo}</dt>
      <dd
        className={`mt-0.5 text-sm text-texto ${tabular ? 'tabular-nums' : ''}`}
      >
        {valor && valor.trim() ? valor : '—'}
      </dd>
    </div>
  );
}
