import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useAcessos } from '../acessos';
import { useConfiguracao } from '../configuracao';
import type {
  DefinicaoRota,
  ItemMenu,
  ManifestoModulo,
  MapaContribuicoes,
  PontoExtensao,
} from '../tipos';
import {
  coletarContribuicoes,
  coletarInicio,
  gerarMenuPorManifestos,
  gerarRotasPorManifestos,
  obterModulosAtivos,
} from './motorRegistro';
import { MANIFESTOS_MODULOS } from './registro';

interface ValorContextoModulos {
  todosManifestos: ManifestoModulo[];
  modulosAtivos: ManifestoModulo[];
  itensMenu: ItemMenu[];
  rotasAtivas: DefinicaoRota[];
  /** os módulos que têm o que dizer no Início */
  modulosInicio: ManifestoModulo[];
}

const ContextoModulos = createContext<ValorContextoModulos | null>(null);

export function ProvedorModulos({ children }: { children: ReactNode }) {
  const { config } = useConfiguracao();
  const { usuarioAtual } = useAcessos();

  const valor = useMemo<ValorContextoModulos>(
    () => ({
      todosManifestos: MANIFESTOS_MODULOS,
      modulosAtivos: obterModulosAtivos(MANIFESTOS_MODULOS, config),
      itensMenu: gerarMenuPorManifestos(
        MANIFESTOS_MODULOS,
        config,
        usuarioAtual,
      ),
      rotasAtivas: gerarRotasPorManifestos(
        MANIFESTOS_MODULOS,
        config,
        usuarioAtual,
      ),
      modulosInicio: coletarInicio(
        MANIFESTOS_MODULOS,
        config,
        usuarioAtual,
      ),
    }),
    [config, usuarioAtual],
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
  const { config } = useConfiguracao();
  const { usuarioAtual } = useAcessos();
  return useMemo(
    () => coletarContribuicoes(MANIFESTOS_MODULOS, config, usuarioAtual, ponto),
    [config, usuarioAtual, ponto],
  );
}
