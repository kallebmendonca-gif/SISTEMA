import { useMemo } from 'react';
import { Filtros, Selo, Tabela } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { formatarDataIsoBr } from '../../../gerais/clientes/servicos/codigosClientes';
import {
  DIAS_ALERTA_TRATAMENTO,
  ROTULO_SETOR_TRATAMENTO,
  ROTULO_SITUACAO_RGP,
  ROTULO_TIPO_RGP,
  SITUACOES_RGP_TRATAMENTO,
  TOM_SITUACAO_RGP,
  formatarDiasTratamento,
  tomSetorTratamento,
  type SetorTratamentoDefeso,
  type SituacaoRgp,
  type TipoRgp,
} from '../servicos/codigosDefeso';
import type { ItemTratamentoDefeso } from '../tipos';

const formatarCpf = (cpf: string) =>
  cpf.length === 11
    ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`
    : cpf;

export interface PropriedadesAbaTratamentoDefeso {
  itens: ItemTratamentoDefeso[];
  total: number;
  pagina: number;
  porPagina: number;
  carregando: boolean;
  erro: string | null;
  recarregar: () => void;
  busca: string;
  aoMudarBusca: (v: string) => void;
  setor: SetorTratamentoDefeso | '';
  aoMudarSetor: (v: SetorTratamentoDefeso | '') => void;
  rgp: SituacaoRgp | '';
  aoMudarRgp: (v: SituacaoRgp | '') => void;
  regiaoId: string;
  aoMudarRegiaoId: (v: string) => void;
  aoMudarPagina: (p: number) => void;
  regioes: Array<{ id: string; nome: string }>;
  rotuloUnidades: string;
  aoAbrirItem: (item: ItemTratamentoDefeso) => void;
}

export function AbaTratamentoDefeso({
  itens,
  total,
  pagina,
  porPagina,
  carregando,
  erro,
  recarregar,
  busca,
  aoMudarBusca,
  setor,
  aoMudarSetor,
  rgp,
  aoMudarRgp,
  regiaoId,
  aoMudarRegiaoId,
  aoMudarPagina,
  regioes,
  rotuloUnidades,
  aoAbrirItem,
}: PropriedadesAbaTratamentoDefeso) {
  const temFiltro = Boolean(busca || setor || rgp || regiaoId);

  const colunas = useMemo<ColunaTabela<ItemTratamentoDefeso>[]>(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (item) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-medium text-texto">{item.nome}</p>
            <p className="truncate text-xs text-texto-suave tabular-nums">
              {formatarCpf(item.cpf)}
            </p>
          </div>
        ),
      },
      {
        id: 'regiao',
        cabecalho: 'Região / Localidade',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (item) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate text-texto">{item.regiao?.nome || '—'}</p>
            {item.localidade && (
              <p className="truncate text-xs text-texto-suave">
                {item.localidade}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'rgp',
        cabecalho: 'RGP',
        renderizar: (item) => {
          const tipoLegivel =
            item.rgp.tipo && item.rgp.tipo in ROTULO_TIPO_RGP
              ? ROTULO_TIPO_RGP[item.rgp.tipo as TipoRgp]
              : item.rgp.tipo;
          return (
            <div className="space-y-0.5">
              <Selo tom={TOM_SITUACAO_RGP[item.rgp.situacao]}>
                {ROTULO_SITUACAO_RGP[item.rgp.situacao]}
              </Selo>
              {(tipoLegivel || item.rgp.data) && (
                <p className="text-xs text-texto-suave tabular-nums">
                  {[
                    tipoLegivel,
                    item.rgp.data ? formatarDataIsoBr(item.rgp.data) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: 'setor',
        cabecalho: 'Setor',
        classeCabecalho: 'hidden sm:table-cell',
        classeCelula: 'hidden sm:table-cell',
        renderizar: (item) => (
          <Selo tom={tomSetorTratamento(item.setor)} semIcone>
            {ROTULO_SETOR_TRATAMENTO[item.setor]}
          </Selo>
        ),
      },
      {
        id: 'desde',
        cabecalho: 'Desde',
        alinhamento: 'direita',
        renderizar: (item) => {
          const alerta = item.dias >= DIAS_ALERTA_TRATAMENTO;
          return (
            <div className="inline-flex items-center justify-end gap-2 tabular-nums">
              <span className="text-texto">{formatarDataIsoBr(item.desde)}</span>
              {alerta ? (
                <Selo tom="alerta" semIcone>
                  {formatarDiasTratamento(item.dias)}
                </Selo>
              ) : (
                <span className="text-xs text-texto-suave">
                  {formatarDiasTratamento(item.dias)}
                </span>
              )}
            </div>
          );
        },
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <Filtros
        busca={busca}
        aoMudarBusca={aoMudarBusca}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={temFiltro}
        aoLimpar={() => {
          aoMudarBusca('');
          aoMudarSetor('');
          aoMudarRgp('');
          aoMudarRegiaoId('');
        }}
        selecoes={[
          {
            id: 'setor',
            rotulo: 'Todos os setores',
            valor: setor,
            aoMudar: (v) => aoMudarSetor(v as SetorTratamentoDefeso | ''),
            opcoes: [
              { valor: 'sucesso_cliente', rotulo: ROTULO_SETOR_TRATAMENTO.sucesso_cliente },
              { valor: 'judicial', rotulo: ROTULO_SETOR_TRATAMENTO.judicial },
            ],
          },
          {
            id: 'rgp',
            rotulo: 'Todas as situações do RGP',
            valor: rgp,
            aoMudar: (v) => aoMudarRgp(v as SituacaoRgp | ''),
            opcoes: SITUACOES_RGP_TRATAMENTO.map((s) => ({
              valor: s,
              rotulo: ROTULO_SITUACAO_RGP[s],
            })),
          },
          ...(regioes.length > 1
            ? [
                {
                  id: 'regiao',
                  rotulo: `Todas as ${rotuloUnidades.toLowerCase()}`,
                  valor: regiaoId,
                  aoMudar: aoMudarRegiaoId,
                  opcoes: regioes.map((u) => ({ valor: u.id, rotulo: u.nome })),
                },
              ]
            : []),
        ]}
      />

      <Tabela
        contagem={false}
        dados={itens}
        colunas={colunas}
        obterChave={(item) => item.servicoId}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={recarregar}
        paginacaoExterna={{
          pagina,
          porPagina,
          total,
          aoMudarPagina,
        }}
        aoClicarLinha={aoAbrirItem}
        vazioTitulo="Nenhum cliente a tratar"
        compacta
      />
    </div>
  );
}
