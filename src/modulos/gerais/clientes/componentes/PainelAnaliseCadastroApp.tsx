import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaTexto,
  Botao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  ListaDados,
  Modal,
  ModeloFicha,
  PassosFila,
  Retrato,
  type NavegacaoFila,
  Selo,
  useAviso,
  Mensagem,
  Bloco,
} from '../../../../design-system';
import type { DadoLista, TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  ESTILO_SITUACAO_CADASTRO_APP,
  formatarDataHoraBr,
  formatarDataIsoBr,
  pastaRepeteCliente,
  rotuloSetorPedido,
} from '../servicos/codigosClientes';
import type {
  CadastroApp,
  ItemChecklistApp,
  MarcacaoChecklist,
  SituacaoCadastroApp,
  RgpServico,
  NovoServicoCliente,
} from '../tipos';
import { linhasReprovadas, marcacoesDe } from '../servicos/marcacoesChecklist';
import { gravarFotoEnquadrada } from '../servicos/gravarFotoEnquadrada';
import { aplicarRascunho, apagarRascunho, guardarRascunho, lerRascunho, type FotoEnquadrada } from '../servicos/rascunhoConferencia';
import { useFotoCliente } from '../servicos/useFotoCliente';
import { ConferenciaGuiada, vaiParaCadastro } from './ConferenciaGuiada';
import { camposDoItem, linhasCampo, rotuloCampo, valorCampo } from '../servicos/camposConferencia';

/** os dados do cadastro que a etapa final mostra, quando nenhuma etapa os confere */
const RESTO_DO_CADASTRO = ['rg', 'nascimento', 'sexo', 'estadoCivil', 'naturalidade', 'nomeMae', 'nomePai', 'escolaridade', 'telefone', 'email', 'endereco'];
import type { PortariaDefeso } from '../../../../nucleo/tipos';
import {
  ROTULO_SITUACAO_RGP,
  ROTULO_TIPO_CLIENTE,
  ROTULO_TIPO_RGP,
  rotuloPortaria,
  type SituacaoRgp,
  type TipoRgp,
} from '../../../verticais/defeso/servicos/codigosDefeso';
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
  rotuloVoltar?: string;
  aoAprovar: (opcoes: {
    checklist: MarcacaoChecklist[];
    localidadeId?: string;
    localidadeNova?: string;
    rgp?: RgpServico;
    servico?: NovoServicoCliente;
  }) => Promise<{ clienteId: string; atualizado?: boolean }>;
  aoDevolver: (texto: string, checklist: MarcacaoChecklist[]) => Promise<{ situacao: string }>;
  aoEncerrar: (texto: string) => Promise<{ situacao: string }>;
  /** posição na fila e os passos anterior / próximo */
  navegacao?: NavegacaoFila;
  /** a fila está filtrada numa situação só: o título já diz qual */
  ocultarSituacao?: boolean;
}

