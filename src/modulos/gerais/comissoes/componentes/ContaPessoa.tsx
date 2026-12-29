import { Dinheiro, EstadoCarregando, formatarDataBr, formatarMoedaBrl } from '../../../../design-system';
import type { ContaDoMes } from '../servicos/pessoasDoMes';
import { GATILHOS, type Lancamento, type SituacaoLancamento } from '../servicos/servicoComissoesApi';

const SITUACAO: Record<SituacaoLancamento, string> = { aguardando: 'Aguardando', liberado: 'No mês', pago: 'Pago', cancelado: 'Cancelado' };
const MOMENTO: Record<string, string> = { ...Object.fromEntries(GATILHOS.map((g) => [g.valor, g.rotulo])), cancelamento: 'Cancelamento' };

/** quanto a pessoa recebe no mês, de onde vem cada parte, a faixa da meta e os lançamentos */
export function ContaPessoa({ conta, aoAbrirVenda }: { conta: ContaDoMes | null; aoAbrirVenda?: (vendaId: string) => void }) {
  if (!conta)
    return (
      <div className="conta">
        <EstadoCarregando />
      </div>
    );
  const { detalhe } = conta;
  const faixa = detalhe?.faixa ?? null;
  const proxima = faixa?.faixas.find((f) => !f.atingida);
  const teto = Math.max(1, ...(faixa?.faixas ?? []).map((f) => f.percentual));

  return (
    <div className="conta">
      <header>
        <div>
          <h2>{conta.nome}</h2>
          {conta.cargo && <p>{conta.cargo}</p>}
        </div>
        <div className="total">
          <Dinheiro valor={conta.receber} tamanho="xl" />
          <p>{`${conta.autorizado ? 'Autorizado · sai' : 'Sai'} em ${formatarDataBr(conta.pagamentoEm)}`}</p>
        </div>
      </header>

      <dl className="partes">
        {conta.partes.map((p) => (
          <div key={p.rotulo}>
            <dt>{p.rotulo}</dt>
            <dd>{formatarMoedaBrl(p.valor)}</dd>
          </div>
        ))}
        {detalhe && (
          <div data-previsto>
            <dt>Aguardando{detalhe.aguardandoQtd > 0 && ` (${detalhe.aguardandoQtd})`}</dt>
            <dd>{formatarMoedaBrl(detalhe.aguardando)}</dd>
          </div>
        )}
      </dl>
      {conta.abaixo && <p className="aviso">Abaixo da 1ª faixa: as comissões do mês não são pagas</p>}

      {detalhe && (
        <div className="origem" data-sem-meta={!faixa || undefined}>
          {faixa && (
            <section aria-label="Meta do mês">
              <h3>
                Meta do mês{' '}
                <b>
                  {faixa.realizado}/{faixa.meta}
                  {faixa.meta > 0 && ` · ${Math.round((faixa.realizado / faixa.meta) * 100)}%`}
                </b>
              </h3>
              <ol>
                {faixa.faixas.map((f) => (
                  <li key={f.percentual} data-atingida={f.atingida || undefined}>
                    <strong>{formatarMoedaBrl(f.total)}</strong>
                    <small>
                      {f.marco} × {formatarMoedaBrl(f.valor)}
                    </small>
                    <i aria-hidden="true" style={{ height: `${(f.percentual / teto) * 100}%` }} />
                    <span>{f.percentual}%</span>
                  </li>
                ))}
              </ol>
              {proxima && faixa.meta > 0 && (
                <p>
                  Faltam {Math.max(proxima.marco - faixa.realizado, 0)} para {formatarMoedaBrl(proxima.total)}
                </p>
              )}
            </section>
          )}
          <section aria-label="Lançamentos">
            <h3>
              Lançamentos <b>{detalhe.lancamentos.length}</b>
            </h3>
            {detalhe.lancamentos.length ? (
              <ul>
                {detalhe.lancamentos.map((l) => (
                  <li key={l.id}>
                    <LinhaLancamento l={l} aoAbrir={aoAbrirVenda && (() => aoAbrirVenda(l.vendaId))} />
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nenhum lançamento no mês</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function LinhaLancamento({ l, aoAbrir }: { l: Lancamento; aoAbrir?: () => void }) {
  const conteudo = (
    <>
      <time dateTime={l.data}>{formatarDataBr(l.data).slice(0, 5)}</time>
      <span>
        <strong>{l.clienteNome}</strong>
        <small>
          {l.produtoNome} · {MOMENTO[l.gatilho] ?? l.gatilho}
        </small>
      </span>
      <em data-situacao={l.situacao}>{SITUACAO[l.situacao]}</em>
      <b data-situacao={l.situacao}>{formatarMoedaBrl(l.valor)}</b>
    </>
  );
  return aoAbrir ? (
    <button type="button" className="lancamento" onClick={aoAbrir}>
      {conteudo}
    </button>
  ) : (
    <div className="lancamento">{conteudo}</div>
  );
}
