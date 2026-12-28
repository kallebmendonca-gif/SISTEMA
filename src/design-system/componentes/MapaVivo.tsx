import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { aproximacao, arrumarEtiquetas, centroDe, limitesDe, linhasDeGrau, projetar, tracado } from '../utilitarios/mapa';
import type { Malha, Municipio } from '../utilitarios/mapa';
import { MapaPerto } from './MapaPerto';

export interface AreaNoMapa {
  id: string;
  nome: string;
  formas: Municipio[];
  /** há prazo vencido ou perto de vencer */
  alerta?: boolean;
}

/** um ponto de luz: x e y em milésimos de grau */
export interface LuzNoMapa {
  nome: string;
  x: number;
  y: number;
}

export type Margens = [number, number, number, number];

export interface PropriedadesMapaVivo {
  terra: Municipio[];
  areas: AreaNoMapa[];
  luzes?: LuzNoMapa[];
  ativa?: string | null;
  /** sem ela, o mapa só mostra */
  aoEscolher?: (id: string | null) => void;
  /** o que os cartões por cima ocupam: topo, direita, base e esquerda (na tela pequena, os cartões vão para baixo) */
  margens: Margens;
  rotulo: string;
  /** o interior da área escolhida; com ele, escolher aproxima o mapa */
  interior?: { malhas: Malha[]; localidades: string[] };
}

const CAMADAS = 7;
const grau = (g: number, positivo: string, negativo: string) => `${Math.abs(g).toLocaleString('pt-BR')}° ${g < 0 ? negativo : positivo}`;

