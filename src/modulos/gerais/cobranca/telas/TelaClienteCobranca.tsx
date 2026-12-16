import { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela, TomSemantico } from '../../../../design-system';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  ROTULO_FORMA,
  ROTULO_MEIO,
  servicoCobrancaApi,
  type FichaCobranca,
  type MeioContato,
  type SituacaoTitulo,
  type TituloCobranca,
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

/** O que o cliente deve em todos os módulos: receber, negociar e registrar o contato. */
export default function TelaClienteCobranca() {
  const { irPara } = useNavegacao();
  const { clienteId } = useParametrosRota();
  const { notificar } = useAviso();
  const [ficha, definirFicha] = useState<FichaCobranca | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [selecionados, definirSelecionados] = useState<string[]>([]);
  const [tituloAberto, definirTituloAberto] = useState<TituloCobranca | null>(null);
  const [modal, definirModal] = useState<'acordo' | 'contato' | null>(null);
  const [cancelarAcordo, definirCancelarAcordo] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [erros, definirErros] = useState<Record<string, string>>({});
  // formulários
  const [receber, definirReceber] = useState({ valor: '', pagoEm: hojeIso(), forma: 'pix' });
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

  const colunas = useMemo<ColunaTabela<TituloCobranca>[]>(
    () => [
      {
        id: 'titulo',
        cabecalho: 'Título',
        renderizar: (t) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-texto">{t.descricao}</p>
            <p className="text-xs text-texto-suave">{t.moduloNome}</p>
          </div>
        ),
      },
      {
        id: 'vencimento',
        cabecalho: 'Vencimento',
        renderizar: (t) => <span className="tabular-nums">{t.vencimento ? formatarDataBr(t.vencimento) : '—'}</span>,
      },
      { id: 'valor', cabecalho: 'Valor', alinhamento: 'direita', renderizar: (t) => <span className="tabular-nums">{moeda(t.valor)}</span> },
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
          <Selo tom={SITUACAO_TITULO[t.situacao].tom} semIcone>
            {SITUACAO_TITULO[t.situacao].rotulo}
            {t.situacao === 'atrasada' ? ` · ${t.diasAtraso} ${t.diasAtraso === 1 ? 'dia' : 'dias'}` : ''}
          </Selo>
        ),
      },
    ],
    [],
  );

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!ficha) return <EstadoCarregando variante="ficha" />;

  const atrasado = ficha.titulos.filter((t) => t.situacao === 'atrasada').reduce((s, t) => s + (t.saldo ?? 0), 0);
  const tituloAtual = tituloAberto ? ficha.titulos.find((t) => t.id === tituloAberto.id) ?? null : null;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={ficha.cliente.nome}
        trilha={['Início', 'Cobrança', ficha.cliente.nome]}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={() => irPara('/cobranca')}>
              Voltar
            </Botao>
            <Botao variante="secundaria" icone="user" onClick={() => irPara(`/clientes/${ficha.cliente.id}`)}>
              Ficha do cliente
            </Botao>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Kpi rotulo="Deve" valor={formatarMoedaBrl(ficha.deve)} descricao={formatarCpf(ficha.cliente.cpf)} lingueta="primaria" />
        <Kpi rotulo="Atrasado" valor={formatarMoedaBrl(atrasado)} lingueta="perigo" />
        {ficha.saldoAnterior > 0 && <Kpi rotulo="Saldo anterior" valor={formatarMoedaBrl(ficha.saldoAnterior)} />}
      </div>

      <Cartao>
        <CabecalhoCartao
          titulo="Títulos"
          acoes={
            ficha.podeNegociar && titulosAbertos.length > 0 ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="handshake"
                disabled={!selecionados.length}
                onClick={() => {
                  definirAcordo({ valor: formatarMoedaBrl(devidoSelecionado), parcelas: '1', primeiroVencimento: somarDias(hojeIso(), 30), observacao: '' });
                  definirErros({});
                  definirModal('acordo');
                }}
              >
                Acordo
              </Botao>
            ) : undefined
          }
        />
        <Tabela
          contagem={false}
          compacta
          dados={ficha.titulos}
          colunas={colunas}
          obterChave={(t) => t.id}
          selecionavel={ficha.podeNegociar && titulosAbertos.length > 0}
          selecionados={selecionados}
          aoMudarSelecao={(ids) => definirSelecionados(ids.filter((id) => titulosAbertos.some((t) => t.id === id)))}
          aoClicarLinha={(t) => {
            definirReceber({ valor: t.saldo ? formatarMoedaBrl(t.saldo) : '', pagoEm: hojeIso(), forma: 'pix' });
            definirErros({});
            definirTituloAberto(t);
          }}
          vazioTitulo="Nenhum título"
        />
      </Cartao>

      {ficha.acordos.length > 0 && (
        <Cartao>
          <CabecalhoCartao titulo="Acordos" />
          <CorpoCartao>
            <ul className="space-y-2">
              {ficha.acordos.map((a) => (
                <li key={a.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borda p-3 text-sm ${a.situacao === 'cancelado' ? 'opacity-70' : ''}`}>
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
                      <Selo tom="neutro" semIcone>
                        Cancelado
                      </Selo>
                    )}
                    {a.podeCancelar && (
                      <Botao variante="secundaria" tamanho="sm" onClick={() => definirCancelarAcordo(a.id)}>
                        Cancelar acordo
                      </Botao>
                    )}
                  </div>
                </li>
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
                <li key={k.id} className="space-y-1 rounded-lg border border-borda p-2.5">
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
                </li>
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
          tituloAtual && ficha.podeBaixar && !tituloAtual.acordoId && (tituloAtual.saldo ?? 0) > 0 ? (
            <Botao
              icone="check"
              carregando={salvando}
              onClick={() =>
                void executar(
                  () => servicoCobrancaApi.registrarRecebimento(tituloAtual.id, { valor: converterMoedaBrl(receber.valor), pagoEm: receber.pagoEm, forma: receber.forma }),
                  'Pagamento registrado',
                )
              }
            >
              Registrar pagamento
            </Botao>
          ) : undefined
        }
      >
        {tituloAtual && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-texto-suave">Valor</p>
                <p className="tabular-nums">{moeda(tituloAtual.valor)}</p>
              </div>
              <div>
                <p className="text-xs text-texto-suave">Multa e juros</p>
                <p className="tabular-nums">{moeda((tituloAtual.multa ?? 0) + (tituloAtual.juros ?? 0))}</p>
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
            {tituloAtual.asaas ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm">
                <span className="tabular-nums">
                  Asaas · {formatarMoedaBrl(tituloAtual.asaas.valor)} · vence {formatarDataBr(tituloAtual.asaas.vencimento)}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {tituloAtual.asaas.link && (
                    <a href={tituloAtual.asaas.link} target="_blank" rel="noreferrer">
                      <Botao variante="secundaria" tamanho="sm" icone="external-link">
                        Abrir
                      </Botao>
                    </a>
                  )}
                  {tituloAtual.asaas.pix && (
                    <Botao
                      variante="secundaria"
                      tamanho="sm"
                      icone="copy"
                      onClick={() => {
                        void navigator.clipboard.writeText(tituloAtual.asaas!.pix!);
                        notificar({ tom: 'sucesso', titulo: 'Pix copia e cola copiado' });
                      }}
                    >
                      Pix copia e cola
                    </Botao>
                  )}
                  {ficha.podeBaixar && (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      disabled={salvando}
                      onClick={() => void executar(() => servicoCobrancaApi.cancelarAsaas(tituloAtual.asaas!.id), 'Cobrança cancelada')}
                    >
                      Cancelar cobrança
                    </Botao>
                  )}
                </div>
              </div>
            ) : (
              ficha.podeAsaas &&
              !tituloAtual.acordoId &&
              (tituloAtual.saldo ?? 0) > 0 && (
                <Botao
                  variante="secundaria"
                  icone="link"
                  carregando={salvando}
                  onClick={() => void executar(() => servicoCobrancaApi.emitirAsaas(tituloAtual.id), 'Cobrança emitida')}
                >
                  Cobrar pelo Asaas
                </Botao>
              )
            )}
            {tituloAtual.recebimentos.length > 0 && (
              <ul className="space-y-2">
                {tituloAtual.recebimentos.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm">
                    <span className="tabular-nums">
                      {formatarDataBr(g.pagoEm)} · {ROTULO_FORMA[g.forma]} · {formatarMoedaBrl(g.valor)}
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
                  </li>
                ))}
              </ul>
            )}
            {ficha.podeBaixar && !tituloAtual.acordoId && (tituloAtual.saldo ?? 0) > 0 && (
              <div className="grid grid-cols-1 gap-3 border-t border-borda pt-4 sm:grid-cols-3">
                <Campo rotulo="Valor" tipo="moeda" valor={receber.valor} aoMudar={(v) => definirReceber((x) => ({ ...x, valor: v }))} erro={erros.valor} />
                <Campo rotulo="Pago em" tipo="data" valor={receber.pagoEm} aoMudar={(v) => definirReceber((x) => ({ ...x, pagoEm: v }))} erro={erros.pago_em} />
                <Selecao
                  rotulo="Forma"
                  valor={receber.forma}
                  aoMudar={(v) => definirReceber((x) => ({ ...x, forma: v }))}
                  opcoes={Object.entries(ROTULO_FORMA).map(([valor, rotulo]) => ({ valor, rotulo }))}
                  erro={erros.forma}
                />
              </div>
            )}
          </div>
        )}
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
                      titulos: selecionados,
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
            <span className="text-texto-suave"> · {selecionados.length} {selecionados.length === 1 ? 'título' : 'títulos'}</span>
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
