import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { obterTemaPorId } from '../../design-system/temas';
import type { ModoTema, TemaEscritorio } from '../../design-system/temas';
import { useAcessos } from '../acessos';
import type {
  ConfigEscritorio,
  EscritorioApi,
  RegiaoApi,
  SecaoMenuConfig,
} from '../tipos';
import { AplicadorTema } from './AplicadorTema';

interface ValorContextoConfiguracao {
  config: ConfigEscritorio;
  tema: TemaEscritorio;
  modo: ModoTema;
  carregando: boolean;
  alternarModo: () => void;
  definirModo: (modo: ModoTema) => void;
}

const numeroPositivo = (v: unknown, padrao: number) => (typeof v === 'number' && v >= 0 ? v : padrao);

const ContextoConfiguracao = createContext<ValorContextoConfiguracao | null>(
  null,
);

const MODULOS_PADRAO = [
  'regras',
  'atendimento',
  'clientes',
  'controladoria',
  'crm',
  'rh',
  'recursos',
  'judicial',
  'closer',
  'equipe',
  'cobranca',
  'comissoes',
  'gestor',
  'defeso',
  'previdenciario',
];

const SECOES_PADRAO: SecaoMenuConfig[] = [
  { id: 'clientes', rotulo: 'Clientes', ordem: 1 },
  { id: 'verticais', rotulo: 'Verticais', ordem: 2 },
  { id: 'operacao', rotulo: 'Operação', ordem: 3 },
  { id: 'gestao', rotulo: 'Gestão', ordem: 4 },
];

const CHAVE_MODO_STORAGE = 'sistema_adv_modo_tema';

function lerModoInicial(padrao: ModoTema): ModoTema {
  try {
    const salvo = localStorage.getItem(CHAVE_MODO_STORAGE);
    if (salvo === 'claro' || salvo === 'escuro') return salvo;
  } catch {
    // ignora erro de storage
  }
  return padrao;
}

