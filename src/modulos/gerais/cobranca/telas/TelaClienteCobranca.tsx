import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alternador,
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  converterMoedaBrl,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  Kpi,
  Modal,
  Selecao,
  Selo,
  useAviso,
  GradeKpis,
  Bloco,
  BotaoLink,
} from '../../../../design-system';
import type { ColunaTabela, TomSemantico } from '../../../../design-system';
import { ModalGerarBoletos, type TituloAGerar } from '../componentes/ModalGerarBoletos';
import { ModalServicoAnterior } from '../componentes/ModalServicoAnterior';
import { ModalVencimentoBoleto } from '../componentes/ModalVencimentoBoleto';
import { CartaoImportacoes } from '../componentes/CartaoImportacoes';
import { ServicosDaFicha } from '../componentes/ServicosDaFicha';
import { grupoDa, ROTULO_RESTRICAO, type Restricao, type TipoRestricao } from '../servicos/restricoes';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  ROTULO_FORMA,
  ROTULO_ITEM_TITULO,
  ROTULO_MEIO,
  ROTULO_PARTE_TITULO,
  servicoCobrancaApi,
  type FichaCobranca,
  type MeioContato,
  type ParteTitulo,
  type ServicoCobranca,
  type SituacaoTitulo,
  type TipoItemTitulo,
  type TituloCobranca,
  ROTULO_ORIGEM_RECEBIMENTO,
  type Recebimento,
} from '../servicos/servicoCobrancaApi';

const SITUACAO_TITULO: Record<SituacaoTitulo, { rotulo: string; tom: TomSemantico }> = {
  aguardando: { rotulo: 'Aguardando', tom: 'neutro' },
  a_vencer: { rotulo: 'A vencer', tom: 'alerta' },
  atrasada: { rotulo: 'Atrasada', tom: 'perigo' },
  paga: { rotulo: 'Paga', tom: 'sucesso' },
  renegociada: { rotulo: 'Em acordo', tom: 'info' },
};

const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const somarDias = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;
const moeda = (v: number | null) => (v === null ? '—' : formatarMoedaBrl(v));
/** a parte do título em que cada item entra (o desconto sai dos honorários) */
const PARTE_DO_ITEM: Record<TipoItemTitulo, ParteTitulo> = { taxa: 'taxa', adicional: 'adicional', encargos: 'encargos', desconto: 'honorarios' };
const PARTES: ParteTitulo[] = ['honorarios', 'taxa', 'adicional', 'encargos'];
/** o que a pessoa muda no título: o dia recebido (requerimento do Defeso), o vencimento (título livre) e os honorários */
const paraAjuste = (t: TituloCobranca) => ({
  recebidoEm: t.recebidoEm ?? '',
  vencimento: t.vencimento ?? '',
  valor: t.valor === null ? '' : formatarMoedaBrl(t.valor),
});
/** o que está em andamento na parcela; encerrada não aparece */
const restricoesDe = (lista: Restricao[], tituloId: string) => lista.filter((r) => r.tituloId === tituloId && grupoDa(r.etapa) !== 'encerradas');
const NA_PARCELA: Record<TipoRestricao, string> = { negativacao: 'Negativada', protesto: 'Protestada' };
const situacaoRestricao = (r: Restricao) =>
  r.etapa === 'a_aprovar'
    ? `${ROTULO_RESTRICAO[r.tipo]} em aprovação`
    : r.etapa === 'a_registrar'
      ? `${ROTULO_RESTRICAO[r.tipo]} em andamento`
      : r.etapa === 'a_retirar'
        ? `Retirar ${ROTULO_RESTRICAO[r.tipo].toLowerCase()}${r.retirarAte ? ` até ${formatarDataBr(r.retirarAte)}` : ''}`
        : NA_PARCELA[r.tipo];
const ITEM_VAZIO = { tipo: 'taxa' as TipoItemTitulo, descricao: '', valor: '' };

/** O que o cliente deve em todos os módulos: receber, negociar e registrar o contato. */
/** automático ou manual, quem registrou, a conta e o crédito previsto */
function DetalheRecebimento({ recebimento: g, conta }: { recebimento: Recebimento; conta?: string }) {
  const partes = [
    g.origem === 'manual' && g.registradoPor ? `Manual, registrado por ${g.registradoPor}` : g.origem && ROTULO_ORIGEM_RECEBIMENTO[g.origem],
    conta,
    g.creditoEm && `Crédito previsto para ${formatarDataBr(g.creditoEm)}`,
  ].filter(Boolean);
  return partes.length ? <span className="block text-xs text-texto-suave">{partes.join(' · ')}</span> : null;
}

