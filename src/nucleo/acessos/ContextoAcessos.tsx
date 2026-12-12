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
  calcularExpiracaoMs,
  inscreverMudancaSessao,
  limparSessaoArmazenada,
  obterSessaoArmazenada,
  renovarSessao,
} from '../servicos/api/clienteApi';
import { servicosNucleo } from '../servicos';
import type {
  EscritorioApi,
  EscopoPermissao,
  RegiaoApi,
  RespostaEuApi,
  UsuarioAtual,
} from '../tipos';
import {
  normalizarEscopo,
  obterEscopoPermissao,
  usuarioTemPermissao,
} from './avaliarPermissao';

interface ValorContextoAcessos {
  usuarioAtual: UsuarioAtual | null;
  escritorioApi: EscritorioApi | null;
  regioesApi: RegiaoApi[];
  carregando: boolean;
  erroSessao: string | null;
  entrar: (email: string, senha: string) => Promise<void>;
  sair: () => Promise<void>;
  recarregarSessao: () => Promise<void>;
}

const ContextoAcessos = createContext<ValorContextoAcessos | null>(null);

function mapearUsuarioDeEu(eu: RespostaEuApi): UsuarioAtual {
  return {
    pessoaId: eu.usuario.id,
    escritorioId: eu.escritorio.id,
    nome: eu.usuario.nome,
    emailLogin: eu.usuario.email,
    permissoes: Array.isArray(eu.usuario.permissoes)
      ? eu.usuario.permissoes.map((p) => ({
          chave: p.chave,
          escopo: normalizarEscopo(p.escopo),
        }))
      : [],
    unidades: Array.isArray(eu.usuario.regioes) ? eu.usuario.regioes : [],
  };
}

export function ProvedorAcessos({ children }: { children: ReactNode }) {
  const [usuarioAtual, definirUsuarioAtual] = useState<UsuarioAtual | null>(
    null,
  );
  const [escritorioApi, definirEscritorioApi] = useState<EscritorioApi | null>(
    null,
  );
  const [regioesApi, definirRegioesApi] = useState<RegiaoApi[]>([]);
  const [carregando, definirCarregando] = useState<boolean>(true);
  const [erroSessao, definirErroSessao] = useState<string | null>(null);

  const carregarContextoAutenticado = useCallback(async () => {
    const [eu, regioes] = await Promise.all([
      servicosNucleo.sessao.obterEu(),
      servicosNucleo.sessao.listarRegioes().catch(() => [] as RegiaoApi[]),
    ]);
    definirUsuarioAtual(mapearUsuarioDeEu(eu));
    definirEscritorioApi(eu.escritorio);
    definirRegioesApi(regioes);
    definirErroSessao(null);
  }, []);

  const recarregarSessao = useCallback(async () => {
    const sessao = obterSessaoArmazenada();
    if (!sessao) {
      definirUsuarioAtual(null);
      definirEscritorioApi(null);
      definirRegioesApi([]);
      definirCarregando(false);
      return;
    }

    definirCarregando(true);
    try {
      await carregarContextoAutenticado();
    } catch (erro) {
      limparSessaoArmazenada();
      definirUsuarioAtual(null);
      definirEscritorioApi(null);
      definirRegioesApi([]);
      definirErroSessao(
        erro instanceof Error ? erro.message : 'Sessão expirada.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [carregarContextoAutenticado]);

  useEffect(() => {
    void recarregarSessao();
  }, [recarregarSessao]);

  useEffect(() => {
    let temporizador: number | undefined;

    function agendarRenovacao() {
      if (temporizador !== undefined) {
        window.clearTimeout(temporizador);
        temporizador = undefined;
      }
      const sessao = obterSessaoArmazenada();
      if (!sessao) return;

      const expiraMs = calcularExpiracaoMs(sessao.expira_em);
      if (!expiraMs) return;

      const atraso = Math.max(5_000, expiraMs - Date.now() - 60_000);
      temporizador = window.setTimeout(() => {
        void renovarSessao().then((renovada) => {
          if (!renovada) {
            definirUsuarioAtual(null);
            definirEscritorioApi(null);
            definirRegioesApi([]);
          }
        });
      }, atraso);
    }

    agendarRenovacao();

    const desinscrever = inscreverMudancaSessao((sessao) => {
      if (!sessao) {
        definirUsuarioAtual(null);
        definirEscritorioApi(null);
        definirRegioesApi([]);
        if (temporizador !== undefined) {
          window.clearTimeout(temporizador);
          temporizador = undefined;
        }
        return;
      }
      agendarRenovacao();
    });

    return () => {
      desinscrever();
      if (temporizador !== undefined) {
        window.clearTimeout(temporizador);
      }
    };
  }, []);

  const entrar = useCallback(
    async (email: string, senha: string) => {
      definirErroSessao(null);
      await servicosNucleo.sessao.entrar(email, senha);
      try {
        await carregarContextoAutenticado();
      } catch (erro) {
        limparSessaoArmazenada();
        definirUsuarioAtual(null);
        definirEscritorioApi(null);
        definirRegioesApi([]);
        throw erro;
      }
    },
    [carregarContextoAutenticado],
  );

  const sair = useCallback(async () => {
    try {
      await servicosNucleo.sessao.sair();
    } catch {
      limparSessaoArmazenada();
    } finally {
      definirUsuarioAtual(null);
      definirEscritorioApi(null);
      definirRegioesApi([]);
    }
  }, []);

  const valor = useMemo<ValorContextoAcessos>(
    () => ({
      usuarioAtual,
      escritorioApi,
      regioesApi,
      carregando,
      erroSessao,
      entrar,
      sair,
      recarregarSessao,
    }),
    [
      usuarioAtual,
      escritorioApi,
      regioesApi,
      carregando,
      erroSessao,
      entrar,
      sair,
      recarregarSessao,
    ],
  );

  return (
    <ContextoAcessos.Provider value={valor}>
      {children}
    </ContextoAcessos.Provider>
  );
}

export function useAcessos(): ValorContextoAcessos {
  const contexto = useContext(ContextoAcessos);
  if (!contexto) {
    throw new Error('useAcessos precisa ser usado dentro de ProvedorAcessos');
  }
  return contexto;
}

export function useUsuarioAtual(): UsuarioAtual | null {
  return useAcessos().usuarioAtual;
}

export function usePermissao(permissao: string): boolean {
  const { usuarioAtual } = useAcessos();
  return usuarioTemPermissao(usuarioAtual, permissao);
}

export function useEscopoPermissao(permissao: string): EscopoPermissao | null {
  const { usuarioAtual } = useAcessos();
  return obterEscopoPermissao(usuarioAtual, permissao);
}