function montarConfiguracaoDeApi(
  escritorio: EscritorioApi | null,
  regioes: RegiaoApi[],
): { config: ConfigEscritorio; tema: TemaEscritorio } {
  const bruto =
    escritorio?.config && typeof escritorio.config === 'object'
      ? (escritorio.config as Record<string, unknown>)
      : {};

  const temaIdBruto =
    typeof bruto.temaId === 'string'
      ? bruto.temaId
      : typeof (bruto.escritorio as Record<string, unknown> | undefined)
            ?.temaId === 'string'
        ? String(
            (bruto.escritorio as Record<string, unknown>).temaId,
          )
        : escritorio?.slug ?? 'gkm';

  const temaBase = obterTemaPorId(temaIdBruto);
  const nomeEscritorio = escritorio?.nome?.trim() || temaBase.nomeEscritorio;
  const sigla =
    typeof bruto.sigla === 'string' && bruto.sigla.trim()
      ? bruto.sigla.trim()
      : escritorio?.slug
        ? escritorio.slug.toUpperCase()
        : temaBase.sigla;

  const tema: TemaEscritorio = {
    ...temaBase,
    nomeEscritorio,
    sigla,
  };

  const modulosConfig = Array.isArray(bruto.modulosAtivos)
    ? bruto.modulosAtivos.filter((m): m is string => typeof m === 'string')
    : Array.isArray(
          (bruto.escritorio as Record<string, unknown> | undefined)
            ?.modulosAtivos,
        )
      ? (
          (bruto.escritorio as Record<string, unknown>)
            .modulosAtivos as unknown[]
        ).filter((m): m is string => typeof m === 'string')
      : MODULOS_PADRAO;

  const cascaBruta = bruto.casca as Record<string, unknown> | undefined;
  const secoesConfig = Array.isArray(cascaBruta?.secoes)
    ? (cascaBruta.secoes as SecaoMenuConfig[])
    : SECOES_PADRAO;

  const rotulosBrutos = (
    (bruto.escritorio as Record<string, unknown> | undefined)?.rotulos ??
    bruto.rotulos
  ) as Record<string, string> | undefined;

  const defesoBruto = bruto.defeso as Partial<ConfigEscritorio['defeso']> | undefined;
  const prevBruto = bruto.previdenciario as Partial<ConfigEscritorio['previdenciario']> | undefined;
  const cobrancaBruto = bruto.cobranca as Record<string, unknown> | undefined;
  const closerBruto = bruto.closer as
    | { produtos?: Array<Record<string, unknown>>; motivos_desqualificacao?: Array<Record<string, unknown>>; marcos?: unknown; prazo_pos_venda?: unknown }
    | undefined;
  const SETORES = ['defeso', 'previdenciario', 'judicial', 'recursos'];
  const cadastroBruto = (bruto.clientes as Record<string, unknown> | undefined)?.cadastro_manual;
  const SETORES_CADASTRO = ['defeso', 'previdenciario'] as const;
  const opcoes = (v: unknown) =>
    Array.isArray(v)
      ? v
          .filter(
            (o): o is { id: string; rotulo: string; ativo?: boolean } =>
              typeof o?.id === 'string' && typeof o?.rotulo === 'string',
          )
          .map((o) => ({
            id: o.id,
            rotulo: o.rotulo,
            ativo: o.ativo !== false,
          }))
      : [];

  const escritorioId = escritorio?.id ?? temaBase.id;
  const tipoUnidade = rotulosBrutos?.unidade ?? 'Região';

  const unidades = regioes
    .filter((r) => r.ativa !== false)
    .map((r) => ({
      id: r.id,
      escritorioId,
      nome: r.nome,
      tipo: tipoUnidade,
    }));

  const config: ConfigEscritorio = {
    escritorio: {
      id: escritorio?.id ?? temaBase.id,
      nome: nomeEscritorio,
      temaId: tema.id,
      modulosAtivos: modulosConfig.length > 0 ? modulosConfig : MODULOS_PADRAO,
      rotulos: {
        unidade: rotulosBrutos?.unidade ?? 'Região',
        unidades: rotulosBrutos?.unidades ?? 'Regiões',
        defeso: rotulosBrutos?.defeso ?? 'Defeso',
      },
    },
    modoTema: tema.modoPadrao,
    casca: {
      navegacao: 'lateral',
      secoes: secoesConfig.length > 0 ? secoesConfig : SECOES_PADRAO,
    },
    unidades,
    defeso: {
      menuUnificado: Boolean(defesoBruto?.menuUnificado),
      ciclos: Array.isArray(defesoBruto?.ciclos)
        ? defesoBruto.ciclos.map((c) => {
            const h = (c as { honorarios?: Record<string, unknown> }).honorarios ?? {};
            const num = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);
            return {
              ...c,
              honorarios: {
                metade: num(h.metade),
                manutencao: num(h.manutencao),
                metadeCobranca: h.metade_cobranca === 'primeira' ? ('primeira' as const) : ('dividir' as const),
                manutencaoCobranca: h.manutencao_cobranca === 'dividir' ? ('dividir' as const) : ('primeira' as const),
              },
            };
          })
        : [],
      cicloEntrada: typeof defesoBruto?.cicloEntrada === 'string' ? defesoBruto.cicloEntrada : null,
      portarias: Array.isArray(defesoBruto?.portarias)
        ? defesoBruto.portarias
            .filter((p) => typeof p?.id === 'string')
            .map((p) => ({
              id: p.id,
              numero: typeof p.numero === 'string' ? p.numero : p.id,
              agua: p.agua === 'salgada' ? ('salgada' as const) : ('doce' as const),
              inicio: typeof p.inicio === 'string' ? p.inicio : null,
              fim: typeof p.fim === 'string' ? p.fim : null,
              ativa: p.ativa !== false,
              periodos: Array.isArray(p.periodos) ? p.periodos.filter((x) => typeof x === 'string') : [],
              parcelas: typeof p.parcelas === 'number' && p.parcelas > 0 ? p.parcelas : null,
            }))
        : [],
    },
    previdenciario: {
      beneficios: opcoes(prevBruto?.beneficios),
      categorias: opcoes(prevBruto?.categorias),
      provas: opcoes(prevBruto?.provas),
    },
    cobranca: {
      prazoHoras: numeroPositivo(cobrancaBruto?.prazoHoras, 48),
      multa: numeroPositivo(cobrancaBruto?.multa, 2),
      jurosMes: numeroPositivo(cobrancaBruto?.jurosMes, 1),
    },
    closer: {
      produtos: (Array.isArray(closerBruto?.produtos) ? closerBruto.produtos : [])
        .filter((p) => typeof p?.id === 'string' && typeof p?.nome === 'string' && SETORES.includes(String(p?.setor)))
        .map((p) => ({
          id: String(p.id),
          nome: String(p.nome),
          valor: Number(p.valor) || 0,
          setor: p.setor as ConfigEscritorio['closer']['produtos'][number]['setor'],
          ativo: p.ativo !== false,
        })),
      motivosDesqualificacao: (Array.isArray(closerBruto?.motivos_desqualificacao) ? closerBruto.motivos_desqualificacao : [])
        .filter((m) => typeof m?.id === 'string' && typeof m?.rotulo === 'string')
        .map((m) => ({ id: String(m.id), rotulo: String(m.rotulo), ativo: m.ativo !== false })),
      marcos:
        Array.isArray(closerBruto?.marcos) && closerBruto.marcos.length
          ? closerBruto.marcos.map(Number).filter((x) => Number.isFinite(x) && x > 0)
          : [70, 80, 90, 100],
      prazoPosVenda: Number(closerBruto?.prazo_pos_venda) > 0 ? Number(closerBruto?.prazo_pos_venda) : 30,
    },
    clientes: {
      // sem a chave, ficam os dois
      cadastroManual: Array.isArray(cadastroBruto)
        ? SETORES_CADASTRO.filter((x) => cadastroBruto.includes(x))
        : [...SETORES_CADASTRO],
    },
  };

  return { config, tema };
}

export function ProvedorConfiguracao({ children }: { children: ReactNode }) {
  const { escritorioApi, regioesApi, carregando } = useAcessos();

  const { config, tema } = useMemo(
    () => montarConfiguracaoDeApi(escritorioApi, regioesApi),
    [escritorioApi, regioesApi],
  );

  const [modo, definirModoState] = useState<ModoTema>(() =>
    lerModoInicial(tema.modoPadrao),
  );

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_MODO_STORAGE, modo);
    } catch {
      // ignora erro de storage
    }
  }, [modo]);

  const alternarModo = useCallback(() => {
    definirModoState((atual) => (atual === 'escuro' ? 'claro' : 'escuro'));
  }, []);

  const definirModo = useCallback((novoModo: ModoTema) => {
    definirModoState(novoModo);
  }, []);

  const valor = useMemo<ValorContextoConfiguracao>(
    () => ({
      config,
      tema,
      modo,
      carregando,
      alternarModo,
      definirModo,
    }),
    [config, tema, modo, carregando, alternarModo, definirModo],
  );

  return (
    <ContextoConfiguracao.Provider value={valor}>
      <AplicadorTema tema={tema} modo={modo} />
      {children}
    </ContextoConfiguracao.Provider>
  );
}

export function useConfiguracao(): ValorContextoConfiguracao {
  const contexto = useContext(ContextoConfiguracao);
  if (!contexto) {
    throw new Error(
      'useConfiguracao precisa ser usado dentro de ProvedorConfiguracao',
    );
  }
  return contexto;
}
