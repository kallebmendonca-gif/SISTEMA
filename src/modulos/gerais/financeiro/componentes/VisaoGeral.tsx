import { useCallback, useEffect, useState } from 'react';
import {
  CabecalhoPagina,
  Chaves,
  Dinheiro,
  formatarDataBr,
  formatarMoedaBrl,
  GraficoColunas,
  GraficoRitmo,
  Icone,
  LinhaItem,
  Medidor,
  NoTopo,
  Painel,
  BotaoPilula,
  Progresso,
  Seta,
} from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { guardarEstado } from '../../../../nucleo/navegacao/estadoGuardado';
import type { EtapaReceber } from '../../cobranca/servicos/etapasReceber';
import { servicoCobrancaApi, type ListaBoletos, type ListaCobranca } from '../../cobranca/servicos/servicoCobrancaApi';
import { obterFechamento } from '../../comissoes/servicos/servicoComissoesApi';
import { hojeIso, limitesDoMes, mesAtual, NOMES_MESES } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, GastoMes, RespostaDre, RespostaFluxo, RespostaLancamentos, RespostaTesouraria, TipoLancamento } from '../tipos';
import { DespesasDoMes } from './DespesasDoMes';
import { ModalLancamento } from './ModalLancamento';

interface Dados {
  fluxo: RespostaFluxo | null;
  saldos: RespostaTesouraria | null;
  pagar: RespostaLancamentos | null;
  recebidos: RespostaLancamentos | null;
  semConta: number | null;
  aConciliar: number | null;
  dre: RespostaDre | null;
  gastos: GastoMes[] | null;
  boletos: ListaBoletos | null;
  clientes: ListaCobranca | null;
  lembretes: number | null;
  /** pessoas e valor do mês que fechou e espera autorização */
  comissoes: { pessoas: number; valor: number } | null;
}
const VAZIO: Dados = { fluxo: null, saldos: null, pagar: null, recebidos: null, semConta: null, aConciliar: null, dre: null, gastos: null, boletos: null, clientes: null, lembretes: null, comissoes: null };

