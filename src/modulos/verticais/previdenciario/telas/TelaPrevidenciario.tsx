import { useEffect, useMemo, useState } from 'react';
import { Abas, Botao, CabecalhoPagina, Filtros, Selo, Tabela } from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { useEscopoPermissao, usePermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarDataHoraBr, formatarDataIsoBr } from '../../../gerais/clientes/servicos/codigosClientes';
import {
  ORDEM_SITUACOES_PREV,
  SITUACOES_PREV,
  tempoPrazo,
  useListaPrev,
  type BeneficioPrev,
  type SituacaoPrev,
} from '../servicos/servicoPrevidenciarioApi';

const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

export default function TelaPrevidenciario() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('previdenciario:beneficio:ver');
  const podeConfigurar = usePermissao('previdenciario:config:editar');

  const [situacao, definirSituacao] = useState<SituacaoPrev | ''>('');
  const [beneficio, definirBeneficio] = useState('');
  const [categoria, definirCategoria] = useState('');
  const [regiaoId, definirRegiaoId] = useState('');
  const [vencidos, definirVencidos] = useState(false);
  const [busca, definirBusca] = useState('');
  const [pagina, definirPagina] = useState(1);

  useEffect(() => definirPagina(1), [situacao, beneficio, categoria, regiaoId, vencidos, busca]);

  const lista = useListaPrev({ situacao, beneficio, categoria, regiaoId, vencidos, busca, pagina });

  const regioes = useMemo(
    () => (escopo === 'todas' ? config.unidades : config.unidades.filter((u) => usuario?.unidades.includes(u.id))),
    [config.unidades, escopo, usuario],
  );
  const rotuloBeneficio = useMemo(
    () => Object.fromEntries(config.previdenciario.beneficios.map((b) => [b.id, b.rotulo])),
    [config.previdenciario.beneficios],
  );
  const rotuloCategoria = useMemo(
    () => Object.fromEntries(config.previdenciario.categorias.map((c) => [c.id, c.rotulo])),
    [config.previdenciario.categorias],
  );

  const total = ORDEM_SITUACOES_PREV.reduce((n, s) => n + (lista.contagem[s] ?? 0), 0);
  const abas: ItemAba[] = [
    { id: '', rotulo: 'Todos', contador: total },
    ...ORDEM_SITUACOES_PREV.map((s) => ({ id: s, rotulo: SITUACOES_PREV[s].rotulo, contador: lista.contagem[s] ?? 0 })),
  ];

  const colunas = useMemo<ColunaTabela<BeneficioPrev>[]>(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (b) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-medium text-texto">{b.nome}</p>
            <p className="truncate text-xs tabular-nums text-texto-suave">
              {formatarCpf(b.cpf)} · {b.localidadeNome}
              {b.regiaoCodigo !== null ? ` · Região ${b.regiaoCodigo}` : ''}
            </p>
          </div>
        ),
      },
      {
        id: 'beneficio',
        cabecalho: 'Benefício',
        renderizar: (b) => (
          <div className="space-y-0.5 text-sm">
            <p className="text-texto">{rotuloBeneficio[b.beneficio] ?? b.titulo}</p>
            <p className="text-xs text-texto-suave">{rotuloCategoria[b.categoria] ?? b.categoria}</p>
          </div>
        ),
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (b) => <Selo tom={SITUACOES_PREV[b.situacao].tom}>{SITUACOES_PREV[b.situacao].rotulo}</Selo>,
      },
      {
        id: 'requerimento',
        cabecalho: 'Requerimento',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (b) =>
          b.requerimentoEm ? (
            <div className="text-xs tabular-nums">
              <p className="text-texto">{formatarDataIsoBr(b.requerimentoEm.slice(0, 10))}</p>
              {b.protocolo && <p className="text-texto-suave">{b.protocolo}</p>}
            </div>
          ) : b.situacao === 'em_preparacao' ? (
            <span className={`text-xs tabular-nums ${b.vencido ? 'font-medium text-perigo' : 'text-alerta'}`}>
              {tempoPrazo(b.prazoRequerimento)}
            </span>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      },
      {
        id: 'detalhe',
        cabecalho: 'Detalhe',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell',
        renderizar: (b) => <Detalhe b={b} />,
      },
    ],
    [rotuloBeneficio, rotuloCategoria],
  );

  const temFiltro = Boolean(beneficio || categoria || regiaoId || vencidos || busca);
  const { avisos } = lista;

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo={config.escritorio.rotulos.previdenciario ?? 'Previdenciário'} />

      {(avisos.vencidos > 0 || avisos.exigencias > 0) && (
        <div className="space-y-2">
          {avisos.vencidos > 0 && (
            <Aviso tom="perigo" ativo={vencidos} aoAlternar={() => definirVencidos(!vencidos)}>
              {avisos.vencidos} {avisos.vencidos === 1 ? 'requerimento fora do prazo' : 'requerimentos fora do prazo'}
            </Aviso>
          )}
          {avisos.exigencias > 0 && (
            <Aviso
              tom="alerta"
              ativo={situacao === 'exigencia'}
              aoAlternar={() => definirSituacao(situacao === 'exigencia' ? '' : 'exigencia')}
            >
              {avisos.exigencias} com exigência ou pendência do cliente
            </Aviso>
          )}
        </div>
      )}

      <Abas itens={abas} ativa={situacao} aoSelecionar={(id) => definirSituacao(id as SituacaoPrev | '')} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome, CPF ou protocolo"
        temFiltroAtivo={temFiltro}
        aoLimpar={() => {
          definirBeneficio('');
          definirCategoria('');
          definirRegiaoId('');
          definirVencidos(false);
          definirBusca('');
        }}
        selecoes={[
          {
            id: 'beneficio',
            rotulo: 'Todos os benefícios',
            valor: beneficio,
            aoMudar: definirBeneficio,
            opcoes: config.previdenciario.beneficios.map((b) => ({ valor: b.id, rotulo: b.rotulo })),
          },
          {
            id: 'categoria',
            rotulo: 'Todas as categorias',
            valor: categoria,
            aoMudar: definirCategoria,
            opcoes: config.previdenciario.categorias.map((c) => ({ valor: c.id, rotulo: c.rotulo })),
          },
          ...(regioes.length > 1
            ? [
                {
                  id: 'regiao',
                  rotulo: `Todas as ${(config.escritorio.rotulos.unidades ?? 'regiões').toLowerCase()}`,
                  valor: regiaoId,
                  aoMudar: definirRegiaoId,
                  opcoes: regioes.map((u) => ({ valor: u.id, rotulo: u.nome })),
                },
              ]
            : []),
        ]}
        acoes={
          podeConfigurar ? (
            <Botao
              variante="secundaria"
              icone="settings"
              apenasIcone
              aria-label="Configuração"
              title="Configuração"
              onClick={() => irPara('/previdenciario/configuracao')}
            />
          ) : undefined
        }
      />

      <Tabela
        contagem={false}
        dados={lista.servicos}
        colunas={colunas}
        obterChave={(b) => b.id}
        carregando={lista.carregando}
        erro={lista.erro}
        aoTentarNovamente={lista.recarregar}
        paginacaoExterna={{ pagina: lista.pagina, porPagina: lista.porPagina, total: lista.total, aoMudarPagina: definirPagina }}
        aoClicarLinha={(b) => irPara(`/previdenciario/${b.id}`)}
        vazioTitulo={total === 0 && !temFiltro ? 'Nenhum benefício em andamento' : 'Nenhum benefício encontrado'}
        compacta
      />
    </div>
  );
}

