import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  LISTA_TEMAS,
  obterTemaPorId,
} from '../../design-system/temas';
import type { ModoTema, TemaEscritorio } from '../../design-system/temas';
import { servicosNucleo } from '../servicos';
import type { CicloDefesoConfig, ConfigEscritorio } from '../tipos';
import { AplicadorTema } from './AplicadorTema';

interface ValorContextoConfiguracao {
  config: ConfigEscritorio;
  tema: TemaEscritorio;
  temasDisponiveis: TemaEscritorio[];
  modo: ModoTema;
  carregando: boolean;
  alternarModo: () => void;
  definirModo: (modo: ModoTema) => void;
  selecionarTema: (temaId: string) => Promise<void>;
  alternarModulo: (moduloId: string, ativo: boolean) => Promise<void>;
  atualizarCicloDefeso: (
    cicloId: string,
    parcial: Partial<CicloDefesoConfig>,
  ) => Promise<void>;
  criarCicloDefeso: (ciclo: CicloDefesoConfig) => Promise<void>;
  alternarMenuUnificadoDefeso: (unificado: boolean) => Promise<void>;
}

const ContextoConfiguracao = createContext<ValorContextoConfiguracao | null>(
  null,
);

const CONFIG_FALLBACK: ConfigEscritorio = {
  escritorio: {
    id: 'gkm',
    nome: 'Grupo Kalleb Mendonça Advocacia',
    temaId: 'gkm',
    modulosAtivos: [
      'regras',
      'clientes',
      'rh',
      'recursos',
      'judicial',
      'closer',
      'cobranca',
      'financeiro',
      'gestor',
      'defeso',
      'previdenciario',
    ],
    rotulos: { unidade: 'Região', unidades: 'Regiões', defeso: 'Defeso' },
  },
  modoTema: 'escuro',
  casca: { navegacao: 'lateral' },
  unidades: [],
  defeso: {
    menuUnificado: false,
    ciclos: [
      {
        id: '2027',
        rotulo: 'Defeso 2027',
        campanha: null,
        campos: ['tipoCobranca'],
        itemDeMenuProprio: true,
      },
      {
        id: '2028',
        rotulo: 'Defeso 2028',
        campanha: { ativa: true, contaParaMeta: 'validados-no-prazo' },
        campos: ['classificacao', 'portaria', 'coordenador', 'dadosComplementares'],
        itemDeMenuProprio: true,
      },
    ],
  },
};

export function ProvedorConfiguracao({ children }: { children: ReactNode }) {
  const [temaId, definirTemaId] = useState<string>('gkm');
  const [modo, definirModoState] = useState<ModoTema>(
    () => obterTemaPorId('gkm').modoPadrao,
  );
  const [config, definirConfig] = useState<ConfigEscritorio>(CONFIG_FALLBACK);
  const [carregando, definirCarregando] = useState<boolean>(true);

  const tema = useMemo(() => obterTemaPorId(temaId), [temaId]);

  useEffect(() => {
    let ativo = true;
    definirCarregando(true);
    servicosNucleo.configuracao
      .obterConfiguracao(temaId)
      .then((dados) => {
        if (!ativo) return;
        definirConfig(dados);
        definirCarregando(false);
      })
      .catch(() => {
        if (!ativo) return;
        definirCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [temaId]);

  const alternarModo = useCallback(() => {
    definirModoState((atual) => (atual === 'escuro' ? 'claro' : 'escuro'));
  }, []);

  const definirModo = useCallback((novoModo: ModoTema) => {
    definirModoState(novoModo);
  }, []);

  const selecionarTema = useCallback(async (novoTemaId: string) => {
    const proximoTema = obterTemaPorId(novoTemaId);
    definirTemaId(proximoTema.id);
    definirModoState(proximoTema.modoPadrao);
    const novaConfig =
      await servicosNucleo.configuracao.obterConfiguracao(proximoTema.id);
    definirConfig(novaConfig);
  }, []);

  const alternarModulo = useCallback(
    async (moduloId: string, ativo: boolean) => {
      const atualizada = await servicosNucleo.configuracao.alternarModulo(
        temaId,
        moduloId,
        ativo,
      );
      definirConfig(atualizada);
    },
    [temaId],
  );

  const atualizarCicloDefeso = useCallback(
    async (cicloId: string, parcial: Partial<CicloDefesoConfig>) => {
      const atualizada = await servicosNucleo.configuracao.atualizarCicloDefeso(
        temaId,
        cicloId,
        parcial,
      );
      definirConfig(atualizada);
    },
    [temaId],
  );

  const criarCicloDefeso = useCallback(
    async (ciclo: CicloDefesoConfig) => {
      const atualizada = await servicosNucleo.configuracao.criarCicloDefeso(
        temaId,
        ciclo,
      );
      definirConfig(atualizada);
    },
    [temaId],
  );

  const alternarMenuUnificadoDefeso = useCallback(
    async (unificado: boolean) => {
      const atualizada =
        await servicosNucleo.configuracao.alternarMenuUnificadoDefeso(
          temaId,
          unificado,
        );
      definirConfig(atualizada);
    },
    [temaId],
  );

  const valor = useMemo<ValorContextoConfiguracao>(
    () => ({
      config,
      tema,
      temasDisponiveis: LISTA_TEMAS,
      modo,
      carregando,
      alternarModo,
      definirModo,
      selecionarTema,
      alternarModulo,
      atualizarCicloDefeso,
      criarCicloDefeso,
      alternarMenuUnificadoDefeso,
    }),
    [
      config,
      tema,
      modo,
      carregando,
      alternarModo,
      definirModo,
      selecionarTema,
      alternarModulo,
      atualizarCicloDefeso,
      criarCicloDefeso,
      alternarMenuUnificadoDefeso,
    ],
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
