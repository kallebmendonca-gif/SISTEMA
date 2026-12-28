import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { arrumarEtiquetas, centroDe, limitesDe, projetar, tracado } from '../utilitarios/mapa';
import type { Municipio } from '../utilitarios/mapa';

export interface BaseNoMapa {
  id: string;
  nome: string;
  municipios: Municipio[];
  /** nulo: a pessoa não vê os números desta base */
  valor: string | null;
  /** quanto da base fica cheio (0 a 1); sem ele, inteira */
  parte?: number;
  /** há prazo vencido ou perto de vencer */
  alerta?: boolean;
}

/** o estado em relevo, só com as bases acesas; a escolhida se ergue */
export function MapaBases({ municipios, bases, ativa, aoEscolher, rotulo }: { municipios: Municipio[]; bases: BaseNoMapa[]; ativa: string | null; aoEscolher: (id: string | null) => void; rotulo: string }) {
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
  const geografia = bases.map((b) => b.id).join();
  const desenho = useMemo(() => {
    const limites = limitesDe(bases.flatMap((b) => b.municipios));
    if (!l || !a || !limites) return null;
    const p = projetar(limites, l, a, l < 640 ? [120, 24, 40, 24] : [132, 64, 156, 64]);
    return {
      terra: tracado(municipios, p),
      bases: new Map(bases.map((b) => [b.id, { d: tracado(b.municipios, p), centro: p(...centroDe(b.municipios)) }])),
    };
    // a forma só muda com o tamanho e com quais bases existem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l, a, municipios, geografia]);

  const texto = (b: BaseNoMapa) => (estreito ? (b.valor ?? '') : [b.valor, b.nome].filter(Boolean).join(' '));
  const lugares = desenho
    ? arrumarEtiquetas(
        bases.filter((b) => texto(b)).map((b) => {
          const [x, y] = desenho.bases.get(b.id)!.centro;
          return { id: b.id, x, y, largura: texto(b).length * 7.4 + (b.alerta ? 40 : 28) };
        }),
        l,
      )
    : null;

  // a escolhida por cima das vizinhas
  const naOrdem = [...bases].sort((x, y) => Number(x.id === ativa) - Number(y.id === ativa));

  return (
    <div className="nova-mapa" ref={caixa} role="group" aria-label={rotulo}>
      {desenho && lugares && (
        <>
          <svg width={l} height={a} aria-hidden="true" onClick={() => aoEscolher(null)}>
            <defs>
              <pattern id={`${chave}-pontos`} width="5" height="5" patternUnits="userSpaceOnUse">
                <circle cx="1.5" cy="1.5" r="0.8" />
              </pattern>
              {bases.map((b) => (
                <linearGradient key={b.id} id={`${chave}-${b.id}`} x1="0" y1="1" x2="0" y2="0" data-ativa={b.id === ativa || undefined}>
                  <stop offset={b.parte ?? 1} className="cheio" />
                  <stop offset={b.parte ?? 1} className="vazio" />
                </linearGradient>
              ))}
            </defs>
            <path className="espessura" d={desenho.terra} />
            <path className="terra" d={desenho.terra} />
            {naOrdem.map((b) => {
              const { d } = desenho.bases.get(b.id)!;
              return (
                <g
                  key={b.id}
                  className="base"
                  data-ativa={b.id === ativa || undefined}
                  data-apontada={b.id === apontada || undefined}
                  data-apagada={(ativa !== null && b.id !== ativa) || undefined}
                  onMouseEnter={() => definirApontada(b.id)}
                  onMouseLeave={() => definirApontada(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    aoEscolher(b.id === ativa ? null : b.id);
                  }}
                >
                  <path className="lado" d={d} />
                  <g className="topo">
                    <path d={d} fill={`url(#${chave}-${b.id})`} />
                    <path className="pontos" d={d} fill={`url(#${chave}-pontos)`} />
                  </g>
                </g>
              );
            })}
            {bases.map((b) => {
              const e = lugares.get(b.id);
              const [x, y] = desenho.bases.get(b.id)!.centro;
              return (
                <g key={b.id} className="fio">
                  {e && <path d={`M${x} ${y - 6}L${e.x} ${e.y}`} />}
                  <circle cx={x} cy={y - 6} r="3" />
                </g>
              );
            })}
          </svg>
          {bases.map((b) => {
            const e = lugares.get(b.id);
            return (
              e && (
                <button
                  key={b.id}
                  type="button"
                  className="etiqueta"
                  style={{ left: e.x, top: e.y }}
                  aria-pressed={b.id === ativa}
                  aria-label={[b.nome, b.valor, b.alerta && 'prazo perto de vencer'].filter(Boolean).join(', ')}
                  onMouseEnter={() => definirApontada(b.id)}
                  onMouseLeave={() => definirApontada(null)}
                  onClick={() => aoEscolher(b.id === ativa ? null : b.id)}
                >
                  {b.alerta && <i />}
                  {b.valor && <b>{b.valor}</b>}
                  {!estreito && b.nome}
                </button>
              )
            );
          })}
        </>
      )}
    </div>
  );
}
