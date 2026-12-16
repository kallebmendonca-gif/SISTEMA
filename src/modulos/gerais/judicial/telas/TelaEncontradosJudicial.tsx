import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  Filtros,
  formatarDataBr,
  Modal,
  Tabela,
  useAviso,
  type ColunaTabela,
  type FiltroSelecao,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { mascararCnj } from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { ProcessoEncontrado } from '../tipos';

const semAcento = (v: string) =>
  v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Os processos das publicações das OABs que ainda não estão cadastrados. */
export default function TelaEncontradosJudicial() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const [itens, definirItens] = useState<ProcessoEncontrado[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState('');
  const [cliente, definirCliente] = useState('');
  const [tribunal, definirTribunal] = useState('');
  const [descartando, definirDescartando] = useState<ProcessoEncontrado | null>(null);
  const [enviando, definirEnviando] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      definirItens(await servicoJudicialApi.listarEncontrados());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const tribunais = useMemo(
    () => [...new Set(itens.map((i) => i.tribunal).filter((t): t is string => Boolean(t)))].sort(),
    [itens],
  );

  const filtrados = useMemo(() => {
    const termo = semAcento(busca.trim());
    const digitos = busca.replace(/\D/g, '');
    return itens.filter((i) => {
      if (cliente === 'com' && !i.clientes.length) return false;
      if (cliente === 'sem' && i.clientes.length) return false;
      if (tribunal && i.tribunal !== tribunal) return false;
      if (!termo) return true;
      if (digitos.length >= 3 && i.numero.includes(digitos)) return true;
      return semAcento([...i.autores, ...i.reus, i.orgao ?? '', i.classe ?? ''].join(' ')).includes(termo);
    });
  }, [itens, busca, cliente, tribunal]);

  const selecoes: FiltroSelecao[] = [
    {
      id: 'cliente',
      rotulo: 'Todos os clientes',
      valor: cliente,
      aoMudar: definirCliente,
      opcoes: [
        { valor: 'com', rotulo: 'Cliente cadastrado' },
        { valor: 'sem', rotulo: 'Cliente sem cadastro' },
      ],
    },
    ...(tribunais.length > 1
      ? [
          {
            id: 'tribunal',
            rotulo: 'Todos os tribunais',
            valor: tribunal,
            aoMudar: definirTribunal,
            opcoes: tribunais.map((t) => ({ valor: t, rotulo: t })),
          },
        ]
      : []),
  ];

  async function descartar() {
    if (!descartando) return;
    definirEnviando(true);
    try {
      await servicoJudicialApi.descartarEncontrado(descartando.numero);
      definirItens((x) => x.filter((i) => i.numero !== descartando.numero));
      notificar({ tom: 'sucesso', titulo: 'Processo descartado' });
      definirDescartando(null);
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao descartar' });
    } finally {
      definirEnviando(false);
    }
  }

  const colunas: ColunaTabela<ProcessoEncontrado>[] = [
    {
      id: 'processo',
      cabecalho: 'Processo',
      renderizar: (i) => (
        <div className="min-w-0">
          <p className="text-sm font-medium tabular-nums text-texto">{mascararCnj(i.numero)}</p>
          {i.classe && <p className="line-clamp-1 text-xs text-texto-suave">{i.classe}</p>}
        </div>
      ),
    },
    {
      id: 'partes',
      cabecalho: 'Partes',
      renderizar: (i) => (
        <div className="min-w-0 text-sm">
          <p className="line-clamp-1 text-texto">{i.autores.join(', ') || '—'}</p>
          {i.reus.length > 0 && (
            <p className="line-clamp-1 text-xs text-texto-suave">× {i.reus.join(', ')}</p>
          )}
        </div>
      ),
    },
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      renderizar: (i) =>
        i.clientes.length ? (
          <p className="line-clamp-1 text-sm text-texto">{i.clientes.map((c) => c.nome).join(', ')}</p>
        ) : (
          <span className="text-sm text-texto-suave">—</span>
        ),
    },
    {
      id: 'orgao',
      cabecalho: 'Órgão',
      classeCabecalho: 'hidden lg:table-cell',
      classeCelula: 'hidden lg:table-cell',
      renderizar: (i) => (
        <div className="min-w-0">
          <p className="line-clamp-1 text-sm text-texto">{i.orgao ?? '—'}</p>
          <p className="text-xs text-texto-suave">{i.tribunal ?? ''}</p>
        </div>
      ),
    },
    {
      id: 'publicacoes',
      cabecalho: 'Publicações',
      classeCabecalho: 'hidden md:table-cell',
      classeCelula: 'hidden md:table-cell',
      renderizar: (i) => (
        <div className="text-sm tabular-nums">
          <p className="text-texto">{i.publicacoes}</p>
          <p className="text-xs text-texto-suave">{formatarDataBr(i.ultima)}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Processos encontrados" trilha={['Início', 'Judicial', 'Processos encontrados']} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nº do processo, parte ou órgão"
        selecoes={selecoes}
        temFiltroAtivo={Boolean(busca || cliente || tribunal)}
        aoLimpar={() => {
          definirBusca('');
          definirCliente('');
          definirTribunal('');
        }}
      />

      <Tabela
        compacta
        dados={filtrados}
        colunas={colunas}
        itensPorPagina={15}
        obterChave={(i) => i.numero}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        acoesLinha={(i) => (
          <div className="flex items-center justify-end gap-1">
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              onClick={() => irPara(`/judicial/novo?encontrado=${i.numero}`)}
            >
              Cadastrar
            </Botao>
            <Botao
              variante="fantasma"
              tamanho="sm"
              icone="x"
              apenasIcone
              aria-label="Descartar"
              title="Descartar"
              onClick={() => definirDescartando(i)}
            />
          </div>
        )}
        vazioTitulo="Nenhum processo encontrado"
      />

      <Modal
        aberto={descartando !== null}
        aoFechar={() => !enviando && definirDescartando(null)}
        titulo="Descartar processo"
        tamanho="sm"
        rodape={
          <Botao variante="perigo" carregando={enviando} onClick={() => void descartar()}>
            Descartar
          </Botao>
        }
      >
        {descartando && (
          <p className="text-sm tabular-nums text-texto">
            {mascararCnj(descartando.numero)}
            {descartando.autores.length ? ` · ${descartando.autores.join(', ')}` : ''}
          </p>
        )}
      </Modal>
    </div>
  );
}
