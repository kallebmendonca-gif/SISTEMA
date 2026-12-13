import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AreaTexto,
  Botao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  AvisoDestaque,
  BarraDecisao,
  CabecalhoDestaque,
  CartaoDestaque,
  DadoRotulado,
  MenuAcoes,
  Modal,
  PainelMarca,
  Pilula,
  Selo,
  useAviso,
} from '../../../../design-system';
import type { TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  CamposServico,
  corpoServico,
  ehErroDeServico,
  faltasServico,
  servicoParaDados,
  type DadosServico,
} from './CamposServico';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_SITUACAO_CADASTRO_APP,
  ESTILO_SITUACAO_GOV,
  formatarDataHoraBr,
  formatarDataIsoBr,
  rotuloEscolaridade,
  rotuloEstadoCivil,
  rotuloSexo,
} from '../servicos/codigosClientes';
import type {
  CadastroApp,
  ItemChecklistApp,
  MarcacaoChecklist,
  SituacaoCadastroApp,
  RgpServico,
  NovoServicoCliente,
} from '../tipos';
import { linhasReprovadas, marcacoesDe } from './ConferenciaValidacao';
import { ConferenciaGuiada } from './ConferenciaGuiada';
import { SeletorLocalidade } from './SeletorLocalidade';

export type AcaoValidacaoApp = 'aprovar' | 'devolver' | null;

export function decidirAcaoValidacaoApp(
  cadastro: Pick<CadastroApp, 'origem' | 'govSituacao' | 'govNivel'>,
  checklistLocal: ReadonlyArray<Pick<ItemChecklistApp, 'situacao'>>,
): AcaoValidacaoApp {
  const temReprovado = checklistLocal.some((i) => i.situacao === 'reprovado');
  const tudoAprovado = checklistLocal.every((i) => i.situacao === 'aprovado');
  // o serviço pedido na ficha não depende da conta gov.br (o cliente já tem conta no cadastro)
  const govOk =
    cadastro.origem === 'ficha' ||
    (cadastro.govSituacao === 'aprovado' &&
      (cadastro.govNivel === 'prata' || cadastro.govNivel === 'ouro'));

  if (temReprovado || !govOk) return 'devolver';
  if (tudoAprovado) return 'aprovar';
  return null;
}

export interface PropriedadesPainelAnaliseCadastroApp {
  cadastro: CadastroApp | null;
  carregando: boolean;
  erro: string | null;
  aoTentarNovamente: () => void;
  processando: boolean;
  aoVoltar: () => void;
  aoAprovar: (opcoes: {
    checklist: MarcacaoChecklist[];
    localidadeId?: string;
    localidadeNova?: string;
    rgp?: RgpServico;
    servico?: NovoServicoCliente;
  }) => Promise<{ clienteId: string; atualizado?: boolean }>;
  aoDevolver: (texto: string, checklist: MarcacaoChecklist[]) => Promise<{ situacao: string }>;
  aoEncerrar: (texto: string) => Promise<{ situacao: string }>;
  /** abas Formulário/Express e a fila, no mesmo bloco da marca */
  abas?: ReactNode;
  titulo?: ReactNode;
  acoes?: ReactNode;
  fila?: ReactNode;
  filaNoTopo?: boolean;
  /** a fila está filtrada numa situação só: o título já diz qual */
  ocultarSituacao?: boolean;
}

