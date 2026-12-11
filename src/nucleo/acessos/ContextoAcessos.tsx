import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { useConfiguracao } from '../configuracao';
import { servicosNucleo } from '../servicos';
import type { Escopo, Perfil, UsuarioAtual } from '../tipos';
import { obterEscopoPermissao, usuarioTemPermissao } from './avaliarPermissao';

interface ValorContextoAcessos {
  usuarioAtual: UsuarioAtual | null;
  usuariosDisponiveis: UsuarioAtual[];
  perfis: Perfil[];
  carregando: boolean;
  selecionarUsuario: (pessoaId: string) => void;
  sair: () => void;
  recarregarAcessos: () => Promise<void>;
  atualizarPermissoesPerfil: (
    perfilId: string,
    permissoes: Perfil['permissoes'],
  ) => Promise<void>;
}

const ContextoAcessos = createContext<ValorContextoAcessos | null>(null);

export function ProvedorAcessos({ children }: { children: ReactNode }) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [perfis, definirPerfis] = useState<Perfil[]>([]);
  const [usuariosDisponiveis, definirUsuariosDisponiveis] = useState<
    UsuarioAtual[]
  >([]);
  const [usuarioAtualId, definirUsuarioAtualId] = useState<string | null>(
    'pes-01',
  );
  const [carregando, definirCarregando] = useState<boolean>(true);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    const [listaPerfis, listaUsuarios] = await Promise.all([
      servicosNucleo.acessos.listarPerfis(escritorioId),
      servicosNucleo.acessos.listarUsuariosDisponiveis(escritorioId),
    ]);
    definirPerfis(listaPerfis);
    definirUsuariosDisponiveis(listaUsuarios);
    definirCarregando(false);
  }, [escritorioId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const usuarioAtual = useMemo(() => {
    if (!usuarioAtualId) return null;
    return (
      usuariosDisponiveis.find((u) => u.pessoaId === usuarioAtualId) ??
      usuariosDisponiveis[0] ??
      null
    );
  }, [usuariosDisponiveis, usuarioAtualId]);

  const selecionarUsuario = useCallback((pessoaId: string) => {
    definirUsuarioAtualId(pessoaId);
  }, []);

  const sair = useCallback(() => {
    definirUsuarioAtualId(null);
  }, []);

  const atualizarPermissoesPerfil = useCallback(
    async (perfilId: string, permissoes: Perfil['permissoes']) => {
      const atualizado = await servicosNucleo.acessos.atualizarPermissoesPerfil(
        perfilId,
        permissoes,
      );
      definirPerfis((atuais) =>
        atuais.map((p) => (p.id === atualizado.id ? atualizado : p)),
      );
    },
    [],
  );

  const valor = useMemo<ValorContextoAcessos>(
    () => ({
      usuarioAtual,
      usuariosDisponiveis,
      perfis,
      carregando,
      selecionarUsuario,
      sair,
      recarregarAcessos: carregar,
      atualizarPermissoesPerfil,
    }),
    [
      usuarioAtual,
      usuariosDisponiveis,
      perfis,
      carregando,
      selecionarUsuario,
      sair,
      carregar,
      atualizarPermissoesPerfil,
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

export function usePermissao(chave?: string): boolean {
  const { usuarioAtual, perfis } = useAcessos();
  return usuarioTemPermissao(usuarioAtual, perfis, chave);
}

export function useEscopoPermissao(chave: string): Escopo | null {
  const { usuarioAtual, perfis } = useAcessos();
  return obterEscopoPermissao(usuarioAtual, perfis, chave);
}
