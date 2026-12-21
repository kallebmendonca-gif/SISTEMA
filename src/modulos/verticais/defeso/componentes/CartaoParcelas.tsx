import { useMemo } from 'react';
import {
  Botao,
  Campo,
  CartaoEditavel,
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
  ROTULO_FORMA_PAGAMENTO,
  ROTULO_SITUACAO_PARCELA,
  TOM_SITUACAO_PARCELA,
} from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { CobrancaServico } from '../tipos';

const moeda = (v: number | null) =>
  v === null ? '—' : formatarMoedaSimples(v);
const data = (v: string | null) => (v ? formatarDataIsoBr(v) : '—');

interface RascunhoParcela {
  numero: number;
  previstoEm: string;
}

interface Props {
  servicoId: string;
  cobranca: CobrancaServico;
  /** a data prevista é do requerimento; recebimento, valor e pagamentos são da Cobrança */
  podeEditar: boolean;
  aoAbrirCobranca?: () => void;
  aoMudar: () => Promise<void>;
}

/** As parcelas do benefício como a Cobrança as vê; aqui só se informa a data prevista. */
export function CartaoParcelas({
  servicoId,
  cobranca,
  podeEditar,
  aoAbrirCobranca,
  aoMudar,
}: Props) {
  const { notificar } = useAviso();
  const { parcelas, pagamentos, veValores } = cobranca;

  const valorSalvo = useMemo<RascunhoParcela[]>(
    () => parcelas.map((p) => ({ numero: p.numero, previstoEm: p.previstoEm ?? '' })),
    [parcelas],
  );
  const edicao = useModoEdicao(valorSalvo);

  async function salvar() {
    edicao.definirSalvando(true);
    edicao.definirErroGeral(null);
    edicao.definirErros({});
    try {
      for (const item of edicao.rascunho) {
        const orig = valorSalvo.find((v) => v.numero === item.numero);
        if (!orig || orig.previstoEm === item.previstoEm) continue;
        try {
          await servicoDefesoApi.salvarPrevisto(servicoId, item.numero, item.previstoEm);
        } catch (e) {
          if (e instanceof ErroApi && e.campos?.previsto_em) {
            edicao.definirErros({ [`parcela.${item.numero}`]: e.campos.previsto_em });
          }
          throw e;
        }
      }
      edicao.concluir(edicao.rascunho);
      notificar({ tom: 'sucesso', titulo: 'Datas previstas salvas' });
      await aoMudar();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Erro ao salvar';
      edicao.definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      edicao.definirSalvando(false);
    }
  }

  const deve = cobranca.deve ?? 0;

  function tabela(emEdicao: boolean) {
    return (
      <div className="overflow-x-auto rounded-padrao border border-borda">
        <table className="w-full text-sm">
          <thead className="bg-superficie-elevada text-xs text-texto-suave">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Nº</th>
              <th className="px-3 py-2 text-left font-medium">Previsto</th>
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
              const item = edicao.rascunho.find((r) => r.numero === p.numero);
              return (
                <tr key={p.numero}>
                  <td className="px-3 py-2 font-semibold tabular-nums">{p.numero}</td>
                  <td className="px-3 py-1.5 tabular-nums">
                    {emEdicao && item ? (
                      <Campo
                        aria-label={`Previsto da parcela ${p.numero}`}
                        tipo="data"
                        className="w-40"
                        disabled={edicao.salvando}
                        valor={item.previstoEm}
                        aoMudar={(v) => {
                          edicao.atualizar((atual) =>
                            atual.map((x) => (x.numero === p.numero ? { ...x, previstoEm: v } : x)),
                          );
                          edicao.limparErro(`parcela.${p.numero}`);
                        }}
                        erro={edicao.erros[`parcela.${p.numero}`]}
                      />
                    ) : (
                      data(p.previstoEm)
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{data(p.recebidoEm)}</td>
                  <td className="px-3 py-2 tabular-nums">{data(p.vencimento)}</td>
                  <td className="px-3 py-2">
                    <Selo tom={TOM_SITUACAO_PARCELA[p.situacao]}>
                      {p.situacao === 'atrasada'
                        ? `${p.diasAtraso} ${p.diasAtraso === 1 ? 'dia' : 'dias'}`
                        : ROTULO_SITUACAO_PARCELA[p.situacao]}
                    </Selo>
                  </td>
                  {veValores && (
                    <>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {p.valor === null ? 'A definir' : moeda(p.valor)}
                        {p.itens.map((x, k) => (
                          <span key={k} className="block text-xs text-texto-suave">
                            {x.tipo === 'desconto' ? '−' : '+'} {moeda(x.valor)} {x.descricao}
                          </span>
                        ))}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {encargos > 0 ? moeda(encargos) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {p.pago ? moeda(p.pago) : '—'}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-semibold tabular-nums ${
                          p.situacao === 'atrasada' ? 'text-perigo' : 'text-texto'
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
    <CartaoEditavel
      titulo="Parcelas e pagamento"
      acoesCabecalho={
        aoAbrirCobranca ? (
          <Botao tamanho="sm" variante="secundaria" icone="external-link" onClick={aoAbrirCobranca}>
            Cobrança
          </Botao>
        ) : undefined
      }
      podeEditar={podeEditar}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={tabela(false)}
      edicao={tabela(true)}
      rodapeExtra={
        veValores ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm">
              <span className="text-texto-suave">
                {cobranca.saldoAnterior ? `Saldo de ciclos anteriores ${moeda(cobranca.saldoAnterior)}` : ''}
              </span>
              <span className={`text-base font-semibold tabular-nums ${deve > 0 ? 'text-perigo' : 'text-sucesso'}`}>
                {deve > 0 ? `Deve ${moeda(deve)}` : 'Em dia'}
              </span>
            </div>
            {pagamentos.length > 0 && (
              <ul className="divide-y divide-borda rounded-padrao border border-borda text-sm">
                {pagamentos.map((g) => (
                  <li key={g.id} className="px-3 py-2">
                    <p className="font-medium tabular-nums text-texto">
                      {moeda(g.valor)} · {formatarDataIsoBr(g.pagoEm)}
                      <span className="ml-2 text-xs font-normal text-texto-suave">
                        {g.parcela ? `parcela ${g.parcela}` : ''} · {ROTULO_FORMA_PAGAMENTO[g.forma] ?? g.forma}
                      </span>
                    </p>
                    {g.registradoPor && <p className="text-xs text-texto-suave">{g.registradoPor}</p>}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : undefined
      }
    />
  );
}