export function PainelAnaliseCadastroApp({
  cadastro,
  carregando,
  erro,
  aoTentarNovamente,
  processando: processandoCadastro,
  aoVoltar,
  rotuloVoltar = 'Validação',
  aoAprovar,
  aoDevolver,
  aoEncerrar,
  navegacao,
  ocultarSituacao,
}: PropriedadesPainelAnaliseCadastroApp) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [checklistLocal, definirChecklistLocal] = useState<ItemChecklistApp[]>(
    () => cadastro?.checklist ?? [],
  );
  const pessoaId = useUsuarioAtual()?.pessoaId ?? '';
  const [fotoEnquadrada, definirFotoEnquadrada] = useState<FotoEnquadrada | null>(null);
  const [gravandoFoto, definirGravandoFoto] = useState(false);
  /** o enquadre já gravado: aprovar de novo depois de um erro não envia outra vez */
  const fotoGravada = useRef('');
  const processando = processandoCadastro || gravandoFoto;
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
  // Judicial e Recursos vêm do produto do closer: não têm campos a completar
  const moduloPedido = cadastro?.servico?.modulo;

  const [modalAcao, definirModalAcao] = useState<
    null | 'devolver' | 'encerrar'
  >(null);
  const [textoAcao, definirTextoAcao] = useState('');

  useEffect(() => {
    // a conferência em andamento volta como estava; a já analisada mostra o que foi gravado
    const rascunho = cadastro?.situacao === 'em_analise' ? lerRascunho(pessoaId, cadastro.id, cadastro.versao) : null;
    definirChecklistLocal(aplicarRascunho(cadastro?.checklist ?? [], rascunho));
    definirFotoEnquadrada(rascunho?.foto ?? null);
    definirErrosChecklist({});
    definirErroAprovacao(null);
    definirModalLocalidadeAberto(false);
    definirLocalidadeIdEscolhida(cadastro?.localidadeId);
    definirLocalidadeNovaEscolhida(undefined);
    definirErroLocalidadeModal(undefined);
  }, [pessoaId, cadastro?.id, cadastro?.situacao, cadastro?.checklist, cadastro?.localidadeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const foto = useFotoCliente(cadastro ? { tipo: 'cadastro', id: cadastro.id } : undefined, 0);
  const [pedidoFoto, definirPedidoFoto] = useState(0);
  const passos = navegacao && navegacao.total > 1 && <PassosFila navegacao={navegacao} />;

  const nomeRegiao = useMemo(() => {
    if (!cadastro) return '';
    return (
      cadastro.regiaoNome ||
      config.unidades.find((u) => u.id === cadastro.regiaoId)?.nome ||
      cadastro.regiaoId
    );
  }, [config.unidades, cadastro]);


  if (carregando || erro || !cadastro) {
    return (
      <ModeloFicha titulo={cadastro?.nome ?? ''} aoVoltar={aoVoltar} rotuloVoltar={rotuloVoltar} seletores={passos}>
        {carregando ? (
          <EstadoCarregando variante="ficha" />
        ) : erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={aoTentarNovamente} />
        ) : (
          <EstadoVazio icone="file" titulo="Cadastro não encontrado" />
        )}
      </ModeloFicha>
    );
  }

  const podeEditar = cadastro.situacao === 'em_analise';
  const seloSituacao =
    ESTILO_SITUACAO_CADASTRO_APP[cadastro.situacao] ??
    ESTILO_SITUACAO_CADASTRO_APP.em_analise;
  // das versões anteriores, na etapa Cadastro só fica o que não é de uma etapa (as reprovações vão para a etapa que originou)
  const anteriores = (cadastro.anteriores ?? [])
    .map((a) => {
      const daEtapa = new Set(
        (a.reprovados ?? []).flatMap((r) => {
          const rotulo = checklistLocal.find((i) => i.id === r.id)?.rotulo;
          return rotulo ? [`${rotulo}: ${r.motivo}`.trim()] : [];
        }),
      );
      const resto = (a.devolutiva ?? '').split('\n').filter((l) => l.trim() && !daEtapa.has(l.trim())).join('\n');
      return { ...a, devolutiva: resto };
    })
    .filter((a) => a.devolutiva);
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
    const chaveFoto = `${cadastro!.id}${JSON.stringify([fotoEnquadrada?.caminho, fotoEnquadrada?.passos.at(-1)])}`;
    if (fotoEnquadrada && fotoGravada.current !== chaveFoto) {
      definirGravandoFoto(true);
      try {
        await gravarFotoEnquadrada(cadastro!.id, fotoEnquadrada);
        fotoGravada.current = chaveFoto;
      } catch (e) {
        const motivo = e instanceof ErroApi ? e.message : 'O servidor de arquivos não respondeu.';
        definirErroAprovacao(`Cadastro não aprovado: a foto 3x4 não foi gravada. ${motivo}`);
        notificar({ tom: 'perigo', titulo: 'A foto 3x4 não foi gravada' });
        return;
      } finally {
        definirGravandoFoto(false);
      }
    }
    try {
      // o serviço não se preenche aqui: segue o que veio pedido (do APP, da base, da ficha ou do closer)
      const resultado = await aoAprovar({
        ...opcoes,
        checklist: marcacoesDe(checklistLocal),
      });
      apagarRascunho(pessoaId, cadastro!.id, cadastro!.versao);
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
      apagarRascunho(pessoaId, cadastro!.id, cadastro!.versao);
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

  // a devolutiva repete os motivos das caixas reprovadas: fica só o que não está nelas
  const restoDevolutiva = (cadastro.devolutiva ?? '')
    .split('\n')
    .filter((linha) => linha.trim() && !reprovadas.includes(linha.trim()))
    .join('\n');
  // o que o cabeçalho (nome, CPF, região, localidade) e as etapas sem documento já mostram não se repete no fim
  const jaMostrados = new Set(['nome', 'cpf', 'localidade', ...checklistLocal.filter((i) => i.documentos.length === 0).flatMap((i) => camposDoItem(i))]);
  const restoDoCadastro = RESTO_DO_CADASTRO.filter((c) => !jaMostrados.has(c) && valorCampo(cadastro, c));

  return (
    <>
      <ModeloFicha
        titulo={cadastro.nome}
        foto={<Retrato enderecos={foto} nome={cadastro.nome} aoAbrir={() => definirPedidoFoto((n) => n + 1)} />}
        aoVoltar={aoVoltar}
        rotuloVoltar={rotuloVoltar}
        seletores={passos}
        selos={
          <>
            {!ocultarSituacao && <Selo tom={seloSituacao.tom}>{seloSituacao.rotulo}</Selo>}
            {cadastro.versao > 1 && <Selo tom="neutro">Versão {cadastro.versao}</Selo>}
          </>
        }
        dados={[
          { rotulo: 'CPF', valor: cadastro.cpf },
          { rotulo: config.escritorio.rotulos.unidade ?? 'Região', valor: nomeRegiao },
          { rotulo: 'Localidade', valor: cadastro.localidadeNome },
          { rotulo: 'Enviado por', valor: cadastro.enviadoPorNome },
          { rotulo: 'Recebido em', valor: formatarDataHoraBr(cadastro.recebidoEm) },
          { rotulo: 'Analisado por', valor: podeEditar ? null : cadastro.analisadoPorNome },
          { rotulo: 'Analisado em', valor: podeEditar || !cadastro.analisadoEm ? null : formatarDataHoraBr(cadastro.analisadoEm) },
        ]}
      >
          {restoDevolutiva && <Mensagem>{restoDevolutiva}</Mensagem>}
          {erroAprovacao && <Mensagem tom="perigo">{erroAprovacao}</Mensagem>}
          {podeEditar && cadastro.clienteExistenteId && (
            <Mensagem tom="neutro">
              <span className="flex flex-wrap items-center justify-between gap-3">
                Este CPF já é cliente: a aprovação atualiza a ficha
                <Botao variante="fantasma" tamanho="sm" icone="arrow-right" onClick={() => irPara(`/clientes/${cadastro.clienteExistenteId}`, { origem: 'Validação' })}>
                  Abrir ficha
                </Botao>
              </span>
            </Mensagem>
          )}

          {/* conferência guiada: um item por vez, o documento ao lado dos campos; por último o serviço */}
          <ConferenciaGuiada
            key={cadastro.id}
            cadastro={cadastro}
            itens={checklistLocal}
            aoMudar={(itens) => {
              definirChecklistLocal(itens);
              guardarRascunho(pessoaId, cadastro.id, cadastro.versao, itens, fotoEnquadrada);
              definirErrosChecklist({});
            }}
            erros={errosChecklist}
            desabilitado={!podeEditar || processando}
            origemAcervo={{ tipo: 'cadastro', id: cadastro.id }}
            enquadre={{
              foto: fotoEnquadrada,
              aoMudar:
                podeEditar && !processando
                  ? (f) => {
                      definirFotoEnquadrada(f);
                      guardarRascunho(pessoaId, cadastro.id, cadastro.versao, checklistLocal, f);
                    }
                  : undefined,
            }}
            pedidoFoto={pedidoFoto}
            dadosDoCadastro={restoDoCadastro}
            acoes={
              podeEditar ? (
                <>
                  <Botao
                    variante="secundaria"
                    icone="archive"
                    disabled={processando}
                    onClick={() => {
                      definirTextoAcao('');
                      definirModalAcao('encerrar');
                    }}
                  >
                    Encerrar
                  </Botao>
                  {acao === 'devolver' && (
                    <Botao
                      variante="primaria"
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
                    <Botao variante="primaria" icone="check" carregando={processando} disabled={processando} onClick={() => void executarAprovar()}>
                      Aprovar
                    </Botao>
                  )}
                </>
              ) : (
                cadastro.clienteExistenteId && (
                  <Botao variante="secundaria" icone="arrow-right" onClick={() => irPara(`/clientes/${cadastro.clienteExistenteId}`, { origem: 'Validação' })}>
                    Abrir ficha
                  </Botao>
                )
              )
            }
          >
            <div className="space-y-2 px-3">
              <p className="text-xs text-texto-suave">Serviço pedido</p>
              <ListaDados
                dados={[
                  { rotulo: 'Setor', valor: rotuloSetorPedido(moduloPedido) },
                  ...(cadastro.servico?.modulo === 'defeso' ? dadosServicoDefeso(cadastro.servico, config.defeso.portarias) : []),
                  ...(cadastro.pastaFinal && !pastaRepeteCliente(cadastro.pastaFinal, cadastro.nome, cadastro.cpf)
                    ? [{ rotulo: 'Pasta', valor: cadastro.pastaFinal }]
                    : []),
                ]}
              />
            </div>
            {/* sem item que confira o cadastro, os dados dele ficam aqui; com ele, dentro do item */}
            {!checklistLocal.some(vaiParaCadastro) && restoDoCadastro.length > 0 && (
              <div className="space-y-2 px-3">
                <p className="text-xs text-texto-suave">Cadastro</p>
                <ListaDados dados={restoDoCadastro.map((c) => ({ rotulo: rotuloCampo(c), valor: ['telefone', 'endereco'].includes(c) ? linhasCampo(cadastro, c) : valorCampo(cadastro, c) }))} />
              </div>
            )}
              {anteriores.length > 0 && (
                <Bloco como="details" disposicao="livre" className="group">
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
                      <Bloco key={`v-${ant.versao}`}
                        disposicao="pilha" suave
>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Selo tom="neutro">Versão {ant.versao}</Selo>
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
                      </Bloco>
                    );
                  })}
                  </div>
                </Bloco>
              )}
          </ConferenciaGuiada>
      </ModeloFicha>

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
          <Mensagem tom="perigo" role="status" className="mb-3">
            <ul className="space-y-1">
              {reprovadas.map((linha) => (
                <li key={linha}>{linha}</li>
              ))}
            </ul>
          </Mensagem>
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
    </>
  );
}

/** o serviço do Defeso como chegou do APP (ou da entrada): só leitura */
function dadosServicoDefeso(servico: Extract<NovoServicoCliente, { modulo: 'defeso' }>, portarias: PortariaDefeso[]): DadoLista[] {
  const portaria = portarias.find((p) => p.id === servico.portaria);
  const situacao = servico.rgp?.situacao as SituacaoRgp | undefined;
  const rgp = [
    situacao ? ROTULO_SITUACAO_RGP[situacao] ?? situacao : '',
    servico.rgp?.tipo ? ROTULO_TIPO_RGP[servico.rgp.tipo as TipoRgp] ?? servico.rgp.tipo : '',
    servico.rgp?.data ? formatarDataIsoBr(servico.rgp.data) : '',
  ].filter(Boolean).join(' · ');
  return [
    { rotulo: 'Classificação', valor: ROTULO_TIPO_CLIENTE[servico.tipo_cliente] },
    { rotulo: 'Portaria', valor: portaria ? rotuloPortaria(portaria) : servico.portaria },
    { rotulo: '1º recebimento', valor: servico.primeiro_recebimento },
    { rotulo: 'RGP', valor: rgp },
  ];
}
