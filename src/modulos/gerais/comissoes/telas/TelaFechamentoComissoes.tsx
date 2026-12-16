import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  CampoLeitura,
  Cartao,
  EstadoErro,
  Kpi,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  Tabela,
  juntarClasses,
  useAviso,
  type ColunaTabela,
} from '../../../../design-system';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { ultimosMeses } from '../../closer/servicos/codigosCloser';
import {
  autorizarFechamento,
  obterFechamento,
  type Fechamento,
  type ItemFechamento,
  type SituacaoFechamento,
} from '../servicos/servicoComissoesApi';

const SITUACAO: Record<SituacaoFechamento, string> = {
  aberto: 'Em apuração',
  anterior_aberto: 'Mês anterior pendente',
  pode_fechar: 'Aguardando autorização',
  fechado: 'Autorizado',
};
const diaMes = (iso: string) => (iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : iso);
const moeda = (n: number) => (n ? formatarMoedaBrl(n) : '—');

/** Fechamento do mês: quanto cada pessoa recebe; o Financeiro confere e autoriza depois que o período fecha. */
export default function TelaFechamentoComissoes() {
  const { notificar } = useAviso();
  const meses = ultimosMeses();
  const [mes, definirMes] = useState(meses[1].valor);
  const [dados, definirDados] = useState<Fechamento | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const [confirmando, definirConfirmando] = useState(false);
  const [enviando, definirEnviando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    definirCarregando(true);
    definirErro(null);
    obterFechamento(mes)
      .then((f) => !cancelado && definirDados(f))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => !cancelado && definirCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [mes, recarga]);

  async function autorizar() {
    definirEnviando(true);
    try {
      definirDados(await autorizarFechamento(mes));
      definirConfirmando(false);
      notificar({ tom: 'sucesso', titulo: 'Pagamento autorizado' });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível autorizar' });
    } finally {
      definirEnviando(false);
    }
  }

  if (erro && !dados) return <EstadoErro mensagem={erro} aoTentarNovamente={() => definirRecarga((n) => n + 1)} />;

  const itens = dados?.itens ?? [];
  const comSaldo = itens.some((i) => i.saldoAnterior);
  const rotuloMes = meses.find((m) => m.valor === mes)?.rotulo ?? mes;

  const colunas: ColunaTabela<ItemFechamento>[] = [
    {
      id: 'pessoa',
      cabecalho: 'Pessoa',
      ordenavel: true,
      valorOrdenacao: (i) => i.nome,
      renderizar: (i) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{i.nome}</p>
          {i.cargo && <p className="truncate text-xs text-texto-suave">{i.cargo}</p>}
        </div>
      ),
    },
    {
      id: 'comissoes',
      cabecalho: 'Comissões',
      alinhamento: 'direita',
      classeCelula: 'whitespace-nowrap tabular-nums',
      renderizar: (i) => (i.abaixo ? <Selo tom="alerta">Abaixo da 1ª faixa</Selo> : moeda(i.comissoes)),
    },
    { id: 'faixas', cabecalho: 'Faixas', alinhamento: 'direita', classeCelula: 'whitespace-nowrap tabular-nums', renderizar: (i) => moeda(i.faixas) },
    {
      id: 'descontos',
      cabecalho: 'Descontos',
      alinhamento: 'direita',
      classeCelula: 'whitespace-nowrap tabular-nums text-perigo',
      renderizar: (i) => moeda(i.descontos),
    },
    ...(comSaldo
      ? [
          {
            id: 'saldo',
            cabecalho: 'Saldo anterior',
            alinhamento: 'direita' as const,
            classeCelula: 'whitespace-nowrap tabular-nums text-perigo',
            renderizar: (i: ItemFechamento) => moeda(i.saldoAnterior),
          },
        ]
      : []),
    {
      id: 'total',
      cabecalho: 'A pagar',
      alinhamento: 'direita',
      ordenavel: true,
      valorOrdenacao: (i) => i.total,
      classeCelula: 'whitespace-nowrap tabular-nums font-semibold',
      renderizar: (i) => (
        <span className={juntarClasses(i.total < 0 && 'text-perigo')}>{formatarMoedaBrl(i.total < 0 ? i.total : i.pagar)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Fechamento do mês"
        trilha={['Início', 'Comissões', 'Fechamento do mês']}
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <Selecao aria-label="Mês" className="w-36" valor={mes} aoMudar={definirMes} opcoes={meses} />
            {dados?.situacao === 'pode_fechar' && (
              <Botao icone="check" onClick={() => definirConfirmando(true)} disabled={!itens.length}>
                Autorizar pagamento
              </Botao>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Kpi
          rotulo={dados?.pagamentoEm ? `Sai em ${diaMes(dados.pagamentoEm)}` : 'A pagar'}
          valor={formatarMoedaBrl(dados?.total ?? 0)}
          descricao={itens.length ? `${itens.length} ${itens.length === 1 ? 'pessoa' : 'pessoas'}` : undefined}
          lingueta="sucesso"
        />
        <Kpi
          rotulo="Situação"
          valor={dados ? SITUACAO[dados.situacao] : '—'}
          descricao={
            dados?.autorizacao
              ? `${dados.autorizacao.por} · ${diaMes(dados.autorizacao.em)}`
              : dados
                ? `${diaMes(dados.periodo.inicio)} a ${diaMes(dados.periodo.fim)}`
                : undefined
          }
          tom={dados?.situacao === 'fechado' ? 'sucesso' : dados?.situacao === 'anterior_aberto' ? 'alerta' : undefined}
        />
        <Kpi
          rotulo="Descontos"
          valor={formatarMoedaBrl(itens.reduce((t, i) => t + i.descontos + i.saldoAnterior, 0))}
          lingueta="perigo"
        />
      </div>

      <Cartao>
        <CabecalhoCartao titulo="Pessoas" />
        <Tabela
          dados={itens}
          colunas={colunas}
          obterChave={(i) => i.pessoaId}
          carregando={carregando}
          erro={erro}
          aoTentarNovamente={() => definirRecarga((n) => n + 1)}
          vazioTitulo="Nada a pagar no mês"
        />
      </Cartao>

      <Modal
        aberto={confirmando}
        aoFechar={() => !enviando && definirConfirmando(false)}
        titulo="Autorizar pagamento"
        tamanho="sm"
        rodape={
          <Botao carregando={enviando} onClick={() => void autorizar()}>
            Autorizar
          </Botao>
        }
      >
        {dados && (
          <ListaCamposLeitura colunas={2}>
            <CampoLeitura rotulo="Mês" valor={rotuloMes} />
            <CampoLeitura rotulo="Sai em" valor={diaMes(dados.pagamentoEm)} />
            <CampoLeitura rotulo="Total" valor={formatarMoedaBrl(dados.total)} destaque />
            <CampoLeitura rotulo="Pessoas" valor={String(itens.length)} />
          </ListaCamposLeitura>
        )}
      </Modal>
    </div>
  );
}
