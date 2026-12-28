import { useMemo } from 'react';
import { Botao, Selo, Tabela } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { formatarDataIsoBr } from '../servicos/codigosClientes';
import type { ServicoClienteApiItem } from '../tipos';

/** Código da situação → texto: "aguardando_requerimento" vira "Aguardando requerimento". */
export function rotuloSituacaoServico(codigo: string): string {
  const texto = codigo.replace(/_/g, ' ').trim();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '—';
}

export interface PropriedadesListaServicos {
  servicos: ServicoClienteApiItem[];
  /** o serviço aberto acima da lista */
  atualId?: string;
  podeAbrir: (servico: ServicoClienteApiItem) => boolean;
  aoAbrir: (servico: ServicoClienteApiItem) => void;
  /** abre os documentos já filtrados na subpasta do serviço */
  aoVerArquivos: (subpasta: string) => void;
}

/** Todos os serviços do cliente, abertos e encerrados, no mesmo formato para todos os módulos. */
export function ListaServicos({ servicos, atualId, podeAbrir, aoAbrir, aoVerArquivos }: PropriedadesListaServicos) {
  const { modulosAtivos } = useModulos();
  const modulos = useMemo(() => new Map(modulosAtivos.map((m) => [m.id, m])), [modulosAtivos]);

  const colunas = useMemo<ColunaTabela<ServicoClienteApiItem>[]>(
    () => [
      {
        id: 'servico',
        cabecalho: 'Serviço',
        renderizar: (s) => {
          const modulo = modulos.get(s.modulo)?.nome ?? rotuloSituacaoServico(s.modulo);
          return (
            <>
              <span className="block font-medium text-texto">{s.titulo}</span>
              {!s.titulo.includes(modulo) && <span className="block text-xs font-normal text-texto-suave">{modulo}</span>}
            </>
          );
        },
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (s) => (
          <Selo tom={s.tom}>
            {modulos.get(s.modulo)?.servicoCliente?.situacoes[s.situacao] ?? rotuloSituacaoServico(s.situacao)}
          </Selo>
        ),
      },
      {
        id: 'aberto',
        cabecalho: 'Aberto em',
        renderizar: (s) => <span className="tabular-nums text-texto-suave">{s.abertoEm ? formatarDataIsoBr(s.abertoEm) : '—'}</span>,
      },
      {
        id: 'encerrado',
        cabecalho: 'Encerrado em',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (s) => <span className="tabular-nums text-texto-suave">{s.encerradoEm ? formatarDataIsoBr(s.encerradoEm) : '—'}</span>,
      },
    ],
    [modulos],
  );

  return (
    <Tabela
      dados={servicos}
      colunas={colunas}
      obterChave={(s) => s.id}
      itensPorPagina={50}
      contagem={false}
      selecionados={atualId ? [atualId] : []}
      aoClicarLinha={servicos.some(podeAbrir) ? (s) => podeAbrir(s) && aoAbrir(s) : undefined}
      acoesLinha={(s) =>
        s.subpasta ? (
          <Botao variante="fantasma" tamanho="sm" icone="folder" onClick={() => aoVerArquivos(s.subpasta ?? '')}>
            Documentos
          </Botao>
        ) : null
      }
    />
  );
}
