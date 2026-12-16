import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  Filtros,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import { TIPOS_PRAZO } from '../servicos/codigosJudicial';
import { CartaoComunicacoesDjen } from '../componentes/CartaoComunicacoesDjen';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { OpcaoAdvogado, RespostaUrgencias } from '../tipos';

const TIPOS_NOTIFICACAO: Record<string, string> = {
  publicacao: 'Publicação',
  intimacao: 'Intimação',
  movimentacao: 'Movimentação',
};

const PERIODOS = [
  { valor: '7', rotulo: 'Próximos 7 dias' },
  { valor: '15', rotulo: 'Próximos 15 dias' },
  { valor: '30', rotulo: 'Próximos 30 dias' },
];

interface LinhaUrgencia {
  chave: string;
  processoId: string;
  data: string;
  hora: string | null;
  tipo: string;
  texto: string;
  atrasado: boolean;
  nova: boolean;
  clienteNome: string;
  numero: string | null;
  advogadoNome: string | null;
}

/** prazos e audiências que vencem (ou venceram) e intimações novas, por advogado */
export default function TelaUrgenciasJudicial() {
  const { irPara } = useNavegacao();
  const [dias, definirDias] = useState('7');
  const [advogado, definirAdvogado] = useState('');
  const [busca, definirBusca] = useState('');
  const [advogados, definirAdvogados] = useState<OpcaoAdvogado[]>([]);
  const [dados, definirDados] = useState<RespostaUrgencias | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      definirDados(
        await servicoJudicialApi.listarUrgencias(Number(dias), advogado || undefined),
      );
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, [dias, advogado]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    servicoJudicialApi.listarAdvogados().then(definirAdvogados).catch(() => undefined);
  }, []);

  const linhas = useMemo<LinhaUrgencia[]>(() => {
    if (!dados) return [];
    const todas: LinhaUrgencia[] = [
      ...dados.prazos.map((z) => ({
        chave: `p-${z.id}`,
        processoId: z.processoId,
        data: z.data,
        hora: z.hora,
        tipo: TIPOS_PRAZO[z.tipo],
        texto: z.descricao,
        atrasado: z.atrasado,
        nova: false,
        clienteNome: z.clienteNome,
        numero: z.numero,
        advogadoNome: z.advogadoNome,
      })),
      ...dados.notificacoes.map((n) => ({
        chave: `n-${n.id}`,
        processoId: n.processoId,
        data: n.data,
        hora: null,
        tipo: TIPOS_NOTIFICACAO[n.tipo] ?? n.tipo,
        texto: n.titulo,
        atrasado: false,
        nova: true,
        clienteNome: n.clienteNome,
        numero: n.numero,
        advogadoNome: n.advogadoNome,
      })),
    ];
    const termo = busca.trim().toLowerCase();
    return todas
      .filter(
        (l) =>
          !termo ||
          l.clienteNome.toLowerCase().includes(termo) ||
          (l.numero ?? '').includes(termo) ||
          l.texto.toLowerCase().includes(termo),
      )
      .sort((a, b) => a.data.localeCompare(b.data) || (a.hora ?? '').localeCompare(b.hora ?? ''));
  }, [dados, busca]);

  const colunas = useMemo<ColunaTabela<LinhaUrgencia>[]>(
    () => [
      {
        id: 'data',
        cabecalho: 'Data',
        renderizar: (l) => (
          <div className="space-y-0.5">
            <p className={`tabular-nums ${l.atrasado ? 'font-medium text-perigo' : 'text-texto'}`}>
              {formatarDataIsoBr(l.data)}
              {l.hora ? ` · ${l.hora}` : ''}
            </p>
            {l.atrasado && (
              <Selo tom="perigo" semIcone>
                Atrasado
              </Selo>
            )}
          </div>
        ),
      },
      {
        id: 'tipo',
        cabecalho: 'Tipo',
        renderizar: (l) => (
          <Selo tom={l.nova ? 'info' : 'neutro'} semIcone>
            {l.tipo}
          </Selo>
        ),
      },
      {
        id: 'texto',
        cabecalho: 'Descrição',
        renderizar: (l) => <span className="text-sm text-texto">{l.texto}</span>,
      },
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (l) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-medium text-texto">{l.clienteNome}</p>
            {l.numero && (
              <p className="text-xs tabular-nums text-texto-suave">{l.numero}</p>
            )}
          </div>
        ),
      },
      {
        id: 'advogado',
        cabecalho: 'Advogado',
        renderizar: (l) => (
          <span className="text-sm text-texto-suave">{l.advogadoNome ?? '—'}</span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Urgências"
        trilha={['Início', 'Judicial', 'Urgências']}
        acoes={
          <Botao variante="secundaria" icone="arrow-left" onClick={() => irPara('/judicial')}>
            Voltar
          </Botao>
        }
      />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome, nº do processo ou descrição"
        temFiltroAtivo={Boolean(busca || advogado || dias !== '7')}
        aoLimpar={() => {
          definirBusca('');
          definirAdvogado('');
          definirDias('7');
        }}
        selecoes={[
          {
            id: 'periodo',
            rotulo: 'Próximos 7 dias',
            padrao: '7',
            valor: dias,
            aoMudar: (v) => definirDias(v || '7'),
            opcoes: PERIODOS,
          },
          {
            id: 'advogado',
            rotulo: 'Todos os advogados',
            padrao: '',
            valor: advogado,
            aoMudar: definirAdvogado,
            opcoes: [
              { valor: '', rotulo: 'Todos os advogados' },
              ...advogados.map((a) => ({ valor: a.id, rotulo: a.nome })),
            ],
          },
        ]}
      />

      <CartaoComunicacoesDjen />

      <Tabela
        contagem={false}
        compacta
        dados={linhas}
        colunas={colunas}
        obterChave={(l) => l.chave}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        aoClicarLinha={(l) => irPara(`/judicial/${l.processoId}`)}
        vazioTitulo="Nada urgente"
      />
    </div>
  );
}
