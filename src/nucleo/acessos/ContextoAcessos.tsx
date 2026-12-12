import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { mascararCpf } from '../../design-system/utilitarios/mascaras';
import {
  ErroApi,
  calcularExpiracaoMs,
  inscreverMudancaSessao,
  inscreverTrocarSenha,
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
  trocarSenhaObrigatoria: boolean;
  entrar: (
    login: string,
    senha: string,
  ) => Promise<{ trocarSenha: boolean }>;
  concluirTrocaSenhaObrigatoria: (novaSenha: string) => Promise<void>;
  alterarPropriaSenha: (atual: string, nova: string) => Promise<void>;
  sair: () => Promise<void>;
  recarregarSessao: () => Promise<void>;
  recarregarRegioes: () => Promise<void>;
}

const ContextoAcessos = createContext<ValorContextoAcessos | null>(null);

function extrairTrocarSenhaDeEu(eu: RespostaEuApi): boolean {
  return Boolean(eu.trocar_senha || eu.usuario?.trocar_senha);
}

function mapearUsuarioDeEu(eu: RespostaEuApi): UsuarioAtual {
  const identificador =
    eu.usuario.email?.trim() ||
    (eu.usuario.cpf ? mascararCpf(eu.usuario.cpf) : '');

  return {
    pessoaId: eu.usuario.id,
    escritorioId: eu.escritorio.id,
    nome: eu.usuario.nome,
    emailLogin: identificador,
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
  const [trocarSenhaObrigatoria, definirTrocarSenhaObrigatoria] =
    useState<boolean>(false);
  const [carregando, definirCarregando] = useState<boolean>(true);
  const [erroSessao, definirErroSessao] = useState<string | null>(null);

  const limparEstadoLocal = useCallback(() => {
    definirUsuarioAtual(null);
    definirEscritorioApi(null);
    definirRegioesApi([]);
    definirTrocarSenhaObrigatoria(false);
  }, []);

  const carregarContextoAutenticado = useCallback(async () => {
    const eu = await servicosNucleo.sessao.obterEu();
    const precisaTrocar = extrairTrocarSenhaDeEu(eu);
    definirUsuarioAtual(mapearUsuarioDeEu(eu));
    definirEscritorioApi(eu.escritorio);
    definirTrocarSenhaObrigatoria(precisaTrocar);
    definirErroSessao(null);

    if (precisaTrocar) {
      definirRegioesApi([]);
      return { trocarSenha: true };
    }

    const regioes = await servicosNucleo.sessao
      .listarRegioes()
      .catch(() => [] as RegiaoApi[]);
    definirRegioesApi(regioes);
    return { trocarSenha: false };
  }, []);

  const recarregarSessao = useCallback(async () => {
    const sessao = obterSessaoArmazenada();
    if (!sessao) {
      limparEstadoLocal();
      definirCarregando(false);
      return;
    }

    definirCarregando(true);
    try {
      await carregarContextoAutenticado();
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 403 && erro.codigo === 'trocar_senha') {
        definirTrocarSenhaObrigatoria(true);
        definirErroSessao(null);
      } else {
        limparSessaoArmazenada();
        limparEstadoLocal();
        definirErroSessao(
          erro instanceof Error ? erro.message : 'Sessão expirada.',
        );
      }
    } finally {
      definirCarregando(false);
    }
  }, [carregarContextoAutenticado, limparEstadoLocal]);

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
            limparEstadoLocal();
          }
        });
      }, atraso);
    }

    agendarRenovacao();

    const desinscreverSessao = inscreverMudancaSessao((sessao) => {
      if (!sessao) {
        limparEstadoLocal();
        if (temporizador !== undefined) {
          window.clearTimeout(temporizador);
          temporizador = undefined;
        }
        return;
      }
      agendarRenovacao();
    });

    const desinscreverTrocarSenha = inscreverTrocarSenha(() => {
      definirTrocarSenhaObrigatoria(true);
    });

    return () => {
      desinscreverSessao();
      desinscreverTrocarSenha();
      if (temporizador !== undefined) {
        window.clearTimeout(temporizador);
      }
    };
  }, [limparEstadoLocal]);

  const entrar = useCallback(
    async (login: string, senha: string) => {
      definirErroSessao(null);
      const respostaLogin = await servicosNucleo.sessao.entrar(login, senha);

      if (respostaLogin.trocar_senha) {
        definirTrocarSenhaObrigatoria(true);
        try {
          await carregarContextoAutenticado();
        } catch (erro) {
          if (
            !(
              erro instanceof ErroApi &&
              erro.status === 403 &&
              erro.codigo === 'trocar_senha'
            )
          ) {
            // Mantem a sessao para concluir a criacao da senha
          }
        }
        definirTrocarSenhaObrigatoria(true);
        return { trocarSenha: true };
      }

      try {
        return await carregarContextoAutenticado();
      } catch (erro) {
        if (
          erro instanceof ErroApi &&
          erro.status === 403 &&
          erro.codigo === 'trocar_senha'
        ) {
          definirTrocarSenhaObrigatoria(true);
          return { trocarSenha: true };
        }
        limparSessaoArmazenada();
        limparEstadoLocal();
        throw erro;
      }
    },
    [carregarContextoAutenticado, limparEstadoLocal],
  );

  const concluirTrocaSenhaObrigatoria = useCallback(
    async (novaSenha: string) => {
      await servicosNucleo.sessao.alterarSenha({ nova: novaSenha });
      definirTrocarSenhaObrigatoria(false);
      await carregarContextoAutenticado();
    },
    [carregarContextoAutenticado],
  );

  const alterarPropriaSenha = useCallback(
    async (atual: string, nova: string) => {
      await servicosNucleo.sessao.alterarSenha({ atual, nova });
    },
    [],
  );

  const sair = useCallback(async () => {
    try {
      await servicosNucleo.sessao.sair();
    } catch {
      limparSessaoArmazenada();
    } finally {
      limparEstadoLocal();
    }
  }, [limparEstadoLocal]);

  const recarregarRegioes = useCallback(async () => {
    const regioes = await servicosNucleo.sessao
      .listarRegioes()
      .catch(() => null);
    if (regioes) {
      definirRegioesApi(regioes);
    }
  }, []);

  const valor = useMemo<ValorContextoAcessos>(
    () => ({
      usuarioAtual,
      escritorioApi,
      regioesApi,
      carregando,
      erroSessao,
      trocarSenhaObrigatoria,
      entrar,
      concluirTrocaSenhaObrigatoria,
      alterarPropriaSenha,
      sair,
      recarregarSessao,
      recarregarRegioes,
    }),
    [
      usuarioAtual,
      escritorioApi,
      regioesApi,
      carregando,
      erroSessao,
      trocarSenhaObrigatoria,
      entrar,
      concluirTrocaSenhaObrigatoria,
      alterarPropriaSenha,
      sair,
      recarregarSessao,
      recarregarRegioes,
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