export default function TelaClienteCobranca() {
  const { irPara } = useNavegacao();
  const { clienteId } = useParametrosRota();
  const { notificar } = useAviso();
  const [ficha, definirFicha] = useState<FichaCobranca | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [selecionados, definirSelecionados] = useState<string[]>([]);
  const [tituloAberto, definirTituloAberto] = useState<TituloCobranca | null>(null);
  const [modal, definirModal] = useState<'acordo' | 'contato' | 'titulo' | null>(null);
  const [gerar, definirGerar] = useState<TituloAGerar[] | null>(null);
  const [vencimento, definirVencimento] = useState<{ id: string; vencimento: string } | null>(null);
  // o diálogo de serviço: sem serviço, é um novo
  const [servico, definirServico] = useState<{ servico: ServicoCobranca | null } | null>(null);
  const [excluirServico, definirExcluirServico] = useState<ServicoCobranca | null>(null);
  const [cancelarAcordo, definirCancelarAcordo] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [erros, definirErros] = useState<Record<string, string>>({});
  // formulários
  const [receber, definirReceber] = useState({ valor: '', pagoEm: hojeIso(), forma: 'pix', conta: '', acima: false });
  const [ajuste, definirAjuste] = useState({ recebidoEm: '', vencimento: '', valor: '' });
  const [avulso, definirAvulso] = useState({ descricao: '', valor: '', vencimento: hojeIso() });
  const [restricao, definirRestricao] = useState<{ tipo: TipoRestricao; motivo: string } | null>(null);
  const [item, definirItem] = useState<typeof ITEM_VAZIO | null>(null);
  const [acordo, definirAcordo] = useState({ valor: '', parcelas: '1', primeiroVencimento: somarDias(hojeIso(), 30), observacao: '' });
  const [contato, definirContato] = useState({ data: hojeIso(), meio: 'whatsapp' as MeioContato, resumo: '', promessaEm: '', promessaValor: '' });

  const carregar = useCallback(async () => {
    if (!clienteId) return;
    definirErro(null);
    try {
      definirFicha(await servicoCobrancaApi.obterFicha(clienteId));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [clienteId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function executar(acao: () => Promise<FichaCobranca>, mensagem: string, aoConcluir?: () => void) {
    definirSalvando(true);
    definirErros({});
    try {
      definirFicha(await acao());
      notificar({ tom: 'sucesso', titulo: mensagem });
      aoConcluir?.();
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  const titulosAbertos = useMemo(
    () => (ficha?.titulos ?? []).filter((t) => !t.acordoId && (t.saldo ?? 0) > 0),
    [ficha],
  );
  const devidoSelecionado = titulosAbertos
    .filter((t) => selecionados.includes(t.id))
    .reduce((s, t) => s + (t.saldo ?? 0), 0);

  /** a conta de cada forma vem da Configuração do Financeiro; com uma conta só, é ela */
  const contaDaForma = (forma: string) => {
    const contas = ficha?.contas ?? [];
    const id = contas.length === 1 ? contas[0].id : ficha?.contaPorForma[forma];
    return contas.some((c) => c.id === id) ? id! : '';
  };

  const colunas = useMemo<ColunaTabela<TituloCobranca>[]>(
    () => [
      {
        id: 'titulo',
        cabecalho: 'Título',
        renderizar: (t) => (
          <span className="font-medium text-texto">{t.descricao}</span>
        ),
      },
      {
        id: 'vencimento',
        cabecalho: 'Vencimento',
        renderizar: (t) =>
          t.vencimento || !t.vencimentoEsperado ? (
            <span className="tabular-nums">{t.vencimento ? formatarDataBr(t.vencimento) : '—'}</span>
          ) : (
            <span className="tabular-nums text-texto-suave">Previsto {formatarDataBr(t.vencimentoEsperado)}</span>
          ),
      },
      { id: 'valor', cabecalho: 'Valor', alinhamento: 'direita', renderizar: (t) => <span className="tabular-nums">{moeda(t.principal ?? t.valor)}</span> },
      {
        id: 'encargos',
        cabecalho: 'Multa e juros',
        alinhamento: 'direita',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (t) => <span className="tabular-nums text-texto-suave">{moeda((t.multa ?? 0) + (t.juros ?? 0) || null)}</span>,
      },
      {
        id: 'saldo',
        cabecalho: 'Saldo',
        alinhamento: 'direita',
        renderizar: (t) => (
          <span className={`font-semibold tabular-nums ${t.situacao === 'atrasada' ? 'text-perigo' : 'text-texto'}`}>
            {t.acordoId ? '—' : moeda(t.saldo)}
          </span>
        ),
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        alinhamento: 'direita',
        renderizar: (t) => (
          <span className="inline-flex flex-wrap justify-end gap-1">
            {restricoesDe(ficha?.restricoes ?? [], t.id).map((r) => (
              <Selo key={r.id} tom={r.etapa === 'a_retirar' ? 'perigo' : 'neutro'}>
                {situacaoRestricao(r)}
              </Selo>
            ))}
            <Selo tom={SITUACAO_TITULO[t.situacao].tom}>
              {SITUACAO_TITULO[t.situacao].rotulo}
              {t.situacao === 'atrasada' ? ` · ${t.diasAtraso} ${t.diasAtraso === 1 ? 'dia' : 'dias'}` : ''}
            </Selo>
          </span>
        ),
      },
    ],
    [ficha?.restricoes],
  );

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!ficha) return <EstadoCarregando variante="ficha" />;

  const atrasado = ficha.titulos.filter((t) => t.situacao === 'atrasada').reduce((s, t) => s + (t.saldo ?? 0), 0);
  const semBoleto = ficha.titulos.filter((t) => !t.acordoId && !t.boleto && t.aCobrar > 0);
  // antes de vencer o título já pode virar boleto, mas ainda não entra em acordo
  const negociaveis = ficha.podeNegociar ? titulosAbertos : [];
  const selecionaveis = ficha.titulos.filter((t) => (ficha.podeBoleto && semBoleto.includes(t)) || negociaveis.includes(t));
  const aGerar = semBoleto.filter((t) => selecionados.includes(t.id));
  const negociados = negociaveis.filter((t) => selecionados.includes(t.id)).map((t) => t.id);
  const paraGerar = (t: TituloCobranca): TituloAGerar => ({
    tituloId: t.id,
    clienteNome: ficha.cliente.nome,
    descricao: t.descricao,
    valor: t.aCobrar,
    vencimento: t.vencimentoSugerido,
  });
  const tituloAtual = tituloAberto ? ficha.titulos.find((t) => t.id === tituloAberto.id) ?? null : null;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={ficha.cliente.nome}
        trilha={['Início', 'Receber', ficha.cliente.nome]}
        aoVoltar={() => irPara('/cobranca')}
        acoes={
          <Botao variante="secundaria" icone="user" onClick={() => irPara(`/clientes/${ficha.cliente.id}`)}>
            Ficha do cliente
          </Botao>
        }
      />

      <GradeKpis>
        <Kpi rotulo="Deve" valor={formatarMoedaBrl(ficha.deve)} descricao={formatarCpf(ficha.cliente.cpf)} />
        <Kpi rotulo="Atrasado" valor={formatarMoedaBrl(atrasado)} critico={atrasado > 0} />
      </GradeKpis>

      <Cartao>
        <CabecalhoCartao
          titulo="Serviços"
          acoes={
            <div className="flex flex-wrap items-center gap-2">
              {ficha.podeBoleto && semBoleto.length > 0 && (
                <Botao tamanho="sm" icone="plus" disabled={!aGerar.length} onClick={() => definirGerar(aGerar.map(paraGerar))}>
                  {aGerar.length > 1 ? `Gerar ${aGerar.length} boletos` : 'Gerar boleto'}
                </Botao>
              )}
              {ficha.podeNegociar && titulosAbertos.length > 0 && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="handshake"
                  disabled={!negociados.length}
                  onClick={() => {
                    definirAcordo({ valor: formatarMoedaBrl(devidoSelecionado), parcelas: '1', primeiroVencimento: somarDias(hojeIso(), 30), observacao: '' });
                    definirErros({});
                    definirModal('acordo');
                  }}
                >
                  Acordo
                </Botao>
              )}
              {ficha.opcoesServico.length > 0 && (
                <Botao variante="secundaria" tamanho="sm" icone="plus" onClick={() => definirServico({ servico: null })}>
                  Novo serviço
                </Botao>
              )}
              {ficha.podeBaixar && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="plus"
                  onClick={() => {
                    definirAvulso({ descricao: '', valor: '', vencimento: hojeIso() });
                    definirErros({});
                    definirModal('titulo');
                  }}
                >
                  Título avulso
                </Botao>
              )}
            </div>
          }
        />
        <CorpoCartao>
          {ficha.servicos.length === 0 && ficha.titulos.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum serviço</p>
          ) : (
            <ServicosDaFicha
              ficha={ficha}
              colunas={colunas}
              selecionaveis={selecionaveis}
              selecionados={selecionados}
              aoMudarSelecao={definirSelecionados}
              aoAbrirTitulo={(t) => {
                definirReceber({ valor: t.saldo ? formatarMoedaBrl(t.saldo) : '', pagoEm: hojeIso(), forma: 'pix', conta: contaDaForma('pix'), acima: false });
                definirAjuste(paraAjuste(t));
                definirErros({});
                definirItem(null);
                definirRestricao(null);
                definirTituloAberto(t);
              }}
              aoIncluirParcelas={(servico) => definirServico({ servico })}
              aoExcluirServico={definirExcluirServico}
            />
          )}
        </CorpoCartao>
      </Cartao>

      {ficha.importacoes.length > 0 && <CartaoImportacoes ficha={ficha} aoMudar={definirFicha} />}

      <CartaoPagador ficha={ficha} aoMudar={definirFicha} />

      {ficha.acordos.length > 0 && (
        <Cartao>
          <CabecalhoCartao titulo="Acordos" />
          <CorpoCartao>
            <ul className="space-y-2">
              {ficha.acordos.map((a) => (
                <Bloco key={a.id} como="li" disposicao="linha" inativo={a.situacao === 'cancelado'} className="flex-wrap">
                  <div className="space-y-0.5">
                    <p className="font-medium text-texto">
                      {formatarMoedaBrl(a.valor)} em {a.parcelas}x · 1º vencimento {formatarDataBr(a.primeiroVencimento)}
                    </p>
                    <p className="text-xs text-texto-suave">
                      Devia {formatarMoedaBrl(a.devido)} · {formatarDataBr(a.criadoEm)}
                      {a.criadoPor ? ` · ${a.criadoPor}` : ''}
                      {a.observacao ? ` · ${a.observacao}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.situacao === 'cancelado' && (
                      <Selo tom="neutro">
                        Cancelado
                      </Selo>
                    )}
                    {a.podeCancelar && (
                      <Botao variante="secundaria" tamanho="sm" onClick={() => definirCancelarAcordo(a.id)}>
                        Cancelar acordo
                      </Botao>
                    )}
                  </div>
                </Bloco>
              ))}
            </ul>
          </CorpoCartao>
        </Cartao>
      )}

      <Cartao>
        <CabecalhoCartao
          titulo="Contatos"
          acoes={
            ficha.podeContato ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                onClick={() => {
                  definirContato({ data: hojeIso(), meio: 'whatsapp', resumo: '', promessaEm: '', promessaValor: '' });
                  definirErros({});
                  definirModal('contato');
                }}
              >
                Contato
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {ficha.contatos.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum contato</p>
          ) : (
            <ul className="space-y-2">
              {ficha.contatos.map((k) => (
                <Bloco key={k.id} como="li" disposicao="pilha">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-texto-suave">
                    <span className="font-medium text-texto">{ROTULO_MEIO[k.meio]}</span>
                    <span className="tabular-nums">
                      {formatarDataBr(k.data)}
                      {k.autor ? ` · ${k.autor}` : ''}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-sm text-texto-suave">{k.resumo}</p>
                  {k.promessaEm && (
                    <p className="text-xs font-medium text-texto">
                      Promessa: {k.promessaValor ? `${formatarMoedaBrl(k.promessaValor)} em ` : ''}
                      {formatarDataBr(k.promessaEm)}
                    </p>
                  )}
                </Bloco>
              ))}
            </ul>
          )}
        </CorpoCartao>
      </Cartao>

      {/* título: recebimentos e receber */}
      <Modal
        aberto={Boolean(tituloAtual)}
        aoFechar={() => definirTituloAberto(null)}
        titulo={tituloAtual?.descricao ?? 'Título'}
        tamanho="md"
        rodape={
          tituloAtual && ficha.podeBaixar && !tituloAtual.acordoId ? (
            <>
              {tituloAtual.livre && !tituloAtual.boleto && tituloAtual.recebimentos.length === 0 && (
                <Botao
                  variante="perigo"
                  icone="trash"
                  disabled={salvando}
                  onClick={() => void executar(() => servicoCobrancaApi.excluirTitulo(tituloAtual.id), 'Título excluído', () => definirTituloAberto(null))}
                >
                  Excluir
                </Botao>
              )}
              {(tituloAtual.saldo ?? 0) > 0 && (
                <Botao
                  icone="check"
                  carregando={salvando}
                  onClick={() =>
                    void executar(
                      () =>
                        servicoCobrancaApi.registrarRecebimento(tituloAtual.id, {
                          valor: converterMoedaBrl(receber.valor),
                          pagoEm: receber.pagoEm,
                          forma: receber.forma,
                          ...(ficha.contas.length ? { conta: receber.conta } : {}),
                          acimaDoSaldo: receber.acima,
                        }),
                      'Pagamento registrado',
                    )
                  }
                >
                  Registrar pagamento
                </Botao>
              )}
            </>
          ) : undefined
        }
      >
        {tituloAtual && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-xs text-texto-suave">Total</p>
                <p className="tabular-nums">{moeda(tituloAtual.total)}</p>
              </div>
              <div>
                <p className="text-xs text-texto-suave">Pago</p>
                <p className="tabular-nums">{moeda(tituloAtual.pago)}</p>
              </div>
              <div>
                <p className="text-xs text-texto-suave">Saldo</p>
                <p className="font-semibold tabular-nums">{tituloAtual.acordoId ? '—' : moeda(tituloAtual.saldo)}</p>
              </div>
            </div>
            {ficha.podeBaixar && !tituloAtual.acordoId && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                {tituloAtual.modulo === 'defeso' && !tituloAtual.livre && (
                  <Campo
                    rotulo="Recebido em"
                    tipo="data"
                    max={hojeIso()}
                    valor={ajuste.recebidoEm}
                    aoMudar={(v) => definirAjuste((x) => ({ ...x, recebidoEm: v }))}
                    erro={erros.recebido_em}
                  />
                )}
                {tituloAtual.livre && (
                  <Campo
                    rotulo="Vencimento"
                    tipo="data"
                    valor={ajuste.vencimento}
                    aoMudar={(v) => definirAjuste((x) => ({ ...x, vencimento: v }))}
                    erro={erros.vencimento}
                  />
                )}
                <Campo
                  rotulo="Honorários"
                  tipo="moeda"
                  placeholder="A definir"
                  valor={ajuste.valor}
                  aoMudar={(v) => definirAjuste((x) => ({ ...x, valor: v }))}
                  erro={erros.valor}
                />
                <Botao
                  variante="secundaria"
                  carregando={salvando}
                  disabled={JSON.stringify(ajuste) === JSON.stringify(paraAjuste(tituloAtual))}
                  onClick={() =>
                    void executar(
                      () =>
                        servicoCobrancaApi.salvarTitulo(tituloAtual.id, {
                          valor: ajuste.valor.trim() ? converterMoedaBrl(ajuste.valor) : null,
                          ...(tituloAtual.livre ? { vencimento: ajuste.vencimento } : tituloAtual.modulo === 'defeso' ? { recebidoEm: ajuste.recebidoEm } : {}),
                        }),
                      'Título salvo',
                    )
                  }
                >
                  Salvar
                </Botao>
              </div>
            )}
            <ComposicaoTitulo
              titulo={tituloAtual}
              podeEditar={ficha.podeBaixar && !tituloAtual.acordoId}
              salvando={salvando}
              aoExcluir={(id) => void executar(() => servicoCobrancaApi.excluirItem(tituloAtual.id, id), 'Item excluído')}
              aoNovo={() => {
                definirErros({});
                definirItem({ ...ITEM_VAZIO });
              }}
            />
            {item && (
              <Bloco disposicao="pilha">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[10rem_1fr_9rem]">
                  <Selecao
                    rotulo="Tipo"
                    obrigatorio
                    valor={item.tipo}
                    aoMudar={(v) => definirItem((x) => x && { ...x, tipo: v as TipoItemTitulo })}
                    opcoes={Object.entries(ROTULO_ITEM_TITULO).map(([valor, rotulo]) => ({ valor, rotulo }))}
                    erro={erros.tipo}
                  />
                  <Campo rotulo="Descrição" obrigatorio valor={item.descricao} aoMudar={(v) => definirItem((x) => x && { ...x, descricao: v })} erro={erros.descricao} />
                  <Campo rotulo="Valor" tipo="moeda" obrigatorio valor={item.valor} aoMudar={(v) => definirItem((x) => x && { ...x, valor: v })} erro={erros.valor} />
                </div>
                <div className="flex justify-end gap-2">
                  <Botao variante="secundaria" tamanho="sm" onClick={() => definirItem(null)}>
                    Cancelar
                  </Botao>
                  <Botao
                    tamanho="sm"
                    icone="check"
                    carregando={salvando}
                    onClick={() =>
                      void executar(
                        () =>
                          servicoCobrancaApi.incluirItem(tituloAtual.id, {
                            tipo: item.tipo,
                            descricao: item.descricao.trim(),
                            valor: converterMoedaBrl(item.valor),
                          }),
                        'Item incluído',
                        () => definirItem(null),
                      )
                    }
                  >
                    Incluir
                  </Botao>
                </div>
              </Bloco>
            )}
            {tituloAtual.boleto ? (
              <Bloco disposicao="linha" className="flex-wrap">
                <span className="tabular-nums">
                  Boleto · {formatarMoedaBrl(tituloAtual.boleto.valor)} · vence {formatarDataBr(tituloAtual.boleto.vencimento)}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {tituloAtual.boleto.link && (
                    <BotaoLink href={tituloAtual.boleto.link} variante="secundaria" tamanho="sm" externo icone="external-link">Abrir</BotaoLink>
                  )}
                  {tituloAtual.boleto.pix && (
                    <Botao
                      variante="secundaria"
                      tamanho="sm"
                      icone="copy"
                      onClick={() => {
                        void navigator.clipboard.writeText(tituloAtual.boleto!.pix!);
                        notificar({ tom: 'sucesso', titulo: 'Pix copia e cola copiado' });
                      }}
                    >
                      Pix copia e cola
                    </Botao>
                  )}
                  {ficha.podeBoleto && (
                    <Botao variante="secundaria" tamanho="sm" icone="calendar" onClick={() => definirVencimento(tituloAtual.boleto)}>
                      Vencimento
                    </Botao>
                  )}
                  {ficha.podeBoleto && (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      disabled={salvando}
                      onClick={() => void executar(() => servicoCobrancaApi.cancelarBoleto(tituloAtual.boleto!.id), 'Boleto cancelado')}
                    >
                      Cancelar boleto
                    </Botao>
                  )}
                </div>
              </Bloco>
            ) : (
              ficha.podeBoleto &&
              !tituloAtual.acordoId &&
              tituloAtual.aCobrar > 0 && (
                <Botao
                  variante="secundaria"
                  icone="link"
                  onClick={() => definirGerar([paraGerar(tituloAtual)])}
                >
                  Gerar boleto
                </Botao>
              )
            )}
            <RestricoesDaParcela
              ficha={ficha}
              titulo={tituloAtual}
              pedido={restricao}
              salvando={salvando}
              aoMudar={definirRestricao}
              aoPedir={(dados) => void executar(() => servicoCobrancaApi.pedirRestricao(tituloAtual.id, dados), `${ROTULO_RESTRICAO[dados.tipo]} em aprovação`, () => definirRestricao(null))}
            />
            {tituloAtual.recebimentos.length > 0 && (
              <ul className="space-y-2">
                {tituloAtual.recebimentos.map((g) => (
                  <Bloco key={g.id} como="li" disposicao="linha">
                    <span className="tabular-nums">
                      {formatarDataBr(g.pagoEm)} · {ROTULO_FORMA[g.forma]} · {formatarMoedaBrl(g.valor)}
                      <DetalheRecebimento recebimento={g} conta={ficha.contas.find((c) => c.id === g.conta)?.rotulo} />
                    </span>
                    {ficha.podeBaixar && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label="Excluir pagamento"
                        disabled={salvando}
                        onClick={() => void executar(() => servicoCobrancaApi.excluirRecebimento(g.id), 'Pagamento excluído')}
                      />
                    )}
                  </Bloco>
                ))}
              </ul>
            )}
            {ficha.podeBaixar && !tituloAtual.acordoId && !item && (tituloAtual.saldo ?? 0) > 0 && (
              <div className="grid grid-cols-1 gap-3 border-t border-borda pt-4 sm:grid-cols-2">
                <Campo
                  rotulo="Valor"
                  tipo="moeda"
                  valor={receber.valor}
                  aoMudar={(v) => definirReceber((x) => ({ ...x, valor: v, acima: false }))}
                  erro={erros.valor ?? erros.acima_do_saldo}
                />
                <Campo rotulo="Pago em" tipo="data" valor={receber.pagoEm} aoMudar={(v) => definirReceber((x) => ({ ...x, pagoEm: v }))} erro={erros.pago_em} />
                {(erros.acima_do_saldo || receber.acima) && (
                  <Alternador
                    className="sm:col-span-2"
                    rotulo="Registrar mesmo acima do saldo"
                    ligado={receber.acima}
                    aoMudar={(v) => definirReceber((x) => ({ ...x, acima: v }))}
                  />
                )}
                <Selecao
                  rotulo="Forma"
                  valor={receber.forma}
                  aoMudar={(v) => definirReceber((x) => ({ ...x, forma: v, conta: contaDaForma(v) }))}
                  opcoes={Object.entries(ROTULO_FORMA)
                    .filter(([valor]) => valor !== 'nao_informada')
                    .map(([valor, rotulo]) => ({ valor, rotulo }))}
                  erro={erros.forma}
                />
                {ficha.contas.length > 0 && (
                  <Selecao
                    rotulo="Conta"
                    valor={receber.conta}
                    aoMudar={(v) => definirReceber((x) => ({ ...x, conta: v }))}
                    placeholder="Escolha"
                    opcoes={ficha.contas.map((c) => ({ valor: c.id, rotulo: c.rotulo }))}
                    erro={erros.conta}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {gerar && (
        <ModalGerarBoletos
          titulos={gerar}
          tipoPadrao={ficha.tipoBoleto ?? 'UNDEFINED'}
          aoFechar={() => definirGerar(null)}
          aoGerar={(quantos, nova, faltam) => {
            if (nova) definirFicha(nova);
            if (quantos) notificar({ tom: 'sucesso', titulo: quantos === 1 ? 'Boleto gerado' : `${quantos} boletos gerados` });
            if (!faltam) definirGerar(null);
            definirSelecionados([]);
          }}
          aoLigar={(nova, faltam) => {
            definirFicha(nova);
            notificar({ tom: 'sucesso', titulo: 'Boleto ligado ao título' });
            if (!faltam) definirGerar(null);
            definirSelecionados([]);
          }}
        />
      )}
      {vencimento && (
        <ModalVencimentoBoleto
          boleto={vencimento}
          aoFechar={() => definirVencimento(null)}
          aoSalvar={(nova) => {
            definirFicha(nova);
            definirVencimento(null);
          }}
        />
      )}

      {servico && (
        <ModalServicoAnterior
          ficha={ficha}
          servico={servico.servico}
          aoFechar={() => definirServico(null)}
          aoSalvar={(nova) => {
            definirFicha(nova);
            definirServico(null);
          }}
        />
      )}

      <Modal
        aberto={Boolean(excluirServico)}
        aoFechar={() => definirExcluirServico(null)}
        titulo="Excluir serviço"
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirExcluirServico(null)}>
              Voltar
            </Botao>
            <Botao
              variante="perigo"
              carregando={salvando}
              onClick={() =>
                excluirServico &&
                void executar(
                  () => servicoCobrancaApi.excluirServico(ficha.cliente.id, excluirServico.id),
                  'Serviço excluído',
                  () => definirExcluirServico(null),
                )
              }
            >
              Excluir serviço
            </Botao>
          </>
        }
      >
        <p className="text-sm font-medium text-texto">{excluirServico?.titulo}</p>
      </Modal>

      <Modal
        aberto={modal === 'acordo'}
        aoFechar={() => definirModal(null)}
        titulo="Acordo"
        tamanho="md"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirModal(null)}>
              Cancelar
            </Botao>
            <Botao
              carregando={salvando}
              onClick={() =>
                void executar(
                  () =>
                    servicoCobrancaApi.criarAcordo(ficha.cliente.id, {
                      titulos: negociados,
                      valor: converterMoedaBrl(acordo.valor),
                      parcelas: Number(acordo.parcelas) || 1,
                      primeiroVencimento: acordo.primeiroVencimento,
                      observacao: acordo.observacao.trim(),
                    }),
                  'Acordo criado',
                  () => {
                    definirModal(null);
                    definirSelecionados([]);
                  },
                )
              }
            >
              Criar acordo
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm">
            <span className="text-texto-suave">Devido: </span>
            <span className="font-semibold tabular-nums">{formatarMoedaBrl(devidoSelecionado)}</span>
            <span className="text-texto-suave"> · {negociados.length} {negociados.length === 1 ? 'título' : 'títulos'}</span>
          </p>
          {erros.titulos && <p className="text-sm text-perigo">{erros.titulos}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Campo rotulo="Valor do acordo" tipo="moeda" obrigatorio valor={acordo.valor} aoMudar={(v) => definirAcordo((x) => ({ ...x, valor: v }))} erro={erros.valor} />
            <Campo rotulo="Parcelas" tipo="numero" obrigatorio valor={acordo.parcelas} aoMudar={(v) => definirAcordo((x) => ({ ...x, parcelas: v }))} erro={erros.parcelas} />
            <Campo
              rotulo="1º vencimento"
              tipo="data"
              obrigatorio
              valor={acordo.primeiroVencimento}
              aoMudar={(v) => definirAcordo((x) => ({ ...x, primeiroVencimento: v }))}
              erro={erros.primeiro_vencimento}
            />
          </div>
          <AreaTexto
            rotulo="Observação"
            caixa="livre"
            linhas={2}
            maxCaracteres={1000}
            valor={acordo.observacao}
            aoMudar={(v) => definirAcordo((x) => ({ ...x, observacao: v }))}
          />
        </div>
      </Modal>

      <Modal
        aberto={modal === 'titulo'}
        aoFechar={() => definirModal(null)}
        titulo="Título avulso"
        tamanho="md"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirModal(null)}>
              Cancelar
            </Botao>
            <Botao
              carregando={salvando}
              onClick={() =>
                void executar(
                  () =>
                    servicoCobrancaApi.criarTitulo(ficha.cliente.id, {
                      descricao: avulso.descricao.trim(),
                      valor: converterMoedaBrl(avulso.valor) ?? 0,
                      vencimento: avulso.vencimento,
                    }),
                  'Título criado',
                  () => definirModal(null),
                )
              }
            >
              Criar título
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <Campo
            rotulo="Descrição"
            obrigatorio
            valor={avulso.descricao}
            aoMudar={(v) => definirAvulso((x) => ({ ...x, descricao: v }))}
            erro={erros.descricao}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Honorários" tipo="moeda" obrigatorio valor={avulso.valor} aoMudar={(v) => definirAvulso((x) => ({ ...x, valor: v }))} erro={erros.valor} />
            <Campo rotulo="Vencimento" tipo="data" obrigatorio valor={avulso.vencimento} aoMudar={(v) => definirAvulso((x) => ({ ...x, vencimento: v }))} erro={erros.vencimento} />
          </div>
        </div>
      </Modal>

      <Modal
        aberto={modal === 'contato'}
        aoFechar={() => definirModal(null)}
        titulo="Novo contato"
        tamanho="md"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirModal(null)}>
              Cancelar
            </Botao>
            <Botao
              carregando={salvando}
              onClick={() =>
                void executar(
                  () =>
                    servicoCobrancaApi.registrarContato(ficha.cliente.id, {
                      data: contato.data,
                      meio: contato.meio,
                      resumo: contato.resumo.trim(),
                      promessaEm: contato.promessaEm || null,
                      promessaValor: converterMoedaBrl(contato.promessaValor),
                    }),
                  'Contato registrado',
                  () => definirModal(null),
                )
              }
            >
              Salvar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Data" tipo="data" obrigatorio valor={contato.data} aoMudar={(v) => definirContato((x) => ({ ...x, data: v }))} erro={erros.data} />
            <Selecao
              rotulo="Meio"
              obrigatorio
              valor={contato.meio}
              aoMudar={(v) => definirContato((x) => ({ ...x, meio: v as MeioContato }))}
              opcoes={Object.entries(ROTULO_MEIO).map(([valor, rotulo]) => ({ valor, rotulo }))}
              erro={erros.meio}
            />
          </div>
          <AreaTexto
            rotulo="Resumo"
            obrigatorio
            caixa="livre"
            linhas={3}
            maxCaracteres={2000}
            valor={contato.resumo}
            aoMudar={(v) => definirContato((x) => ({ ...x, resumo: v }))}
            erro={erros.resumo}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo
              rotulo="Promessa de pagamento"
              tipo="data"
              valor={contato.promessaEm}
              aoMudar={(v) => definirContato((x) => ({ ...x, promessaEm: v }))}
              erro={erros.promessa_em}
            />
            <Campo
              rotulo="Valor prometido"
              tipo="moeda"
              valor={contato.promessaValor}
              aoMudar={(v) => definirContato((x) => ({ ...x, promessaValor: v }))}
              erro={erros.promessa_valor}
            />
          </div>
        </div>
      </Modal>

      <Modal
        aberto={Boolean(cancelarAcordo)}
        aoFechar={() => definirCancelarAcordo(null)}
        titulo="Cancelar acordo"
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirCancelarAcordo(null)}>
              Voltar
            </Botao>
            <Botao
              variante="perigo"
              carregando={salvando}
              onClick={() =>
                cancelarAcordo &&
                void executar(() => servicoCobrancaApi.cancelarAcordo(cancelarAcordo), 'Acordo cancelado', () => definirCancelarAcordo(null))
              }
            >
              Cancelar acordo
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto">Os títulos voltam como estavam.</p>
      </Modal>
    </div>
  );
}

/** a negativação e o protesto da parcela: o que está em andamento e o pedido de um novo */
function RestricoesDaParcela({
  ficha,
  titulo,
  pedido,
  salvando,
  aoMudar,
  aoPedir,
}: {
  ficha: FichaCobranca;
  titulo: TituloCobranca;
  pedido: { tipo: TipoRestricao; motivo: string } | null;
  salvando: boolean;
  aoMudar: (p: { tipo: TipoRestricao; motivo: string } | null) => void;
  aoPedir: (p: { tipo: TipoRestricao; motivo: string }) => void;
}) {
  const daParcela = restricoesDe(ficha.restricoes, titulo.id);
  const livres = (['negativacao', 'protesto'] as const).filter((tipo) => !daParcela.some((r) => r.tipo === tipo));
  const podePedir =
    ficha.podeBaixar && ficha.regraRestricao !== null && !titulo.acordoId && titulo.situacao === 'atrasada' && titulo.diasAtraso >= ficha.regraRestricao.diasMinimos && livres.length > 0;
  return (
    <>
      {daParcela.map((r) => (
        <Bloco key={r.id} disposicao="linha" className="flex-wrap">
          <span>
            {situacaoRestricao(r)}
            <span className="block text-xs text-texto-suave tabular-nums">
              {[r.ativaEm ? `Desde ${formatarDataBr(r.ativaEm)}` : `Pedida em ${formatarDataBr(r.pedidaEm)}`, r.orgao, r.protocolo && `nº ${r.protocolo}`, formatarMoedaBrl(r.valor)].filter(Boolean).join(' · ')}
            </span>
          </span>
        </Bloco>
      ))}
      {podePedir && !pedido && (
        <Botao variante="secundaria" icone="gavel" onClick={() => aoMudar({ tipo: livres[0], motivo: '' })}>
          {livres.length === 1 ? `Pedir ${ROTULO_RESTRICAO[livres[0]].toLowerCase()}` : 'Pedir negativação ou protesto'}
        </Botao>
      )}
      {podePedir && pedido && (
        <Bloco disposicao="pilha">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[10rem_1fr]">
            <Selecao
              rotulo="Tipo"
              obrigatorio
              valor={pedido.tipo}
              aoMudar={(v) => aoMudar({ ...pedido, tipo: v as TipoRestricao })}
              opcoes={livres.map((valor) => ({ valor, rotulo: ROTULO_RESTRICAO[valor] }))}
            />
            <Campo rotulo="Motivo" valor={pedido.motivo} maxCaracteres={1000} aoMudar={(v) => aoMudar({ ...pedido, motivo: v })} />
          </div>
          <div className="flex justify-end gap-2">
            <Botao variante="secundaria" tamanho="sm" onClick={() => aoMudar(null)}>
              Cancelar
            </Botao>
            <Botao tamanho="sm" icone="check" carregando={salvando} onClick={() => aoPedir(pedido)}>
              Enviar para aprovação
            </Botao>
          </div>
        </Bloco>
      )}
    </>
  );
}

/** do que o título é feito: cada parte com o valor e o que falta pagar dela; os itens embaixo da parte em que entram */
function ComposicaoTitulo({
  titulo,
  podeEditar,
  salvando,
  aoExcluir,
  aoNovo,
}: {
  titulo: TituloCobranca;
  podeEditar: boolean;
  salvando: boolean;
  aoExcluir: (id: string) => void;
  aoNovo: () => void;
}) {
  const calculado = (titulo.multa ?? 0) + (titulo.juros ?? 0);
  const linhas = PARTES.map((parte) => ({
    parte,
    devido: parte === 'honorarios' ? titulo.partes?.honorarios.devido ?? titulo.valor : titulo.partes?.[parte].devido ?? 0,
    saldo: titulo.partes?.[parte].saldo ?? null,
    itens: titulo.itens.filter((i) => PARTE_DO_ITEM[i.tipo] === parte),
  })).filter((l) => l.parte === 'honorarios' || (l.devido ?? 0) > 0 || l.itens.length > 0);
  const comSaldo = titulo.pago > 0 && titulo.partes !== null && !titulo.acordoId;
  return (
    <Bloco disposicao="livre">
      <div className="flex items-center justify-between gap-2 border-b border-borda px-3 py-1.5 text-xs text-texto-suave">
        <span>Composição</span>
        <div className="flex items-center gap-3">
          {comSaldo && <span className="w-24 text-right">Em aberto</span>}
          {podeEditar && (
            <Botao variante="fantasma" tamanho="sm" icone="plus" disabled={salvando} onClick={aoNovo}>
              Item
            </Botao>
          )}
        </div>
      </div>
      <ul className="divide-y divide-borda">
        {linhas.map((l) => (
          <li key={l.parte} className="px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-texto">{ROTULO_PARTE_TITULO[l.parte]}</span>
              <span className="flex items-center gap-3 tabular-nums">
                <span>{moeda(l.devido)}</span>
                {comSaldo && <span className={`w-24 text-right ${(l.saldo ?? 0) > 0 ? 'font-semibold text-texto' : 'text-texto-suave'}`}>{moeda(l.saldo)}</span>}
              </span>
            </div>
            {(l.itens.length > 0 || (l.parte === 'encargos' && calculado > 0) || (l.parte === 'honorarios' && l.itens.length > 0)) && (
              <ul className="mt-1 space-y-0.5 text-xs text-texto-suave">
                {l.parte === 'honorarios' && l.itens.length > 0 && (
                  <li className="flex justify-between gap-2">
                    <span>Contrato</span>
                    <span className="tabular-nums">{moeda(titulo.valor)}</span>
                  </li>
                )}
                {l.itens.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate">
                      {i.tipo === 'desconto' ? `${ROTULO_ITEM_TITULO.desconto} · ` : ''}
                      {i.descricao}
                    </span>
                    <span className="flex items-center gap-1 tabular-nums">
                      {i.tipo === 'desconto' ? `− ${formatarMoedaBrl(i.valor)}` : formatarMoedaBrl(i.valor)}
                      {podeEditar && (
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="trash"
                          apenasIcone
                          aria-label={`Excluir ${i.descricao}`}
                          disabled={salvando}
                          onClick={() => aoExcluir(i.id)}
                        />
                      )}
                    </span>
                  </li>
                ))}
                {l.parte === 'encargos' && calculado > 0 && (
                  <li className="flex justify-between gap-2">
                    <span>{titulo.diasAtraso > 0 ? `${titulo.diasAtraso} ${titulo.diasAtraso === 1 ? 'dia' : 'dias'} de atraso` : 'Até o pagamento'}</span>
                    <span className="tabular-nums">{formatarMoedaBrl(calculado)}</span>
                  </li>
                )}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Bloco>
  );
}

/** quem paga pelo cliente (ex.: o responsável de um menor): o boleto sai no nome dele */
function CartaoPagador({ ficha, aoMudar }: { ficha: FichaCobranca; aoMudar: (f: FichaCobranca) => void }) {
  const { notificar } = useAviso();
  const [aberto, definirAberto] = useState(false);
  const [r, definirR] = useState({ nome: '', cpf: '' });
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  async function salvar(pagador: { nome: string; cpf: string } | null) {
    definirSalvando(true);
    definirErros({});
    try {
      aoMudar(await servicoCobrancaApi.salvarPagador(ficha.cliente.id, pagador));
      notificar({ tom: 'sucesso', titulo: pagador ? 'Pagador salvo' : 'Pagador removido' });
      definirAberto(false);
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Pagador"
        acoes={
          ficha.podeBaixar && (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="pencil"
              onClick={() => {
                definirR({ nome: ficha.pagador?.nome ?? '', cpf: ficha.pagador ? formatarCpf(ficha.pagador.cpf) : '' });
                definirErros({});
                definirAberto(true);
              }}
            >
              Editar
            </Botao>
          )
        }
      />
      <CorpoCartao>
        <p className="text-sm text-texto">
          {ficha.pagador ? (
            <>
              <span className="font-medium">{ficha.pagador.nome}</span>
              <span className="tabular-nums text-texto-suave"> · {formatarCpf(ficha.pagador.cpf)}</span>
            </>
          ) : (
            'O próprio cliente'
          )}
        </p>
      </CorpoCartao>

      <Modal
        aberto={aberto}
        aoFechar={() => definirAberto(false)}
        titulo="Pagador"
        tamanho="md"
        rodape={
          <>
            {ficha.pagador && (
              <Botao variante="perigo" icone="trash" carregando={salvando} onClick={() => void salvar(null)}>
                Remover
              </Botao>
            )}
            <Botao variante="secundaria" onClick={() => definirAberto(false)}>
              Cancelar
            </Botao>
            <Botao carregando={salvando} onClick={() => void salvar({ nome: r.nome.trim(), cpf: r.cpf })}>
              Salvar
            </Botao>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            rotulo="Nome"
            obrigatorio
            maxCaracteres={200}
            valor={r.nome}
            aoMudar={(v) => {
              definirR((x) => ({ ...x, nome: v }));
              definirErros((e) => ({ ...e, nome: '' }));
            }}
            erro={erros.nome}
          />
          <Campo
            rotulo="CPF"
            tipo="cpf"
            obrigatorio
            valor={r.cpf}
            aoMudar={(v) => {
              definirR((x) => ({ ...x, cpf: v }));
              definirErros((e) => ({ ...e, cpf: '' }));
            }}
            erro={erros.cpf}
          />
        </div>
      </Modal>
    </Cartao>
  );
}
