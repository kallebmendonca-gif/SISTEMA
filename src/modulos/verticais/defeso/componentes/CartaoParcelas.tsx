import { useMemo, useState } from 'react';
import {
  Botao,
  Campo,
  CartaoEditavel,
  Modal,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  formatarDataIsoBr,
  formatarMoedaSimples,
} from '../../../gerais/clientes/servicos/codigosClientes';
import {
  formatarNumeroParaCampoMoeda,
  parsearMoedaBrl,
} from '../../../gerais/rh/servicos/regrasEquipe';
import {
  ROTULO_FORMA_PAGAMENTO,
  ROTULO_SITUACAO_PARCELA,
  TOM_SITUACAO_PARCELA,
} from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type {
  CobrancaServico,
  FormaPagamento,
  NovoPagamento,
  ParcelaCobranca,
} from '../tipos';

const hojeIso = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
const moeda = (v: number | null) =>
  v === null ? '—' : formatarMoedaSimples(v);

interface RascunhoParcela {
  numero: number;
  recebidoEm: string;
  valor: string;
}

interface Props {
  servicoId: string;
  cobranca: CobrancaServico;
  podeReceber: boolean;
  podeBaixar: boolean;
  aoMudar: () => Promise<void>;
}

/** As parcelas do benefício, o que o cliente deve ao escritório em cada uma e os pagamentos lançados. */
export function CartaoParcelas({
  servicoId,
  cobranca,
  podeReceber,
  podeBaixar,
  aoMudar,
}: Props) {
  const { notificar } = useAviso();
  const [modalAberto, definirModalAberto] = useState(false);
  const [excluindo, definirExcluindo] = useState<string | null>(null);
  const { parcelas, pagamentos, veValores } = cobranca;

  const podeEditarParcelas = podeReceber || (veValores && podeBaixar);

  const valorSalvo = useMemo<RascunhoParcela[]>(
    () =>
      parcelas.map((p) => ({
        numero: p.numero,
        recebidoEm: p.recebidoEm ?? '',
        valor: p.valor === null ? '' : formatarNumeroParaCampoMoeda(p.valor),
      })),
    [parcelas],
  );

  const edicao = useModoEdicao(valorSalvo);

  async function salvarTodasParcelas() {
    edicao.definirSalvando(true);
    edicao.definirErroGeral(null);
    edicao.definirErros({});
    try {
      for (const item of edicao.rascunho) {
        const orig = valorSalvo.find((v) => v.numero === item.numero);
        if (!orig) continue;
        const dados: { recebidoEm?: string | null; valor?: number | null } = {};
        if (podeReceber && item.recebidoEm !== orig.recebidoEm) {
          if (
            item.recebidoEm !== '' &&
            !/^\d{4}-\d{2}-\d{2}$/.test(item.recebidoEm)
          ) {
            edicao.definirErros({
              [`parcela.${item.numero}.recebido_em`]: 'Data inválida.',
            });
            edicao.definirSalvando(false);
            return;
          }
          dados.recebidoEm = item.recebidoEm || null;
        }
        if (veValores && podeBaixar && item.valor !== orig.valor) {
          dados.valor = item.valor.trim() ? parsearMoedaBrl(item.valor) : null;
        }
        if (Object.keys(dados).length > 0) {
          await servicoDefesoApi.salvarParcela(servicoId, item.numero, dados);
        }
      }
      edicao.concluir(edicao.rascunho);
      notificar({ tom: 'sucesso', titulo: 'Parcelas salvas' });
      await aoMudar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) edicao.definirErros(e.campos);
      const msg = e instanceof Error ? e.message : 'Erro ao salvar parcelas';
      edicao.definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      edicao.definirSalvando(false);
    }
  }

  async function excluir(id: string) {
    definirExcluindo(id);
    try {
      await servicoDefesoApi.excluirPagamento(servicoId, id);
      notificar({ tom: 'sucesso', titulo: 'Pagamento excluído' });
      await aoMudar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao excluir',
      });
    } finally {
      definirExcluindo(null);
    }
  }

  const deve = cobranca.deve ?? 0;

  function renderizarTabela(emEdicao: boolean) {
    return (
      <div className="overflow-x-auto rounded-padrao border border-borda">
        <table className="w-full text-sm">
          <thead className="bg-superficie-elevada text-xs text-texto-suave">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Nº</th>
              <th className="px-3 py-2 text-left font-medium">Recebido em</th>
              <th className="px-3 py-2 text-left font-medium">Vence</th>
              <th className="px-3 py-2 text-left font-medium">Situação</th>
              {veValores && (
                <>
                  <th className="px-3 py-2 text-right font-medium">Valor</th>
                  <th className="px-3 py-2 text-right font-medium">Encargos</th>
                  <th className="px-3 py-2 text-right font-medium">Pago</th>
                  <th className="px-3 py-2 text-right font-medium">Saldo</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {parcelas.map((p) => {
              const encargos = (p.multa ?? 0) + (p.juros ?? 0);
              const itemEdicao = edicao.rascunho.find(
                (r) => r.numero === p.numero,
              );
              return (
                <tr key={p.numero}>
                  <td className="px-3 py-2 font-semibold tabular-nums">
                    {p.numero}
                  </td>
                  <td className="px-3 py-1.5">
                    {emEdicao && podeReceber && itemEdicao ? (
                      <Campo
                        aria-label={`Recebido em da parcela ${p.numero}`}
                        tipo="data"
                        max={hojeIso()}
                        className="w-40"
                        disabled={edicao.salvando}
                        valor={itemEdicao.recebidoEm}
                        aoMudar={(v) => {
                          edicao.atualizar((atual) =>
                            atual.map((x) =>
                              x.numero === p.numero
                                ? { ...x, recebidoEm: v }
                                : x,
                            ),
                          );
                          edicao.limparErro(`parcela.${p.numero}.recebido_em`);
                        }}
                        erro={edicao.erros[`parcela.${p.numero}.recebido_em`]}
                      />
                    ) : (
                      <span className="tabular-nums">
                        {p.recebidoEm ? (
                          formatarDataIsoBr(p.recebidoEm)
                        ) : p.previstoEm ? (
                          <span className="text-texto-suave">Previsto {formatarDataIsoBr(p.previstoEm)}</span>
                        ) : (
                          '—'
                        )}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {p.vencimento ? formatarDataIsoBr(p.vencimento) : '—'}
                  </td>
                  <td className="px-3 py-2">
                    <Selo tom={TOM_SITUACAO_PARCELA[p.situacao]}>
                      {p.situacao === 'atrasada'
                        ? `${p.diasAtraso} ${p.diasAtraso === 1 ? 'dia' : 'dias'}`
                        : ROTULO_SITUACAO_PARCELA[p.situacao]}
                    </Selo>
                  </td>
                  {veValores && (
                    <>
                      <td className="px-3 py-1.5 text-right">
                        {emEdicao && podeBaixar && itemEdicao ? (
                          <Campo
                            aria-label={`Valor da parcela ${p.numero}`}
                            tipo="moeda"
                            placeholder="A definir"
                            className="ml-auto w-32"
                            disabled={edicao.salvando}
                            valor={itemEdicao.valor}
                            aoMudar={(v) => {
                              edicao.atualizar((atual) =>
                                atual.map((x) =>
                                  x.numero === p.numero
                                    ? { ...x, valor: v }
                                    : x,
                                ),
                              );
                            }}
                          />
                        ) : (
                          <span className="tabular-nums">
                            {p.valor === null ? 'A definir' : moeda(p.valor)}
                            {p.itens.map((x, k) => (
                              <span key={k} className="block text-xs text-texto-suave">
                                {x.tipo === 'desconto' ? '−' : '+'} {moeda(x.valor)} {x.descricao}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {encargos > 0 ? moeda(encargos) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {p.pago ? moeda(p.pago) : '—'}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-semibold tabular-nums ${
                          p.situacao === 'atrasada'
                            ? 'text-perigo'
                            : 'text-texto'
                        }`}
                      >
                        {p.saldo ? moeda(p.saldo) : '—'}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      <CartaoEditavel
        titulo="Parcelas e pagamento"
        acoesCabecalho={
          podeBaixar ? (
            <Botao
              tamanho="sm"
              variante="secundaria"
              icone="plus"
              onClick={() => definirModalAberto(true)}
            >
              Lançar pagamento
            </Botao>
          ) : undefined
        }
        podeEditar={podeEditarParcelas}
        editando={edicao.editando}
        outroEmEdicao={edicao.outroEmEdicao}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvarTodasParcelas}
        leitura={renderizarTabela(false)}
        edicao={renderizarTabela(true)}
        rodapeExtra={
          <>
            {veValores && (
              <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm">
                <span className="text-texto-suave">
                  {cobranca.saldoAnterior
                    ? `Saldo de ciclos anteriores ${moeda(cobranca.saldoAnterior)}`
                    : ''}
                </span>
                <span
                  className={`text-base font-semibold tabular-nums ${
                    deve > 0 ? 'text-perigo' : 'text-sucesso'
                  }`}
                >
                  {deve > 0 ? `Deve ${moeda(deve)}` : 'Em dia'}
                </span>
              </div>
            )}

            {veValores && pagamentos.length > 0 && (
              <ul className="divide-y divide-borda rounded-padrao border border-borda text-sm">
                {pagamentos.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium tabular-nums text-texto">
                        {moeda(g.valor)} · {formatarDataIsoBr(g.pagoEm)}
                        <span className="ml-2 text-xs font-normal text-texto-suave">
                          {g.parcela ? `parcela ${g.parcela}` : ''} ·{' '}
                          {ROTULO_FORMA_PAGAMENTO[g.forma] ?? g.forma}
                        </span>
                      </p>
                      {g.registradoPor && (
                        <p className="text-xs text-texto-suave">
                          {g.registradoPor}
                        </p>
                      )}
                    </div>
                    {podeBaixar && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label={`Excluir pagamento de ${moeda(g.valor)}`}
                        carregando={excluindo === g.id}
                        disabled={excluindo !== null}
                        onClick={() => void excluir(g.id)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        }
      />

      {podeBaixar && (
        <ModalPagamento
          aberto={modalAberto}
          aoFechar={() => definirModalAberto(false)}
          servicoId={servicoId}
          parcelas={parcelas}
          aoSalvar={async () => {
            definirModalAberto(false);
            notificar({ tom: 'sucesso', titulo: 'Pagamento lançado' });
            await aoMudar();
          }}
        />
      )}
    </>
  );
}

const PAGAMENTO_VAZIO: NovoPagamento = {
  parcela: '',
  valor: '',
  pagoEm: '',
  forma: '',
};

function ModalPagamento({
  aberto,
  aoFechar,
  servicoId,
  parcelas,
  aoSalvar,
}: {
  aberto: boolean;
  aoFechar: () => void;
  servicoId: string;
  parcelas: ParcelaCobranca[];
  aoSalvar: () => Promise<void>;
}) {
  const [dados, definirDados] = useState<NovoPagamento>(PAGAMENTO_VAZIO);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);
  const [abertoAntes, definirAbertoAntes] = useState(false);

  if (aberto !== abertoAntes) {
    definirAbertoAntes(aberto);
    if (aberto) {
      const aberta = parcelas.find((p) => p.situacao !== 'paga') ?? parcelas[0];
      const sugerido = aberta?.saldo ?? aberta?.valor ?? null;
      definirDados({
        parcela: aberta ? String(aberta.numero) : '',
        valor: sugerido ? formatarNumeroParaCampoMoeda(sugerido) : '',
        pagoEm: hojeIso(),
        forma: '',
      });
      definirErros({});
    }
  }

  const mudar = (m: Partial<NovoPagamento>, chave: string) => {
    definirDados((d) => ({ ...d, ...m }));
    definirErros((e) => {
      const n = { ...e };
      delete n[chave];
      return n;
    });
  };

  async function salvar() {
    const faltas: Record<string, string> = {};
    if (!dados.parcela) faltas.parcela = 'Escolha a parcela.';
    if (!(parsearMoedaBrl(dados.valor) > 0)) faltas.valor = 'Informe o valor.';
    if (!dados.pagoEm) faltas.pago_em = 'Informe a data.';
    if (!dados.forma) faltas.forma = 'Escolha a forma.';
    if (Object.keys(faltas).length) {
      definirErros(faltas);
      return;
    }
    definirSalvando(true);
    try {
      await servicoDefesoApi.registrarPagamento(servicoId, dados);
      await aoSalvar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      else
        definirErros({
          geral: e instanceof Error ? e.message : 'Erro ao salvar',
        });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Lançar pagamento"
      tamanho="sm"
      rodape={
        <>
          <Botao variante="secundaria" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => void salvar()}
            carregando={salvando}
            disabled={salvando}
          >
            Lançar
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Selecao
            rotulo="Parcela"
            obrigatorio
            disabled={salvando}
            valor={dados.parcela}
            aoMudar={(v) => {
              const p = parcelas.find((x) => String(x.numero) === v);
              const sugerido = p?.saldo ?? p?.valor ?? null;
              mudar(
                {
                  parcela: v,
                  valor: sugerido
                    ? formatarNumeroParaCampoMoeda(sugerido)
                    : dados.valor,
                },
                'parcela',
              );
            }}
            opcoes={parcelas.map((p) => ({
              valor: String(p.numero),
              rotulo: `${p.numero}ª · ${ROTULO_SITUACAO_PARCELA[p.situacao]}`,
            }))}
            erro={erros.parcela}
          />
          <Campo
            rotulo="Valor"
            obrigatorio
            tipo="moeda"
            disabled={salvando}
            valor={dados.valor}
            aoMudar={(v) => mudar({ valor: v }, 'valor')}
            erro={erros.valor}
          />
          <Campo
            rotulo="Data do pagamento"
            obrigatorio
            tipo="data"
            max={hojeIso()}
            disabled={salvando}
            valor={dados.pagoEm}
            aoMudar={(v) => mudar({ pagoEm: v }, 'pago_em')}
            erro={erros.pago_em}
          />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-texto">
            Forma <span className="text-perigo">*</span>
          </p>
          <div
            className="grid grid-cols-3 gap-2"
            role="radiogroup"
            aria-label="Forma"
          >
            {(Object.keys(ROTULO_FORMA_PAGAMENTO) as FormaPagamento[]).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={dados.forma === f}
                  disabled={salvando}
                  onClick={() => mudar({ forma: f }, 'forma')}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    dados.forma === f
                      ? 'border-primaria bg-primaria-suave text-primaria'
                      : 'border-borda text-texto hover:bg-superficie-elevada'
                  }`}
                >
                  {ROTULO_FORMA_PAGAMENTO[f]}
                </button>
              ),
            )}
          </div>
          {erros.forma && (
            <p className="mt-1 text-xs text-perigo">{erros.forma}</p>
          )}
        </div>
        {erros.geral && <p className="text-sm text-perigo">{erros.geral}</p>}
      </div>
    </Modal>
  );
}