export function PainelAnaliseCadastroApp({
  cadastro,
  carregando,
  erro,
  aoTentarNovamente,
  processando,
  aoVoltar,
  aoAprovar,
  aoDevolver,
  aoEncerrar,
  abas,
  titulo,
  acoes,
  fila,
  filaNoTopo,
  ocultarSituacao,
}: PropriedadesPainelAnaliseCadastroApp) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [checklistLocal, definirChecklistLocal] = useState<ItemChecklistApp[]>(
    () => cadastro?.checklist ?? [],
  );
  const [errosChecklist, definirErrosChecklist] = useState<Record<string, string>>({});
  const [erroAprovacao, definirErroAprovacao] = useState<string | null>(null);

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

  // o cliente aprovado entra no setor: quem valida confere e completa o serviço (o do APP chega vazio e vai para o Defeso)
  const [servico, definirServico] = useState<DadosServico>(() => servicoParaDados(cadastro?.servico, 'defeso'));
  const [errosServico, definirErrosServico] = useState<Record<string, string>>({});
  // Judicial e Recursos vêm do produto do closer: não têm campos a completar
  const moduloPedido = cadastro?.servico?.modulo;
  const semCampos = moduloPedido === 'judicial' || moduloPedido === 'recursos';

  const [modalAcao, definirModalAcao] = useState<
    null | 'devolver' | 'encerrar'
  >(null);
  const [textoAcao, definirTextoAcao] = useState('');

  useEffect(() => {
    definirChecklistLocal(cadastro?.checklist ?? []);
    definirErrosChecklist({});
    definirErroAprovacao(null);
    definirModalLocalidadeAberto(false);
    definirLocalidadeIdEscolhida(cadastro?.localidadeId);
    definirLocalidadeNovaEscolhida(undefined);
    definirErroLocalidadeModal(undefined);
    definirServico(servicoParaDados(cadastro?.servico, 'defeso'));
    definirErrosServico({});
  }, [cadastro?.id, cadastro?.checklist, cadastro?.localidadeId]);

  const nomeRegiao = useMemo(() => {
    if (!cadastro) return '';
    return (
      cadastro.regiaoNome ||
      config.unidades.find((u) => u.id === cadastro.regiaoId)?.nome ||
      cadastro.regiaoId
    );
  }, [config.unidades, cadastro]);

  const voltar = (
    <Botao variante="secundaria" tamanho="sm" icone="arrow-left" onClick={aoVoltar} className="lg:hidden">
      Voltar à fila
    </Botao>
  );

  if (carregando || erro || !cadastro) {
    return (
      <PainelMarca abas={abas} titulo={titulo} acoes={acoes} lateral={fila} lateralNoTopo={filaNoTopo} filaRecolhivel>
        <CartaoDestaque>
          {voltar}
          {carregando ? (
            <EstadoCarregando variante="ficha" />
          ) : erro ? (
            <EstadoErro mensagem={erro} aoTentarNovamente={aoTentarNovamente} />
          ) : (
            <EstadoVazio icone="file" titulo="Cadastro não encontrado" />
          )}
        </CartaoDestaque>
      </PainelMarca>
    );
  }

  const podeEditar = cadastro.situacao === 'em_analise';
  const seloSituacao =
    ESTILO_SITUACAO_CADASTRO_APP[cadastro.situacao] ??
    ESTILO_SITUACAO_CADASTRO_APP.em_analise;
  const seloGovNivel = ESTILO_NIVEL_GOV[cadastro.govNivel];
  const seloGovSit = ESTILO_SITUACAO_GOV[cadastro.govSituacao];
  const anteriores = cadastro.anteriores ?? [];
  const reprovadas = linhasReprovadas(checklistLocal);
  const acao = decidirAcaoValidacaoApp(cadastro, checklistLocal);
  const reprovadoSemMotivo = checklistLocal.some(
    (i) => i.situacao === 'reprovado' && (i.motivo ?? '').trim().length < 3,
  );

  /** erros por item (checklist.<id>) devolvidos no envio */
  function pegarErrosChecklist(e: ErroApi) {
    const porItem: Record<string, string> = {};
    for (const [k, v] of Object.entries(e.campos ?? {})) {
      if (k.startsWith('checklist.')) porItem[k.slice('checklist.'.length)] = v;
    }
    if (!Object.keys(porItem).length) return false;
    definirErrosChecklist(porItem);
    notificar({ tom: 'perigo', titulo: e.message });
    return true;
  }

  async function executarAprovar(opcoes?: {
    localidadeId?: string;
    localidadeNova?: string;
  }) {
    definirErroAprovacao(null);
    definirErroLocalidadeModal(undefined);
    const faltas = semCampos ? {} : faltasServico(servico, config.defeso.portarias);
    definirErrosServico(faltas);
    if (Object.keys(faltas).length) {
      definirModalLocalidadeAberto(false);
      notificar({ tom: 'perigo', titulo: 'Complete o serviço.' });
      return;
    }
    const corpo = semCampos ? null : corpoServico(servico);
    try {
      const resultado = await aoAprovar({
        ...opcoes,
        checklist: marcacoesDe(checklistLocal),
        ...(corpo ? { servico: corpo } : {}),
        ...(corpo?.modulo === 'defeso' ? { rgp: corpo.rgp } : {}),
      });
      definirModalLocalidadeAberto(false);
      notificar({
        tom: 'sucesso',
        titulo:
          resultado.atualizado || cadastro?.clienteExistenteId
            ? 'Cadastro aprovado e ficha atualizada'
            : 'Cadastro aprovado',
      });
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.status === 400 && e.campos?.localidade_id) {
          definirErroLocalidadeModal(e.campos.localidade_id);
          definirModalLocalidadeAberto(true);
          return;
        }
        if (pegarErrosChecklist(e)) return;
        if (Object.keys(e.campos ?? {}).some(ehErroDeServico)) {
          definirErrosServico(e.campos ?? {});
          definirModalLocalidadeAberto(false);
          notificar({ tom: 'perigo', titulo: 'Complete o serviço.' });
          return;
        }
        if (
          e.codigo === 'gov_invalido' ||
          e.codigo === 'checklist_incompleto' ||
          e.codigo === 'item_reprovado'
        ) {
          definirErroAprovacao(e.message);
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
          definirErroAprovacao(mensagem);
          notificar({ tom: 'perigo', titulo: mensagem });
          return;
        }
        definirErroAprovacao(e.message);
        notificar({ tom: 'perigo', titulo: e.message });
      } else {
        const msg = e instanceof Error ? e.message : 'Erro ao aprovar';
        definirErroAprovacao(msg);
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
    const devolvendoComItens = modalAcao === 'devolver' && reprovadas.length > 0;
    if (!devolvendoComItens && textoAcao.trim().length < 3) {
      notificar({ tom: 'alerta', titulo: 'Informe o motivo' });
      return;
    }
    try {
      if (modalAcao === 'devolver') {
        await aoDevolver(textoAcao.trim(), marcacoesDe(checklistLocal));
        notificar({ tom: 'sucesso', titulo: 'Cadastro devolvido' });
      } else if (modalAcao === 'encerrar') {
        await aoEncerrar(textoAcao.trim());
        notificar({ tom: 'sucesso', titulo: 'Cadastro encerrado' });
      }
      definirModalAcao(null);
      definirTextoAcao('');
    } catch (e) {
      if (e instanceof ErroApi && pegarErrosChecklist(e)) {
        definirModalAcao(null);
        return;
      }
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao processar',
      });
    }
  }

  const aprovados = checklistLocal.filter((i) => i.situacao === 'aprovado').length;
  // a devolutiva repete os motivos das caixas reprovadas: fica só o que não está nelas
  const restoDevolutiva = (cadastro.devolutiva ?? '')
    .split('\n')
    .filter((linha) => linha.trim() && !reprovadas.includes(linha.trim()))
    .join('\n');
  const reprovados = checklistLocal.filter((i) => i.situacao === 'reprovado').length;
  const pendentes = checklistLocal.length - aprovados - reprovados;

  return (
    <div className="@container space-y-5">
      <PainelMarca abas={abas} titulo={titulo} acoes={acoes} lateral={fila} lateralNoTopo={filaNoTopo} filaRecolhivel>
        <CartaoDestaque>
          {voltar}

          {/* quem é, quem mandou e a conta gov.br */}
          <CabecalhoDestaque
            rotulo="Cadastro"
            titulo={cadastro.nome}
            pilulas={
              <>
                {!ocultarSituacao && <Pilula tom={seloSituacao.tom}>{seloSituacao.rotulo}</Pilula>}
                {cadastro.versao > 1 && <Pilula>v{cadastro.versao}</Pilula>}
              </>
            }
            apoio={`${cadastro.cpf} · ${nomeRegiao}${cadastro.localidadeNome ? ` · ${cadastro.localidadeNome}` : ''}`}
            dados={
              <>
                <DadoRotulado
                  rotulo="Enviado por"
                  valor={cadastro.enviadoPorNome}
                  detalhe={formatarDataHoraBr(cadastro.recebidoEm)}
                  avatar={cadastro.enviadoPorNome}
                />
                <DadoRotulado
                  rotulo="Gov.br"
                  valor={`${seloGovNivel.rotulo} · ${seloGovSit.rotulo}`}
                  detalhe={cadastro.temSenhaGov === undefined ? undefined : cadastro.temSenhaGov ? 'Senha informada' : 'Sem senha'}
                />
              </>
            }
          />

          {restoDevolutiva && <AvisoDestaque>{restoDevolutiva}</AvisoDestaque>}
          {erroAprovacao && <AvisoDestaque tom="perigo">{erroAprovacao}</AvisoDestaque>}
          {cadastro.clienteExistenteId && (
            <AvisoDestaque tom="neutro">
              <span className="flex flex-wrap items-center justify-between gap-3">
                Este CPF já é cliente: a aprovação atualiza a ficha
                <Botao variante="fantasma" tamanho="sm" icone="arrow-right" onClick={() => irPara(`/clientes/${cadastro.clienteExistenteId}`)}>
                  Abrir ficha
                </Botao>
              </span>
            </AvisoDestaque>
          )}

          {/* conferência guiada: um item por vez, o documento ao lado dos campos; por último o serviço */}
          <ConferenciaGuiada
            key={cadastro.id}
            cadastro={cadastro}
            itens={checklistLocal}
            aoMudar={(itens) => {
              definirChecklistLocal(itens);
              definirErrosChecklist({});
            }}
            erros={errosChecklist}
            desabilitado={!podeEditar || processando}
            origemAcervo={{ tipo: 'cadastro', id: cadastro.id }}
            rotuloFinal="Serviço"
            final={
              <>
                <section className="space-y-2">
                {semCampos ? (
                <p className="text-sm font-medium text-texto">{moduloPedido === 'judicial' ? 'Judicial' : 'Recursos'}</p>
              ) : (
                <CamposServico
                  valor={servico}
                  aoMudar={definirServico}
                  erros={errosServico}
                  aoLimparErros={(chaves) =>
                    definirErrosServico((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !chaves.includes(k))))
                  }
                  desabilitado={!podeEditar || processando}
                  setorSomenteLeitura
                />
              )}
                </section>
                <details className="group rounded-2xl border border-borda">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-sm font-semibold">
                    Dados do cadastro
                    <Icone nome="chevron-down" tamanho={16} className="text-texto-suave transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-borda p-4">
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
                  </div>
                </details>
              {anteriores.length > 0 && (
                <details className="group rounded-2xl border border-borda">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-sm font-semibold">
                    Versões anteriores
                    <span className="rounded-full bg-superficie-elevada px-2 py-0.5 text-xs tabular-nums">{anteriores.length}</span>
                  </summary>
                  <div className="space-y-2.5 border-t border-borda p-3">
                  {anteriores.map((ant) => {
                    const sit =
                      ESTILO_SITUACAO_CADASTRO_APP[
                        ant.situacao as SituacaoCadastroApp
                      ] ?? {
                        rotulo: ant.situacao,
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
                            <Selo tom={sit.tom}>{sit.rotulo}</Selo>
                          </div>
                          {ant.analisadoEm && (
                            <span className="text-xs text-texto-suave tabular-nums">
                              {formatarDataHoraBr(ant.analisadoEm)}
                            </span>
                          )}
                        </div>
                        {ant.devolutiva && (
                          <p className="whitespace-pre-line text-sm text-texto">{ant.devolutiva}</p>
                        )}
                      </div>
                    );
                  })}
                  </div>
                </details>
              )}
              </>
            }
          />

          {/* placar da conferência e a decisão */}
          <BarraDecisao
            placar={[
              { rotulo: 'Aprovados', valor: `${aprovados}/${checklistLocal.length}` },
              ...(reprovados > 0 ? [{ rotulo: 'Reprovados', valor: reprovados }] : []),
              ...(podeEditar && pendentes > 0 ? [{ rotulo: 'Pendentes', valor: pendentes }] : []),
              ...(!podeEditar && cadastro.analisadoPorNome
                ? [
                    {
                      rotulo: 'Analisado por',
                      valor: cadastro.analisadoPorNome,
                      detalhe: cadastro.analisadoEm ? formatarDataHoraBr(cadastro.analisadoEm) : undefined,
                    },
                  ]
                : []),
            ]}
          >
            {podeEditar && (
              <>
                <MenuAcoes
                  className="[&>button]:h-11 [&>button]:w-11"
                  desabilitado={processando}
                  itens={[
                    {
                      id: 'encerrar',
                      rotulo: 'Encerrar',
                      icone: 'x',
                      tom: 'perigo',
                      aoClicar: () => {
                        definirTextoAcao('');
                        definirModalAcao('encerrar');
                      },
                    },
                  ]}
                />
                {acao === 'devolver' && (
                  <Botao
                    variante="primaria"
                    tamanho="lg"
                    className="px-7 shadow-md"
                    icone="rotate-ccw"
                    disabled={processando || reprovadoSemMotivo}
                    onClick={() => {
                      definirTextoAcao('');
                      definirModalAcao('devolver');
                    }}
                  >
                    Devolver
                  </Botao>
                )}
                {acao === 'aprovar' && (
                  <Botao
                    variante="primaria"
                    tamanho="lg"
                    className="px-7 shadow-md"
                    icone="check"
                    carregando={processando}
                    disabled={processando}
                    onClick={() => void executarAprovar()}
                  >
                    Aprovar
                  </Botao>
                )}
              </>
            )}
          </BarraDecisao>
        </CartaoDestaque>
      </PainelMarca>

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
        {modalAcao === 'devolver' && reprovadas.length > 0 && (
          <ul className="mb-3 space-y-1 rounded-padrao border border-perigo/30 bg-perigo-suave/40 px-3 py-2 text-sm text-texto">
            {reprovadas.map((linha) => (
              <li key={linha}>{linha}</li>
            ))}
          </ul>
        )}
        <AreaTexto
          id="motivo-acao-app"
          rotulo={
            modalAcao === 'devolver'
              ? reprovadas.length > 0
                ? 'Observação'
                : 'O que precisa ser corrigido'
              : 'Motivo do encerramento'
          }
          obrigatorio={modalAcao !== 'devolver' || reprovadas.length === 0}
          linhas={4}
          valor={textoAcao}
          aoMudar={definirTextoAcao}
          placeholder={
            modalAcao === 'devolver'
              ? 'Descreva o ajuste necessário'
              : 'Descreva o motivo'
          }
        />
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