const saudacao = (hora: number) => (hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite');
const dataPorExtenso = () => {
  const d = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return d[0].toUpperCase() + d.slice(1);
};
const contar = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

/** o Financeiro num olhar: o mês, o que pede alguém, o que vem pela frente e o que já entrou */
export function VisaoGeral({ configuracao, podeEditar }: { configuracao: ConfiguracaoFinanceiro; podeEditar: boolean }) {
  const { irPara } = useNavegacao();
  const usuario = useUsuarioAtual();
  const veCobranca = useModuloAlcancado('cobranca', 'cobranca:parcela:ver');
  const autorizaComissoes = useModuloAlcancado('comissoes', 'comissoes:fechamento:autorizar');
  const [d, definirD] = useState<Dados>(VAZIO);
  const [visao, definirVisao] = useState<'mes' | 'ano'>('ano');
  const [novo, definirNovo] = useState<TipoLancamento | null>(null);
  const mes = mesAtual();

  // cada painel aparece quando o dele chega; o que falhar não derruba os outros
  const carregar = useCallback(() => {
    let vivo = true;
    const por = <K extends keyof Dados>(chave: K, busca: Promise<Dados[K]>) =>
      void busca.then(
        (v) => vivo && definirD((a) => ({ ...a, [chave]: v })),
        () => undefined,
      );
    const { de, ate } = limitesDoMes(mes);
    por('fluxo', servicoFinanceiroApi.obterFluxo(de, ate));
    por('saldos', servicoFinanceiroApi.obterTesouraria(de, hojeIso()));
    por('pagar', servicoFinanceiroApi.listarLancamentos({ tipo: 'despesa', situacao: 'em_aberto' }, 3));
    por('recebidos', servicoFinanceiroApi.listarLancamentos({ tipo: 'receita', situacao: 'pago' }, 5));
    por('semConta', servicoFinanceiroApi.listarLancamentos({ conta: 'sem', situacao: 'pago' }, 1).then((r) => r.total));
    por('aConciliar', servicoFinanceiroApi.listarExtrato('pendente', '').then((r) => r.pendentes));
    por('dre', servicoFinanceiroApi.obterDre(Number(mes.slice(0, 4)), 'competencia', {}));
    por('gastos', servicoFinanceiroApi.obterGastos(mes).then((r) => r.itens));
    if (autorizaComissoes) {
      const [ano, m] = mes.split('-').map(Number);
      const anterior = m === 1 ? `${ano - 1}-12` : `${ano}-${String(m - 1).padStart(2, '0')}`;
      por('comissoes', obterFechamento(anterior).then((f) => ({ pessoas: f.situacao === 'pode_fechar' ? f.itens.length : 0, valor: f.total })));
    }
    if (veCobranca) {
      const recorte = { modulo: '', regiaoId: '', busca: '', pagina: 1 };
      por('boletos', servicoCobrancaApi.listarBoletos({ ...recorte, situacao: 'em_aberto' }));
      por('clientes', servicoCobrancaApi.listar({ ...recorte, ciclo: '', situacao: '' }));
      por('lembretes', servicoCobrancaApi.listarLembretes().then((r) => r.length));
    }
    return () => {
      vivo = false;
    };
  }, [mes, veCobranca, autorizaComissoes]);
  useEffect(() => carregar(), [carregar]);

  const abrirReceber = (etapa: EtapaReceber) => {
    guardarEstado('cobranca.etapa', etapa);
    irPara(veCobranca ? '/cobranca' : '/financeiro?aba=receber');
  };
  const abrirBancos = (parte: string) => {
    guardarEstado('bancos.parte', parte);
    irPara('/financeiro?aba=bancos');
  };

  const nomeMes = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  const entrou = d.fluxo?.dias.reduce((s, x) => s + x.entradas, 0) ?? 0;
  const falta = d.fluxo?.dias.reduce((s, x) => s + x.aReceber, 0) ?? 0;
  const previsto = entrou + falta;
  const parte = previsto ? entrou / previsto : 0;
  const atrasados = d.clientes?.contagem.atrasada ?? 0;
  const aConfirmar = d.clientes?.contagem.a_confirmar ?? 0;
  const contas = d.saldos?.contas ?? [];
  const saldo = contas.reduce((s, c) => s + c.saldo, 0) + (d.saldos?.semConta ?? 0);
  const boletos = d.boletos?.resumo;
  const receitas = d.dre?.resultado.receitas;
  const mesIndice = Number(mes.slice(5)) - 1;
  const proximos = (d.boletos?.boletos ?? []).slice(0, 9);

  // só diz que não há nada quando todas as consultas responderam
  const conferido = d.semConta !== null && d.aConciliar !== null && (!autorizaComissoes || d.comissoes !== null) && (!veCobranca || (d.clientes !== null && d.boletos !== null && d.lembretes !== null));
  const pendencias = [
    { id: 'atrasados', icone: 'alert-triangle', n: atrasados, titulo: contar(atrasados, 'cliente atrasado', 'clientes atrasados'), apoio: 'Cobrar', tom: 'alerta' as const, abrir: () => abrirReceber('atrasada') },
    { id: 'boleto', icone: 'file-plus', n: boletos?.a_gerar.quantos ?? 0, titulo: contar(boletos?.a_gerar.quantos ?? 0, 'parcela sem boleto', 'parcelas sem boleto'), apoio: formatarMoedaBrl(boletos?.a_gerar.valor ?? 0), abrir: () => abrirReceber('sem_boleto') },
    { id: 'lembretes', icone: 'message-circle', n: d.lembretes ?? 0, titulo: contar(d.lembretes ?? 0, 'lembrete para hoje', 'lembretes para hoje'), apoio: 'Enviar', abrir: () => abrirReceber('lembretes') },
    { id: 'confirmar', icone: 'check-circle', n: aConfirmar, titulo: contar(aConfirmar, 'cliente a confirmar', 'clientes a confirmar'), apoio: 'Confirmar', abrir: () => abrirReceber('a_confirmar') },
    { id: 'conta', icone: 'landmark', n: d.semConta ?? 0, titulo: contar(d.semConta ?? 0, 'valor sem conta', 'valores sem conta'), apoio: formatarMoedaBrl(d.saldos?.semConta ?? 0), abrir: () => abrirBancos('sem_conta') },
    { id: 'conciliar', icone: 'arrow-left-right', n: d.aConciliar ?? 0, titulo: contar(d.aConciliar ?? 0, 'item do extrato', 'itens do extrato'), apoio: 'Conciliar', abrir: () => abrirBancos('pendente') },
    { id: 'comissoes', icone: 'percent', n: d.comissoes?.pessoas ?? 0, titulo: 'Comissões a autorizar', apoio: formatarMoedaBrl(d.comissoes?.valor ?? 0), abrir: () => irPara('/financeiro/comissoes') },
  ].filter((p) => p.n > 0);

  return (
    <>
      <CabecalhoPagina titulo={`${saudacao(new Date().getHours())}, ${usuario?.nome.split(' ')[0] ?? ''}`} trilha={[dataPorExtenso()]} />
      {podeEditar && (
        <NoTopo lugar="seletores">
          <BotaoPilula icone="plus" onClick={() => definirNovo('despesa')}>
            Despesa
          </BotaoPilula>
          <BotaoPilula tom="escura" icone="plus" onClick={() => definirNovo('receita')}>
            Receita
          </BotaoPilula>
        </NoTopo>
      )}

      <div className="nova-colunas">
        <div className="nova-coluna">
          <Painel titulo="Saldo nas contas" acoes={<Seta rotulo="Abrir Bancos" aoClicar={() => irPara('/financeiro?aba=bancos')} />}>
            <div className="mt-3">
              <Dinheiro valor={d.saldos ? saldo : null} tamanho="lg" />
            </div>
            <p className="mt-2 text-xs text-texto-suave">{d.saldos ? contar(contas.length, 'conta', 'contas') : '\u00a0'}</p>
          </Painel>
          <Painel titulo="A pagar" acoes={<Seta rotulo="Abrir Pagar" aoClicar={() => irPara('/financeiro?aba=pagar')} />}>
            <div className="mt-3">
              <Dinheiro valor={d.pagar?.resumo.aPagar ?? null} tamanho="lg" />
            </div>
            <p className="mt-2 text-xs text-texto-suave">
              {!d.pagar ? '\u00a0' : d.pagar.total ? contar(d.pagar.total, 'conta em aberto', 'contas em aberto') : 'Nenhuma conta em aberto'}
            </p>
          </Painel>
          {veCobranca && (
            <Painel titulo="Carteira" acoes={<Seta rotulo="Abrir Boletos" aoClicar={() => abrirReceber('boletos')} />}>
              {boletos && <Medidor
                rotulo="A receber"
                partes={[
                  { rotulo: 'Vencidos', valor: boletos?.vencido.valor ?? 0, cor: 'var(--cor-perigo)' },
                  { rotulo: 'Em aberto', valor: boletos?.em_aberto.valor ?? 0, cor: 'var(--nova-forte)' },
                  { rotulo: 'Sem boleto', valor: boletos?.a_gerar.valor ?? 0, cor: 'var(--nova-meio)' },
                ]}
              />}
            </Painel>
          )}
          <Painel titulo="Últimos recebimentos">
            <div className="mt-2">
              {(d.recebidos?.itens ?? []).map((l) => (
                <LinhaItem
                  key={l.id}
                  icone="arrow-down"
                  titulo={l.beneficiario ?? l.descricao}
                  apoio={l.beneficiario ? l.descricao : (l.categoriaRotulo ?? undefined)}
                  valor={<span className="text-sucesso">+{formatarMoedaBrl(l.valor)}</span>}
                  valorApoio={l.pagoEm ? formatarDataBr(l.pagoEm) : undefined}
                />
              ))}
            </div>
            {!d.recebidos?.itens.length && <p className="nova-vazio">{d.recebidos ? 'Nenhum recebimento' : '—'}</p>}
          </Painel>
        </div>

        <div className="nova-coluna principal">
          <Painel heroi>
            <p className="rotulo">Recebido em {nomeMes}</p>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
              <Dinheiro valor={d.fluxo ? entrou : null} tamanho="xl" />
              {d.fluxo && <span className="fraco text-sm">de {formatarMoedaBrl(previsto)}</span>}
            </p>
            <div className="mt-6 flex items-center gap-4">
              <div className="flex-1">
                <Progresso parte={parte} rotulo="Parte do mês já recebida" />
              </div>
              <span className="text-sm font-medium tabular-nums">{Math.round(parte * 100)}%</span>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">
                <strong className="font-medium tabular-nums">{d.fluxo ? formatarMoedaBrl(falta) : '—'}</strong> <span className="fraco">por receber</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <BotaoPilula tom="vidro" onClick={() => abrirReceber('a_vencer')}>
                  A vencer
                </BotaoPilula>
                <BotaoPilula tom="papel" onClick={() => abrirReceber(atrasados ? 'atrasada' : 'todos')}>
                  {atrasados ? 'Cobrar atrasados' : 'Ver clientes'}
                </BotaoPilula>
              </div>
            </div>
          </Painel>

          <Painel
            titulo={visao === 'ano' ? `Receitas de ${mes.slice(0, 4)}` : 'Caixa do mês'}
            acoes={
              <Chaves
                rotulo="Período"
                valor={visao}
                aoMudar={definirVisao}
                opcoes={[
                  { id: 'mes', rotulo: 'Mês' },
                  { id: 'ano', rotulo: 'Ano' },
                ]}
              />
            }
          >
            <div className="mt-1">
              <Dinheiro valor={visao === 'ano' ? (receitas?.total ?? null) : (d.fluxo?.dias.at(-1)?.saldoPrevisto ?? null)} tamanho="md" />
              <span className="ml-2 text-sm text-texto-suave">{visao === 'ano' ? 'por competência' : 'previstos no fim do mês'}</span>
            </div>
            {visao === 'ano' ? (
              <GraficoColunas nome="Receitas" destaque={mesIndice} dados={NOMES_MESES.map((rotulo, i) => ({ rotulo, valor: receitas?.valores[i] ?? 0 }))} />
            ) : (
              <GraficoRitmo
                rotulos={{ feito: 'Saldo', previsto: 'Previsto' }}
                dados={(d.fluxo?.dias ?? []).map((x) => ({ rotulo: formatarDataBr(x.data).slice(0, 5), feito: x.saldo, previsto: x.saldoPrevisto }))}
              />
            )}
          </Painel>

          {d.gastos && <DespesasDoMes mes={mes} itens={d.gastos} />}
        </div>

        <div className="nova-coluna">
          <Painel titulo="Precisa de você" quantos={pendencias.length}>
            <div className="mt-2">
              {pendencias.map((p) => (
                <LinhaItem key={p.id} icone={p.icone} titulo={p.titulo} apoio={p.apoio} tom={p.tom} aoClicar={p.abrir} valor={<Icone nome="chevron-right" tamanho={16} />} />
              ))}
            </div>
            {!pendencias.length && <p className="nova-vazio">{conferido ? 'Tudo resolvido' : '—'}</p>}
          </Painel>
          {veCobranca && (
            <Painel titulo="Próximos vencimentos" acoes={<Seta rotulo="Ver todos" aoClicar={() => abrirReceber('a_vencer')} />}>
              <div className="mt-2">
                {proximos.map((b) => (
                  <LinhaItem
                    key={b.id}
                    titulo={b.clienteNome}
                    apoio={b.descricao}
                    valor={formatarMoedaBrl(b.valor)}
                    valorApoio={b.vencimento ? formatarDataBr(b.vencimento) : undefined}
                    aoClicar={() => irPara(`/cobranca/clientes/${b.clienteId}`)}
                  />
                ))}
              </div>
              {!proximos.length && <p className="nova-vazio">{d.boletos ? 'Nada a vencer' : '—'}</p>}
            </Painel>
          )}
        </div>
      </div>

      <ModalLancamento
        aberto={novo !== null}
        lancamento={null}
        tipoNovo={novo ?? 'receita'}
        configuracao={configuracao}
        podeEditar={podeEditar}
        aoFechar={() => definirNovo(null)}
        aoMudar={carregar}
      />
    </>
  );
}
