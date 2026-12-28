import { useCallback, useEffect, useState } from 'react';
import { useAcessos, usuarioTemPermissao } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useModulos } from '../modulos/pontos-extensao';
import type { FilaInicio, MetasInicio } from '../tipos';
import type { CasoDoModulo } from './organizarInicio';

export interface FilasDoModulo {
  moduloId: string;
  modulo: string;
  total: number;
  filas: FilaInicio[];
}

/** os prazos e o que há a tratar em cada módulo que a pessoa alcança */
export function useInicio() {
  const { config } = useConfiguracao();
  const { usuarioAtual } = useAcessos();
  const { modulosInicio } = useModulos();
  const [casos, definirCasos] = useState<CasoDoModulo[]>([]);
  const [modulos, definirModulos] = useState<FilasDoModulo[]>([]);
  const [metas, definirMetas] = useState<MetasInicio | null>(null);
  const [falhas, definirFalhas] = useState<string[]>([]);
  // só na primeira carga: atualizar não apaga o que já está na tela
  const [carregando, definirCarregando] = useState(true);

  const carregar = useCallback(
    async (sinal?: { cancelado: boolean }) => {
      const nome = (m: (typeof modulosInicio)[number]) => config.escritorio.rotulos[m.id] ?? m.inicio?.rotulo ?? m.nome;
      const respostas = await Promise.allSettled(
        modulosInicio.map((m) => m.inicio!.buscar(config, (chave) => usuarioTemPermissao(usuarioAtual, chave))),
      );
      if (sinal?.cancelado) return;
      const doModulo = respostas.flatMap((r, i) =>
        r.status === 'fulfilled' ? [{ moduloId: modulosInicio[i].id, modulo: nome(modulosInicio[i]), ...r.value }] : [],
      );
      definirCasos(doModulo.flatMap(({ moduloId, modulo, casos }) => casos.map((c) => ({ ...c, moduloId, modulo }))));
      definirMetas(doModulo.find((m) => m.metas)?.metas ?? null);
      definirModulos(
        doModulo
          .map(({ moduloId, modulo, filas }) => {
            const comAlgo = filas.filter((f) => f.total > 0);
            return { moduloId, modulo, filas: comAlgo, total: comAlgo.reduce((n, f) => n + f.total, 0) };
          })
          .filter((m) => m.total > 0),
      );
      definirFalhas(respostas.flatMap((r, i) => (r.status === 'rejected' ? [nome(modulosInicio[i])] : [])));
      definirCarregando(false);
    },
    [config, modulosInicio, usuarioAtual],
  );

  useEffect(() => {
    const sinal = { cancelado: false };
    void carregar(sinal);
    return () => {
      sinal.cancelado = true;
    };
  }, [carregar]);

  return { casos, modulos, metas, falhas, carregando, recarregar: () => void carregar() };
}
