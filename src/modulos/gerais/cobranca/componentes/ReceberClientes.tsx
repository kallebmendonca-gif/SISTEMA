import { useEffect, useRef, useState } from 'react';
import { COLUNA_CLIENTE_FILA, COLUNA_FILA, ClienteFila, Filtros, Tabela, textoDias } from '../../../../design-system';
import type { ColunaTabela, PropriedadesFiltros } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { ROTULO_SITUACAO_COBRANCA, servicoCobrancaApi, type ClienteCobranca, type FiltrosCobranca, type ListaCobranca } from '../servicos/servicoCobrancaApi';

const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

/** os clientes de uma etapa do Receber, o mais atrasado primeiro */
export function ReceberClientes({ filtro, barra }: { filtro: Omit<FiltrosCobranca, 'pagina'>; barra: PropriedadesFiltros }) {
  const { irPara } = useNavegacao();
  const { modulo, ciclo, situacao, regiaoId, busca } = filtro;
  const [pagina, definirPagina] = useEstadoGuardado('cobranca.pagina', 1);
  const [lista, definirLista] = useState<ListaCobranca | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const guardarRolagem = useRolagemGuardada('cobranca', !carregando);

  // trocar etapa ou filtro volta para a primeira página; voltar do cliente, não
  const recorte = [modulo, ciclo, situacao, regiaoId, busca].join('|');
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
    servicoCobrancaApi
      .listar({ modulo, ciclo, situacao, regiaoId, busca, pagina })
      .then((r) => !cancelado && definirLista(r))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => !cancelado && definirCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [modulo, ciclo, situacao, regiaoId, busca, pagina, recarga]);

  const colunas: ColunaTabela<ClienteCobranca>[] = [
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      classeCelula: COLUNA_CLIENTE_FILA,
      renderizar: (c) => (
        <ClienteFila nome={c.nome} apoio={`${formatarCpf(c.cpf)} · ${c.localidadeNome}`} noCelular={<SituacaoDaCobranca c={c} />} />
      ),
    },
    {
      id: 'servicos',
      cabecalho: 'Serviços',
      classeCabecalho: 'hidden md:table-cell',
      classeCelula: 'hidden md:table-cell',
      renderizar: (c) =>
        c.servicos.length ? (
          <span className="text-texto-suave">
            {c.servicos.slice(0, 2).map((s) => s.titulo).join(', ')}
            {c.servicos.length > 2 ? ` e mais ${c.servicos.length - 2}` : ''}
          </span>
        ) : (
          <span className="text-texto-suave">—</span>
        ),
    },
    {
      id: 'parcelas',
      cabecalho: 'Parcelas',
      classeCabecalho: 'hidden sm:table-cell',
      classeCelula: 'hidden sm:table-cell tabular-nums',
      renderizar: (c) => (
        <>
          {c.parcelas ? <span className="whitespace-nowrap">{`${c.pagas}/${c.parcelas} pagas`}</span> : !c.aConfirmar && <span className="text-texto-suave">—</span>}
          {c.aConfirmar > 0 && <span className="block whitespace-nowrap text-xs text-texto-suave">{c.aConfirmar} a confirmar</span>}
        </>
      ),
    },
    {
      id: 'situacao',
      cabecalho: 'Prazo',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (c) => <SituacaoDaCobranca c={c} />,
    },
    {
      id: 'deve',
      cabecalho: 'Deve',
      alinhamento: 'direita',
      renderizar: (c) =>
        c.deve > 0 ? (
          <span className="font-semibold tabular-nums text-texto">
            {formatarMoedaSimples(c.deve)}
          </span>
        ) : c.semValor ? (
          <span className="text-xs text-texto-suave">A definir</span>
        ) : (
          <span className="text-texto-suave">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <Filtros {...barra} />
      <Tabela
        contagem={false}
        dados={lista?.clientes ?? []}
        colunas={colunas}
        obterChave={(c) => c.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => definirRecarga((n) => n + 1)}
        paginacaoExterna={{ pagina: lista?.pagina ?? 1, porPagina: lista?.porPagina ?? 50, total: lista?.total ?? 0, aoMudarPagina: definirPagina }}
        aoClicarLinha={(c) => {
          guardarRolagem();
          irPara(`/cobranca/clientes/${c.id}`);
        }}
        vazioTitulo="Nenhum cliente encontrado"
      />
    </div>
  );
}

/** vermelho só no atraso; as outras situações em texto comum */
function SituacaoDaCobranca({ c }: { c: ClienteCobranca }) {
  return (
    <div className="tabular-nums">
      {c.situacao === 'atrasada' ? (
        <p className="whitespace-nowrap font-semibold text-perigo">Vencido há {textoDias(c.maiorAtraso)}</p>
      ) : (
        <p className={c.situacao === 'a_vencer' ? 'font-semibold text-alerta' : 'text-texto'}>
          {c.situacao === 'a_vencer' ? 'Vence em breve' : ROTULO_SITUACAO_COBRANCA[c.situacao]}
        </p>
      )}
      {(c.atrasadas > 1 || c.promessaEm) && (
        <p className="text-xs text-texto-suave">
          {[c.atrasadas > 1 && `${c.atrasadas} parcelas`, c.promessaEm && `Promessa ${c.promessaEm.split('-').reverse().join('/')}`].filter(Boolean).join(' · ')}
        </p>
      )}
    </div>
  );
}
