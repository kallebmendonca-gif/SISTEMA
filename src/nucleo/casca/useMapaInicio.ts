import { useEffect, useMemo, useState } from 'react';
import type { AreaNoMapa, LuzNoMapa } from '../../design-system';
import { PASSO_SETORES, abrirAneis, lerLocalidade, mesmoLugar, municipiosDaRegiao, nomeDeArquivo } from '../../design-system/utilitarios/mapa';
import type { Malha, Municipio } from '../../design-system/utilitarios/mapa';
import { pontosDe } from '../../design-system/utilitarios/lugares';
import type { ArquivoLugares } from '../../design-system/utilitarios/lugares';
import { baixarMapa } from '../../design-system/utilitarios/useLugares';
import { requisitarApi } from '../servicos/api/clienteApi';
import type { Unidade } from '../tipos';
import { nomeCurto } from './regioesInicio';

interface Brasil {
  estados: Array<Municipio & { sigla: string }>;
  /** por estado: nome, x e y de cada município */
  lugares: Record<string, Array<[string, number, number]>>;
}

const SEM_TERRA: Municipio[] = [];

/** `falhou` é diferente de ainda não ter chegado */
function useArquivo<T>(endereco: string | null, tentativa: number): { conteudo: T | null; falhou: boolean } {
  const [estado, definir] = useState<{ conteudo: T | null; falhou: boolean }>({ conteudo: null, falhou: false });
  useEffect(() => {
    if (!endereco) return;
    let cancelado = false;
    definir((e) => ({ ...e, falhou: false }));
    fetch(endereco)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((c) => !cancelado && definir({ conteudo: c, falhou: false }))
      .catch(() => !cancelado && definir({ conteudo: null, falhou: true }));
    return () => {
      cancelado = true;
    };
  }, [endereco, tentativa]);
  return estado;
}

/**
 * Orgânico: as bases, nos municípios que o nome de cada região cita. Digital: as regiões sem lugar no mapa
 * cujas localidades são municípios ("MA - ALCÂNTARA"), uma luz onde há cliente.
 */
export function useMapaInicio(unidades: Unidade[], mapa: string | undefined, escolhida: string | null, verDigital: boolean) {
  const [tentativa, definirTentativa] = useState(0);
  const doEstado = useArquivo<Municipio[]>(mapa ? `/mapas/${mapa}.json` : null, tentativa);
  const estado = useMemo(() => (doEstado.conteudo ? abrirAneis(doEstado.conteudo) : null), [doEstado.conteudo]);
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

  // só pesa para quem abre o Digital
  const temDigital = localidades.length > 0;
  const doBrasil = useArquivo<Brasil>(temDigital && verDigital ? '/mapas/brasil.json' : null, tentativa);
  const brasil = useMemo(() => (doBrasil.conteudo ? { ...doBrasil.conteudo, estados: abrirAneis(doBrasil.conteudo.estados) } : null), [doBrasil.conteudo]);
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

  // o interior da região escolhida: os setores de cada município e as localidades com clientes
  const [interior, definirInterior] = useState<{ regiaoId: string; malhas: Malha[]; localidades: string[] } | null>(null);
  const municipios = organico.find((o) => o.id === escolhida)?.formas.map((m) => m.nome).join('|') ?? '';
  useEffect(() => {
    if (!escolhida || !municipios) return;
    let cancelado = false;
    const malhas = Promise.all(
      municipios.split('|').map(async (nome): Promise<Malha | null> => {
        const arquivo = nomeDeArquivo(nome);
        const [m, l] = await Promise.all([baixarMapa<Malha>(`setores/${arquivo}`), baixarMapa<ArquivoLugares>(`lugares/${arquivo}`)]);
        return m && { ...m, nome, setores: abrirAneis(m.setores, PASSO_SETORES), pontos: l ? pontosDe(l) : [] };
      }),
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

  return {
    interior,
    terra: estado ?? SEM_TERRA,
    organico,
    digital,
    temDigital,
    falhou: doEstado.falhou || doBrasil.falhou,
    tentarDeNovo: () => definirTentativa((n) => n + 1),
  };
}
