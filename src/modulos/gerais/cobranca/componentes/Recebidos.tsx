import { useEffect, useRef, useState } from 'react';
import {
  Botao,
  ClienteFila,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  ColunasVidro,
  Dinheiro,
  Filtros,
  formatarDataBr,
  formatarMoedaBrl,
  Icone,
  MalhaPontos,
  Modal,
  Selecao,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela, PropriedadesFiltros } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { servicoFinanceiroApi } from '../../financeiro/servicos/servicoFinanceiroApi';
import { listarRecebidos, mesesSeguidos, somarMeses, type ListaRecebidos, type Recebido, type RegistroRecebido } from '../servicos/recebidos';
import { ROTULO_FORMA } from '../servicos/servicoCobrancaApi';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (mes: string) => `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;
const pagamentos = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pagamento' : 'pagamentos'}`;
const mesDeHoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** automático ou manual e, no manual, quem registrou */
const registroDe = (r: Recebido) => (r.registro === 'manual' ? `Manual${r.registradoPor ? ` · ${r.registradoPor}` : ''}` : 'Automático');

/** O que já entrou no mês, pelo automático e pelo manual, e a visão de todos os meses. */
export function Recebidos({ filtro, barra, aoAbrirOutras }: { filtro: { modulo: string; regiaoId: string; busca: string }; barra: PropriedadesFiltros; aoAbrirOutras: () => void }) {
  const { irPara } = useNavegacao();
  const { modulo, regiaoId, busca } = filtro;
  const [registro, definirRegistro] = useEstadoGuardado<RegistroRecebido | ''>('recebidos.forma', '');
  const [mes, definirMes] = useEstadoGuardado('recebidos.mes', mesDeHoje());
  const [porMes, definirPorMes] = useEstadoGuardado('recebidos.porMes', false);
  const [pagina, definirPagina] = useEstadoGuardado('recebidos.pagina', 1);
  const [dados, definirDados] = useState<ListaRecebidos | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const [semConta, definirSemConta] = useState<Recebido | null>(null);
  const guardarRolagem = useRolagemGuardada('recebidos', !carregando);

  const recorte = [registro, mes, modulo, regiaoId, busca].join('|');
  const recorteAnterior = useRef(recorte);
  useEffect(() => {
    if (recorte === recorteAnterior.current) return;
    recorteAnterior.current = recorte;
    definirPagina(1);
  }, [recorte, definirPagina]);

  useEffect(() => {
    let cancelado = false;
    definirCarregando(true);
    definirErro(null);
    listarRecebidos({ registro, mes, modulo, regiaoId, busca, pagina })
      .then((r) => !cancelado && definirDados(r))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => !cancelado && definirCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [registro, mes, modulo, regiaoId, busca, pagina, recarga]);

  const podeEscolher = Boolean(dados?.contas.length);
  const contaDe = (r: Recebido) =>
    r.semConta.length && podeEscolher ? (
      <Botao
        variante="secundaria"
        tamanho="sm"
        icone="landmark"
        onClick={(e) => {
          e.stopPropagation();
          definirSemConta(r);
        }}
      >
        Escolher conta
      </Botao>
    ) : r.semConta.length ? (
      <span className="text-perigo">Sem conta</span>
    ) : (
      <span className="text-texto-suave">{r.conta ?? '—'}</span>
    );

  const colunas: ColunaTabela<Recebido>[] = [
    {
      id: 'data',
      cabecalho: 'Pago em',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (r) => <span className="tabular-nums">{formatarDataBr(r.pagoEm)}</span>,
    },
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      classeCelula: COLUNA_CLIENTE_FILA,
      renderizar: (r) => (
        <ClienteFila
          nome={r.clienteNome ?? r.descricao}
          apoio={r.clienteNome ? r.descricao : 'Outra receita'}
          noCelular={
            <div className="space-y-1.5 text-xs text-texto-suave">
              <p>{`${formatarDataBr(r.pagoEm)} · ${registroDe(r)}`}</p>
              {r.semConta.length > 0 && contaDe(r)}
            </div>
          }
        />
      ),
    },
    {
      id: 'registro',
      cabecalho: 'Registro',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (r) => (
        <>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <i className="nova-registro" data-manual={r.registro === 'manual' || undefined} aria-hidden="true" />
            {registroDe(r)}
          </span>
          {r.forma && r.forma !== 'nao_informada' && <span className="block text-xs text-texto-suave">{ROTULO_FORMA[r.forma]}</span>}
        </>
      ),
    },
    {
      id: 'conta',
      cabecalho: 'Conta',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (r) => (
        <>
          {contaDe(r)}
          {r.creditoEm && <span className="block whitespace-nowrap text-xs text-texto-suave">Crédito previsto para {formatarDataBr(r.creditoEm)}</span>}
        </>
      ),
    },
    {
      id: 'valor',
      cabecalho: 'Valor',
      alinhamento: 'direita',
      renderizar: (r) => <span className="whitespace-nowrap font-semibold tabular-nums text-texto">{formatarMoedaBrl(r.valor)}</span>,
    },
  ];

  const total = dados && dados.automatico.valor + dados.manual.valor;
  const meses = mesesSeguidos(dados?.meses ?? []);

  return (
    <div className="space-y-4">
      <section className="nova-painel nova-noite nova-entrou" aria-label="Recebidos">
        <div className="resumo">
          <div className="mes">
            <button type="button" aria-label="Mês anterior" onClick={() => definirMes(somarMeses(mes, -1))}>
              <Icone nome="chevron-left" tamanho={16} />
            </button>
            <span aria-live="polite">{nomeMes(mes)}</span>
            <button type="button" aria-label="Próximo mês" disabled={mes >= mesDeHoje()} onClick={() => definirMes(somarMeses(mes, 1))}>
              <Icone nome="chevron-right" tamanho={16} />
            </button>
          </div>
          <Dinheiro valor={total} tamanho="xl" />
          <p>{dados ? pagamentos(dados.automatico.quantos + dados.manual.quantos) : ' '}</p>
          <button type="button" aria-pressed={porMes} onClick={() => definirPorMes(!porMes)}>
            <Icone nome="calendar" tamanho={15} />
            Todos os meses
          </button>
        </div>
        {porMes ? (
          <MalhaPontos
            rotulo="Pagamentos por mês"
            ativo={mes}
            aoEscolher={(m) => m && definirMes(m)}
            pontos={meses.map((m, i) => ({
              id: m.mes,
              rotulo: MESES[Number(m.mes.slice(5)) - 1].slice(0, 3),
              grupo: i === 0 || m.mes.endsWith('-01') ? m.mes.slice(0, 4) : undefined,
              nome: `${nomeMes(m.mes)}: ${pagamentos(m.quantos)}, ${formatarMoedaBrl(m.valor)}`,
              valor: m.valor,
            }))}
          />
        ) : (
          <ColunasVidro
            rotulo="Forma de registro"
            ativo={registro}
            aoEscolher={(id) => definirRegistro(id as RegistroRecebido | '')}
            colunas={[
              { id: 'automatico', nome: 'Automático', valor: dados?.automatico.valor ?? null, apoio: pagamentos(dados?.automatico.quantos ?? 0), conteudo: 'feixes' },
              { id: 'manual', nome: 'Manual', valor: dados?.manual.valor ?? null, apoio: pagamentos(dados?.manual.quantos ?? 0), conteudo: 'liquido' },
            ]}
          />
        )}
      </section>

      <Filtros {...barra} />
      <Tabela
        contagem={false}
        dados={dados?.itens ?? []}
        colunas={colunas}
        obterChave={(r) => r.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => definirRecarga((n) => n + 1)}
        paginacaoExterna={{ pagina: dados?.pagina ?? 1, porPagina: dados?.porPagina ?? 50, total: dados?.total ?? 0, aoMudarPagina: definirPagina }}
        aoClicarLinha={(r) => {
          if (!r.clienteId) return aoAbrirOutras();
          guardarRolagem();
          irPara(`/cobranca/clientes/${r.clienteId}`);
        }}
        vazioTitulo="Nenhum pagamento"
      />
      {semConta && (
        <ModalConta
          recebido={semConta}
          contas={dados?.contas ?? []}
          aoFechar={() => definirSemConta(null)}
          aoSalvar={() => {
            definirSemConta(null);
            definirRecarga((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

/** a conta em que o pagamento entrou: vale para todos os lançamentos dele */
function ModalConta({ recebido, contas, aoFechar, aoSalvar }: { recebido: Recebido; contas: ListaRecebidos['contas']; aoFechar: () => void; aoSalvar: () => void }) {
  const { notificar } = useAviso();
  const [conta, definirConta] = useState('');
  const [salvando, definirSalvando] = useState(false);

  async function salvar() {
    definirSalvando(true);
    try {
      for (const id of recebido.semConta) await servicoFinanceiroApi.atualizarLancamento(id, { contaId: conta });
      notificar({ tom: 'sucesso', titulo: 'Conta salva' });
      aoSalvar();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Conta do pagamento"
      tamanho="sm"
      rodape={
        <Botao icone="check" carregando={salvando} disabled={!conta} onClick={() => void salvar()}>
          Salvar
        </Botao>
      }
    >
      <div className="space-y-4">
        <div className="text-sm">
          <p className="font-medium text-texto">{recebido.clienteNome ?? recebido.descricao}</p>
          <p className="text-texto-suave">{`${formatarMoedaBrl(recebido.valor)} · ${formatarDataBr(recebido.pagoEm)}`}</p>
        </div>
        <Selecao rotulo="Conta" valor={conta} aoMudar={definirConta} opcoes={[{ valor: '', rotulo: 'Selecione' }, ...contas.map((c) => ({ valor: c.id, rotulo: c.rotulo }))]} />
      </div>
    </Modal>
  );
}