/** o mapa como uma mesa de luz: a terra em pontos, as áreas como blocos acesos e as luzes onde há gente */
export function MapaVivo({ terra, areas, luzes = [], ativa = null, aoEscolher, margens: porCima, rotulo, interior }: PropriedadesMapaVivo) {
  const caixa = useRef<HTMLDivElement>(null);
  const [{ l, a }, definirTamanho] = useState({ l: 0, a: 0 });
  const [apontada, definirApontada] = useState<string | null>(null);
  const chave = useId().replace(/:/g, '');

  useEffect(() => {
    if (!caixa.current) return;
    const o = new ResizeObserver(([e]) => definirTamanho({ l: Math.round(e.contentRect.width), a: Math.round(e.contentRect.height) }));
    o.observe(caixa.current);
    return () => o.disconnect();
  }, []);

  const estreito = l < 640;
  const margens: Margens = a > 400 ? porCima : [104, 28, 40, 28];
  const geografia = `${areas.map((x) => x.id).join()}|${luzes.length}|${margens.join()}`;
  const desenho = useMemo(() => {
    // com luzes, o quadro é delas; sem, é das áreas
    const alvo = luzes.length ? [{ nome: '', aneis: [luzes.flatMap((p) => [p.x, p.y])] }] : areas.flatMap((x) => x.formas);
    const limites = limitesDe(alvo);
    if (!l || !a || !limites) return null;
    const p = projetar(limites, l, a, margens);
    const graus = linhasDeGrau(limites);
    return {
      p,
      terra: tracado(terra, p),
      areas: new Map(
        areas.map((x) => {
          const d = tracado(x.formas, p);
          // com luzes, a etiqueta aponta para o meio delas, não para o meio do estado
          const dentro = luzes.filter((z) => z.nome.startsWith(`${x.id} - `));
          const centro = dentro.length ? p(dentro.reduce((s, z) => s + z.x, 0) / dentro.length, dentro.reduce((s, z) => s + z.y, 0) / dentro.length) : p(...centroDe(x.formas));
          return [x.id, { d, centro }];
        }),
      ),
      luzes: luzes.map((z) => ({ nome: z.nome, lugar: p(z.x, z.y) })),
      longitudes: graus.longitudes.map((g) => ({ g, x: p(g * 1000, 0)[0] })).filter((g) => g.x > 24 && g.x < l - 24),
      latitudes: graus.latitudes.map((g) => ({ g, y: p(0, g * 1000)[1] })).filter((g) => g.y > 72 && g.y < a - 24),
    };
    // a forma só muda com o tamanho e com o que está no mapa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l, a, terra, geografia]);

  const altura = luzes.length ? 3 : estreito ? 5 : 9;
  const etiquetas = useMemo(
    () =>
      desenho
        ? arrumarEtiquetas(
            areas.map((x) => {
              const [cx, cy] = desenho.areas.get(x.id)!.centro;
              return { id: x.id, x: cx, y: cy - altura, largura: x.nome.length * (estreito ? 6 : 7.4) + (x.alerta ? 38 : estreito ? 18 : 28) };
            }),
            l - Math.max(0, margens[1] - 40),
            estreito ? 24 : 30,
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [desenho, estreito, altura],
  );

  // a área fica no mapa até o recuo terminar
  const escolhida = interior && ativa ? (areas.find((x) => x.id === ativa) ?? null) : null;
  const [saindo, definirSaindo] = useState<AreaNoMapa | null>(null);
  const ultima = useRef<AreaNoMapa | null>(null);
  useEffect(() => {
    if (escolhida) {
      ultima.current = escolhida;
      definirSaindo(null);
      return;
    }
    if (!ultima.current) return;
    definirSaindo(ultima.current);
    ultima.current = null;
    const t = setTimeout(() => definirSaindo(null), 750);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escolhida?.id]);

  const area = escolhida ?? saindo;
  const perto = useMemo(() => {
    const limites = area && desenho ? limitesDe(area.formas) : null;
    if (!limites || !desenho) return null;
    const p = projetar(limites, l, a, a > 400 ? [92, 72, 56, 72] : [72, 24, 28, 24]);
    return { p, ida: aproximacao(desenho.p, p), volta: aproximacao(p, desenho.p) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area?.id, desenho]);
  const mover = (t: { x: number; y: number; escala: number }) => `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) scale(${t.escala.toFixed(4)})`;

  const escolher = (id: string) => aoEscolher?.(id === ativa ? null : id);

  return (
    <div className="nova-mapa" ref={caixa} role="group" aria-label={rotulo}>
      {desenho && etiquetas && (
        <>
          <div className="longe" data-perto={escolhida ? true : undefined} style={escolhida && perto ? { transform: mover(perto.ida) } : undefined} inert={escolhida ? true : undefined}>
          <svg width={l} height={a} aria-hidden="true" onClick={() => aoEscolher?.(null)}>
            <defs>
              <pattern id={`${chave}-pontos`} width="6" height="5" patternUnits="userSpaceOnUse">
                <circle cx="1.5" cy="1.5" r="0.85" />
                <circle cx="4.5" cy="4" r="0.85" />
              </pattern>
              <linearGradient id={`${chave}-feixe`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" className="aceso" />
                <stop offset="1" className="apagado" />
              </linearGradient>
            </defs>
            <g className="graus">
              {desenho.longitudes.map(({ g, x }) => (
                <g key={`x${g}`}>
                  <path d={`M${x} 0V${a}`} />
                  <text x={x + 5} y={a - 10}>
                    {grau(g, 'L', 'O')}
                  </text>
                </g>
              ))}
              {desenho.latitudes.map(({ g, y }) => (
                <g key={`y${g}`}>
                  <path d={`M0 ${y}H${l}`} />
                  <text x="10" y={y - 5}>
                    {grau(g, 'N', 'S')}
                  </text>
                </g>
              ))}
            </g>
            <path className="terra" d={desenho.terra} fill={`url(#${chave}-pontos)`} />
            {/* do norte para o sul: o bloco da frente cobre o de trás */}
            {[...areas]
              .sort((x, y) => desenho.areas.get(x.id)!.centro[1] - desenho.areas.get(y.id)!.centro[1])
              .map((x, ordem) => {
                const { d, centro } = desenho.areas.get(x.id)!;
                return (
                  <g
                    key={x.id}
                    className="area"
                    style={{ '--h': `${altura}px`, '--ordem': ordem } as CSSProperties}
                    data-ativa={x.id === ativa || undefined}
                    data-apontada={x.id === apontada || undefined}
                    data-apagada={(ativa !== null && x.id !== ativa) || undefined}
                    data-livre={aoEscolher ? undefined : true}
                    onMouseEnter={() => definirApontada(x.id)}
                    onMouseLeave={() => definirApontada(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      escolher(x.id);
                    }}
                  >
                    {x.id === ativa && (
                      <g className="radar" style={{ transformOrigin: `${centro[0]}px ${centro[1]}px` }}>
                        {[0, 1, 2].map((i) => (
                          <ellipse key={i} cx={centro[0]} cy={centro[1]} rx="150" ry="117" style={{ animationDelay: `${i * 1.1}s`, transformOrigin: `${centro[0]}px ${centro[1]}px` }} />
                        ))}
                      </g>
                    )}
                    <path className="base" d={d} />
                    {Array.from({ length: CAMADAS }, (_, i) => (
                      <path key={i} className="lado" d={d} style={{ '--i': i / CAMADAS } as CSSProperties} />
                    ))}
                    <path className="topo" d={d} />
                  </g>
                );
              })}
            <g className="luzes">
              {desenho.luzes.map(({ nome, lugar: [x, y] }, i) => (
                <g key={nome} style={{ '--espera': `${(i * 0.37) % 3}s` } as CSSProperties}>
                  <title>{nome}</title>
                  <rect x={x - 1} y={y - 29} width="2" height="26" fill={`url(#${chave}-feixe)`} />
                  <circle className="halo" cx={x} cy={y - 3} r="7" />
                  <circle cx={x} cy={y - 3} r="2" />
                </g>
              ))}
            </g>
            <g className="fios">
              {areas.map((x) => {
                const e = etiquetas.get(x.id)!;
                const [cx, cy] = desenho.areas.get(x.id)!.centro;
                return (
                  <g key={x.id}>
                    <path d={`M${cx} ${cy - altura}L${e.x} ${e.y}`} />
                    {!luzes.length && <circle cx={cx} cy={cy - altura} r="2.5" />}
                  </g>
                );
              })}
            </g>
          </svg>
          {areas.map((x) => {
            const e = etiquetas.get(x.id)!;
            const estilo = { left: e.x, top: e.y };
            const conteudo = (
              <>
                {x.alerta && <i />}
                {x.nome}
              </>
            );
            return aoEscolher ? (
              <button
                key={x.id}
                type="button"
                className="etiqueta"
                style={estilo}
                aria-pressed={x.id === ativa}
                aria-label={x.alerta ? `${x.nome}, prazo perto de vencer` : undefined}
                onMouseEnter={() => definirApontada(x.id)}
                onMouseLeave={() => definirApontada(null)}
                onClick={() => escolher(x.id)}
              >
                {conteudo}
              </button>
            ) : (
              <span key={x.id} className="etiqueta" style={estilo}>
                {conteudo}
              </span>
            );
          })}
          </div>
          {area && perto && (
            <MapaPerto
              key={area.id}
              largura={l}
              altura={a}
              projecao={perto.p}
              origem={mover(perto.volta)}
              saindo={!escolhida}
              aoSair={() => aoEscolher?.(null)}
              terra={terra}
              formas={area.formas}
              malhas={interior?.malhas ?? []}
              localidades={interior?.localidades ?? []}
            />
          )}
        </>
      )}
    </div>
  );
}
