import { useMemo, useState } from 'react';
import { Botao, EstadoVazio, Selo, Tabela } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  formatarDataIsoBr,
  formatarMoedaSimples,
} from '../servicos/codigosClientes';
import type { ServicoClienteApiItem } from '../tipos';

/** Código da situação → texto: "aguardando_requerimento" vira "Aguardando requerimento". */
export function rotuloSituacaoServico(codigo: string): string {
  const texto = codigo.replace(/_/g, ' ').trim();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '—';
}

export interface PropriedadesListaServicos {
  servicos: ServicoClienteApiItem[];
  /** rótulos de situação que o módulo fornece (código → texto), quando houver */
  rotulosSituacao?: Record<string, Record<string, string>>;
  /** abre o acervo já filtrado na subpasta do serviço */
  aoVerArquivos?: (subpasta: string) => void;
}

/** Lista de serviços do cliente, no mesmo formato para todos os módulos. */
export function ListaServicos({
  servicos,
  rotulosSituacao,
  aoVerArquivos,
}: PropriedadesListaServicos) {
  const { irPara } = useNavegacao();
  const { modulosAtivos, rotasAtivas } = useModulos();
  const [verEncerrados, definirVerEncerrados] = useState(false);

  const nomeModulo = useMemo(
    () => new Map(modulosAtivos.map((m) => [m.id, m.nome])),
    [modulosAtivos],
  );

  /** a linha só abre se o módulo estiver ligado, o usuário puder e a tela do serviço existir */
  const temTelaServico = (modulo: string) =>
    rotasAtivas.some((r) => r.caminho.startsWith(`/${modulo}/servicos/:`));

  const abertos = servicos.filter((s) => !s.encerradoEm);
  const encerrados = servicos.filter((s) => s.encerradoEm);

  const colunas = useMemo<ColunaTabela<ServicoClienteApiItem>[]>(
    () => [
      {
        id: 'servico',
        cabecalho: 'Serviço',
        renderizar: (s) => (
          <div
            className={`flex flex-wrap items-center gap-1.5 ${s.encerradoEm ? 'opacity-60' : ''}`}
          >
            <span className="font-medium text-texto">{s.titulo}</span>
            <Selo tom="neutro" semIcone>
              {nomeModulo.get(s.modulo) ?? rotuloSituacaoServico(s.modulo)}
            </Selo>
          </div>
        ),
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (s) => (
          <Selo tom={s.tom}>
            {rotulosSituacao?.[s.modulo]?.[s.situacao] ??
              rotuloSituacaoServico(s.situacao)}
          </Selo>
        ),
      },
      {
        id: 'setor',
        cabecalho: 'Setor',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (s) => (
          <span className="text-texto-suave">{s.setor || '—'}</span>
        ),
      },
      {
        id: 'datas',
        cabecalho: 'Aberto em',
        renderizar: (s) => (
          <span className="tabular-nums text-texto-suave">
            {s.abertoEm ? formatarDataIsoBr(s.abertoEm) : '—'}
            {s.encerradoEm
              ? ` · Encerrado em ${formatarDataIsoBr(s.encerradoEm)}`
              : ''}
          </span>
        ),
      },
      {
        id: 'saldo',
        cabecalho: 'Saldo',
        alinhamento: 'direita',
        renderizar: (s) =>
          s.saldoRemanescente && s.saldoRemanescente > 0 ? (
            <span className="tabular-nums font-medium text-alerta">
              {formatarMoedaSimples(s.saldoRemanescente)}
            </span>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      },
    ],
    [nomeModulo, rotulosSituacao],
  );

  if (servicos.length === 0) {
    return <EstadoVazio icone="briefcase" titulo="Nenhum serviço" />;
  }

  const linhas = verEncerrados ? [...abertos, ...encerrados] : abertos;

  return (
    <div className="space-y-3">
      {linhas.length > 0 ? (
        <Tabela
          dados={linhas}
          colunas={colunas}
          obterChave={(s) => s.id}
          itensPorPagina={50}
          compacta
          aoClicarLinha={
            linhas.some((s) => temTelaServico(s.modulo))
              ? (s) => {
                  if (temTelaServico(s.modulo)) irPara(`/${s.modulo}/servicos/${s.id}`);
                }
              : undefined
          }
          acoesLinha={
            aoVerArquivos
              ? (s) =>
                  s.subpasta ? (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="folder"
                      onClick={(e) => {
                        e.stopPropagation();
                        aoVerArquivos(s.subpasta ?? '');
                      }}
                    >
                      Ver arquivos
                    </Botao>
                  ) : null
              : undefined
          }
        />
      ) : (
        <EstadoVazio icone="briefcase" titulo="Nenhum serviço aberto" />
      )}
      {encerrados.length > 0 && (
        <Botao
          variante="fantasma"
          tamanho="sm"
          icone={verEncerrados ? 'chevron-up' : 'chevron-down'}
          onClick={() => definirVerEncerrados((v) => !v)}
        >
          Encerrados ({encerrados.length})
        </Botao>
      )}
    </div>
  );
}
