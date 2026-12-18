import { useEffect, useState } from 'react';
import {
  CabecalhoCartao,
  CabecalhoPagina,
  Cartao,
  CorpoCartao,
  EstadoErro,
  Kpi,
  Selecao,
  Selo,
  Tabela,
  juntarClasses,
  type ColunaTabela,
  type TomSemantico,
} from '../../../../design-system';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ultimosMeses } from '../../closer/servicos/codigosCloser';
import { GATILHOS, obterGanhos, type Ganhos, type Lancamento, type SituacaoLancamento } from '../servicos/servicoComissoesApi';

const SITUACAO: Record<SituacaoLancamento, { rotulo: string; tom: TomSemantico }> = {
  aguardando: { rotulo: 'Aguardando', tom: 'alerta' },
  liberado: { rotulo: 'No mês', tom: 'sucesso' },
  pago: { rotulo: 'Pago', tom: 'neutro' },
  cancelado: { rotulo: 'Cancelado', tom: 'perigo' },
};
const MOMENTO: Record<string, string> = {
  ...Object.fromEntries(GATILHOS.map((g) => [g.valor, g.rotulo])),
  cancelamento: 'Cancelamento',
};
const diaMes = (iso: string) => (iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : iso);

/** Meus ganhos: o que sai no dia de pagamento, o que aguarda a pasta ou a validação e a faixa da meta do mês. */
export default function TelaMeusGanhos() {
  const { irPara } = useNavegacao();
  const veVendas = usePermissao('closer:venda:ver');
  const meses = ultimosMeses();
  const [mes, definirMes] = useState(meses[0].valor);
  const [pessoaId, definirPessoaId] = useState('');
  const [ganhos, definirGanhos] = useState<Ganhos | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);

  useEffect(() => {
    let cancelado = false;
    definirCarregando(true);
    definirErro(null);
    obterGanhos(mes, pessoaId)
      .then((g) => !cancelado && definirGanhos(g))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => !cancelado && definirCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [mes, pessoaId, recarga]);

  if (erro && !ganhos) return <EstadoErro mensagem={erro} aoTentarNovamente={() => definirRecarga((n) => n + 1)} />;

  const t = ganhos?.totais;
  const faixa = ganhos?.faixa ?? null;
  const proxima = faixa?.faixas.find((f) => !f.atingida) ?? null;
  const percentual = faixa && faixa.meta > 0 ? Math.round((faixa.realizado / faixa.meta) * 100) : null;

  const colunas: ColunaTabela<Lancamento>[] = [
    { id: 'data', cabecalho: 'Data', classeCelula: 'whitespace-nowrap tabular-nums', renderizar: (l) => diaMes(l.data) },
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      renderizar: (l) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{l.clienteNome}</p>
          <p className="truncate text-xs text-texto-suave">{l.produtoNome}</p>
        </div>
      ),
    },
    { id: 'momento', cabecalho: 'Momento', renderizar: (l) => MOMENTO[l.gatilho] ?? l.gatilho },
    {
      id: 'situacao',
      cabecalho: 'Situação',
      renderizar: (l) => <Selo tom={SITUACAO[l.situacao].tom}>{SITUACAO[l.situacao].rotulo}</Selo>,
    },
    {
      id: 'valor',
      cabecalho: 'Valor',
      alinhamento: 'direita',
      classeCelula: 'whitespace-nowrap tabular-nums',
      renderizar: (l) => (
        <span className={juntarClasses(l.valor < 0 && 'text-perigo', l.situacao === 'cancelado' && 'text-texto-suave line-through')}>
          {formatarMoedaBrl(l.valor)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={ganhos && ganhos.pessoas.length ? ganhos.pessoa.nome : 'Meus ganhos'}
        trilha={['Início', 'Comissões', 'Meus ganhos']}
        seletores={
          <div className="flex flex-wrap items-center gap-2">
            {ganhos && ganhos.pessoas.length > 0 && (
              <Selecao
                aria-label="Pessoa"
                className="w-56"
                valor={pessoaId || ganhos.pessoa.id}
                aoMudar={definirPessoaId}
                opcoes={(ganhos.pessoas.some((p) => p.id === ganhos.pessoa.id)
                  ? ganhos.pessoas
                  : [{ id: ganhos.pessoa.id, nome: ganhos.pessoa.nome }, ...ganhos.pessoas]
                ).map((p) => ({ valor: p.id, rotulo: p.nome }))}
              />
            )}
            <Selecao aria-label="Mês" className="w-36" valor={mes} aoMudar={definirMes} opcoes={meses} />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Kpi
          rotulo={ganhos?.pagamentoEm ? `${ganhos.autorizado ? 'Autorizado · sai' : 'Sai'} em ${diaMes(ganhos.pagamentoEm)}` : 'A receber'}
          valor={formatarMoedaBrl(t?.receber ?? 0)}
          descricao={
            t && (t.faixas || t.descontos || t.saldoAnterior)
              ? [
                  `Comissões ${formatarMoedaBrl(t.comissoes)}`,
                  t.faixas ? `faixas ${formatarMoedaBrl(t.faixas)}` : '',
                  t.descontos ? `descontos ${formatarMoedaBrl(t.descontos)}` : '',
                  t.saldoAnterior ? `saldo anterior ${formatarMoedaBrl(t.saldoAnterior)}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
          lingueta="sucesso"
        />
        <Kpi
          rotulo="Aguardando"
          valor={formatarMoedaBrl(t?.aguardando ?? 0)}
          descricao={t?.aguardandoQtd ? `${t.aguardandoQtd} ${t.aguardandoQtd === 1 ? 'lançamento' : 'lançamentos'}` : undefined}
        />
        <Kpi
          rotulo="Meta do mês"
          valor={percentual === null ? '—' : `${percentual}%`}
          descricao={
            faixa
              ? `${faixa.realizado}/${faixa.meta}${proxima ? ` · faltam ${Math.max(proxima.marco - faixa.realizado, 0)} para +${formatarMoedaBrl(proxima.total)}` : ''}`
              : undefined
          }
          lingueta="primaria"
        />
      </div>

      {faixa && (
        <Cartao>
          <CabecalhoCartao
            titulo="Faixas da meta"
            acoes={faixa.abaixo ? <Selo tom="alerta">Abaixo da 1ª faixa</Selo> : undefined}
          />
          <CorpoCartao>
            <div className="flex flex-wrap gap-2">
              {faixa.faixas.map((f) => (
                <div
                  key={f.percentual}
                  className={juntarClasses(
                    'rounded-xl border px-3 py-2 text-sm',
                    f.atingida ? 'border-primaria bg-primaria/10' : 'border-borda',
                  )}
                >
                  <p className="font-semibold text-texto">{f.percentual}%</p>
                  <p className="tabular-nums text-texto-suave">
                    {f.marco} × {formatarMoedaBrl(f.valor)} = {formatarMoedaBrl(f.total)}
                  </p>
                </div>
              ))}
            </div>
          </CorpoCartao>
        </Cartao>
      )}

      <Cartao>
        <CabecalhoCartao titulo="Lançamentos" />
        <Tabela
          dados={ganhos?.lancamentos ?? []}
          colunas={colunas}
          obterChave={(l) => l.id}
          carregando={carregando}
          erro={erro}
          aoTentarNovamente={() => definirRecarga((n) => n + 1)}
          vazioTitulo="Nenhum lançamento no mês"
          aoClicarLinha={veVendas ? (l) => irPara(`/closer/vendas/${l.vendaId}`) : undefined}
        />
      </Cartao>
    </div>
  );
}
