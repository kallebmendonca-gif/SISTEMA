import { useEffect, useMemo, useState } from 'react';
import type { AreaNoMapa, LuzNoMapa } from '../../design-system';
import { lerLocalidade, mesmoLugar, municipiosDaRegiao, nomeDeArquivo } from '../../design-system/utilitarios/mapa';
import type { Malha, Municipio } from '../../design-system/utilitarios/mapa';
import { requisitarApi } from '../servicos/api/clienteApi';
import type { Unidade } from '../tipos';
import { nomeCurto } from './regioesInicio';

interface Brasil {
  estados: Array<Municipio & { sigla: string }>;
  /** por estado: nome, x e y de cada município */
  lugares: Record<string, Array<[string, number, number]>>;
}

function useArquivo<T>(endereco: string | null): T | null {
  const [conteudo, definir] = useState<T | null>(null);
  useEffect(() => {
    if (!endereco) return;
    let cancelado = false;
    fetch(endereco)
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => !cancelado && definir(c))
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [endereco]);
  return conteudo;
}

/**
 * Orgânico: as bases, nos municípios que o nome de cada região cita. Digital: as regiões sem lugar no mapa
 * cujas localidades são municípios ("MA - ALCÂNTARA"), uma luz onde há cliente.
 */
export function useMapaInicio(unidades: Unidade[], mapa?: string, escolhida: string | null = null) {
  const estado = useArquivo<Municipio[]>(mapa ? `/mapas/${mapa}.json` : null);
  const [localidades, definirLocalidades] = useState<Array<{ regiaoId: string; nome: string }>>([]);

  const organico = useMemo(
    () => (estado ? unidades.map((u) => ({ id: u.id, nome: nomeCurto(u.nome), formas: municipiosDaRegiao(u.nome, estado) })).filter((x) => x.formas.length) : []),
    [estado, unidades],
  );

  const semLugar = estado ? unidades.filter((u) => !organico.some((o) => o.id === u.id)).map((u) => u.id).join() : '';
  useEffect(() => {
    if (!semLugar) return;
    let cancelado = false;
    void Promise.all(
      semLugar.split(',').map((id) =>
        requisitarApi<{ localidades?: Array<{ nome: string; clientes?: number }> }>(`/localidades?regiao_id=${id}`)
          .then((r) => (r.localidades ?? []).filter((x) => x.clientes && lerLocalidade(x.nome)).map((x) => ({ regiaoId: id, nome: x.nome })))
          .catch(() => []),
      ),
    ).then((r) => !cancelado && definirLocalidades(r.flat()));
    return () => {
      cancelado = true;
    };
  }, [semLugar]);

  const brasil = useArquivo<Brasil>(localidades.length ? '/mapas/brasil.json' : null);
  const digital = useMemo(() => {
    if (!brasil) return null;
    const luzes = localidades.flatMap(({ nome }): LuzNoMapa[] => {
      const { uf, municipio } = lerLocalidade(nome)!;
      const achado = brasil.lugares[uf]?.find(([n]) => mesmoLugar(n, municipio));
      return achado ? [{ nome: `${uf} - ${achado[0].toLocaleUpperCase('pt-BR')}`, x: achado[1], y: achado[2] }] : [];
    });
    const siglas = new Set(luzes.map((z) => z.nome.slice(0, 2)));
    const areas = brasil.estados.filter((e) => siglas.has(e.sigla)).map((e): AreaNoMapa => ({ id: e.sigla, nome: e.nome, formas: [e] }));
    return luzes.length ? { terra: brasil.estados as Municipio[], areas, luzes } : null;
  }, [brasil, localidades]);

  const digitais = useMemo(() => new Set(localidades.map((x) => x.regiaoId)), [localidades]);
  // o interior da região escolhida: os setores de cada município e as localidades com clientes
  const [interior, definirInterior] = useState<{ regiaoId: string; malhas: Malha[]; localidades: string[] } | null>(null);
  const municipios = organico.find((o) => o.id === escolhida)?.formas.map((m) => m.nome).join('|') ?? '';
  useEffect(() => {
    if (!escolhida || !municipios) return;
    let cancelado = false;
    const malhas = Promise.all(
      municipios.split('|').map((nome) =>
        fetch(`/mapas/setores/${nomeDeArquivo(nome)}.json`)
          .then((r) => (r.ok ? r.json() : null))
          .then((m): Malha | null => (m ? { ...m, nome } : null))
          .catch(() => null),
      ),
    );
    const nomes = requisitarApi<{ localidades?: Array<{ nome: string; clientes?: number }> }>(`/localidades?regiao_id=${escolhida}`)
      .then((r) => (r.localidades ?? []).filter((x) => x.clientes).sort((a, b) => b.clientes! - a.clientes!).map((x) => x.nome))
      .catch((): string[] => []);
    void Promise.all([malhas, nomes]).then(([m, l]) => {
      if (!cancelado) definirInterior({ regiaoId: escolhida, malhas: m.filter((x): x is Malha => x !== null), localidades: l });
    });
    return () => {
      cancelado = true;
    };
  }, [escolhida, municipios]);

  return { interior, terra: estado ?? [], organico, digital, digitais };
}