function Detalhe({ b }: { b: BeneficioPrev }) {
  if ((b.situacao === 'exigencia' || b.situacao === 'pendente_cliente') && b.exigencia) {
    return <span className="line-clamp-2 text-xs text-alerta">{b.exigencia}</span>;
  }
  if (b.situacao === 'concedido' && b.concedidoEm) {
    return <span className="text-xs tabular-nums text-texto-suave">Concedido em {formatarDataIsoBr(b.concedidoEm)}</span>;
  }
  if (b.situacao === 'indeferido' && b.motivo) return <span className="line-clamp-2 text-xs text-perigo">{b.motivo}</span>;
  if (b.situacao === 'em_preparacao') {
    return <span className="text-xs tabular-nums text-texto-suave">Aprovado em {formatarDataHoraBr(b.abertoEm)}</span>;
  }
  return <span className="text-texto-suave">—</span>;
}

function Aviso({
  tom,
  ativo,
  aoAlternar,
  children,
}: {
  tom: 'alerta' | 'perigo';
  ativo: boolean;
  aoAlternar: () => void;
  children: React.ReactNode;
}) {
  const cores = tom === 'perigo' ? 'border-perigo/40 bg-perigo-suave/60 text-perigo' : 'border-alerta/40 bg-alerta-suave text-alerta';
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2 text-sm ${cores}`}>
      <span className="font-medium">{children}</span>
      <Botao variante="secundaria" tamanho="sm" onClick={aoAlternar}>
        {ativo ? 'Mostrar todos' : 'Ver'}
      </Botao>
    </div>
  );
}
