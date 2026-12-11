import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useAcessos } from '../acessos';
import { useConfiguracao } from '../configuracao';
import type {
  DefinicaoCartaoInicio,
  DefinicaoPermissao,
  DefinicaoRota,
  ItemMenu,
  ManifestoModulo,
  MapaContribuicoes,
  PontoExtensao,
} from '../tipos';
import {
  coletarContribuicoes,
  coletarPermissoesDeclaradas,
  filtrarModulosAtivos,
  gerarCartoesInicioPorManifestos,
  gerarMenuPorManifestos,
  gerarRotasPorManifestos,
} from './motorRegistro';

interface ValorContextoModulos {
  todosManifestos: ManifestoModulo[];
  manifestosAtivos: ManifestoModulo[];
  itensMenu: ItemMenu[];
  rotasAtivas: DefinicaoRota[];
  cartoesInicio: DefinicaoCartaoInicio[];
  permissoesPorModulo: Array<{
    moduloId: string;
    moduloNome: string;
    moduloTipo: ManifestoModulo['tipo'];
    permissoes: DefinicaoPermissao[];
  }>;
}

const ContextoModulos = createContext<ValorContextoModulos | null>(null);

export function ProvedorModulos({
  manifestos,
  children,
}: {
  manifestos: ManifestoModulo[];
  children: ReactNode;
}) {
  const { config } = useConfiguracao();
  const { usuarioAtual, perfis } = useAcessos();

  const valor = useMemo<ValorContextoModulos>(
    () => ({
      todosManifestos: manifestos,
      manifestosAtivos: filtrarModulosAtivos(manifestos, config),
      itensMenu: gerarMenuPorManifestos(manifestos, config, usuarioAtual, perfis),
      rotasAtivas: gerarRotasPorManifestos(manifestos, config, usuarioAtual, perfis),
      cartoesInicio: gerarCartoesInicioPorManifestos(
        manifestos,
        config,
        usuarioAtual,
        perfis,
      ),
      permissoesPorModulo: coletarPermissoesDeclaradas(manifestos),
    }),
    [manifestos, config, usuarioAtual, perfis],
  );

  return (
    <ContextoModulos.Provider value={valor}>
      {children}
    </ContextoModulos.Provider>
  );
}

export function useModulos(): ValorContextoModulos {
  const contexto = useContext(ContextoModulos);
  if (!contexto) {
    throw new Error('useModulos precisa ser usado dentro de ProvedorModulos');
  }
  return contexto;
}

export function useContribuicoes<K extends PontoExtensao>(
  ponto: K,
): NonNullable<MapaContribuicoes[K]> {
  const { todosManifestos } = useModulos();
  const { config } = useConfiguracao();
  const { usuarioAtual, perfis } = useAcessos();

  return useMemo(
    () =>
      coletarContribuicoes(
        todosManifestos,
        config,
        usuarioAtual,
        perfis,
        ponto,
      ),
    [todosManifestos, config, usuarioAtual, perfis, ponto],
  );
}
