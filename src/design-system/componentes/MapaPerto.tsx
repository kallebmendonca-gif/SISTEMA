import { useId, useMemo, useState } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { acharLugar, aproximacao, meioDoLugar, tracado } from '../utilitarios/mapa';
import type { Malha, Municipio, Projecao } from '../utilitarios/mapa';

export interface PropriedadesMapaPerto {
  largura: number;
  altura: number;
  projecao: Projecao;
  /** de onde o desenho parte e para onde volta: o lugar dele no mapa inteiro */
  origem: string;
  saindo: boolean;
  /** clicar fora da área */
  aoSair: () => void;
  terra: Municipio[];
  formas: Municipio[];
  malhas: Malha[];
  /** da que tem mais clientes para a que tem menos */
  localidades: string[];
}

const LUPA = 5;
const mover = (t: { x: number; y: number; escala: number }) => `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) scale(${t.escala.toFixed(4)})`;

interface Ponto {
  chave: string;
  nome: string;
  x: number;
  y: number;
}

/** o interior de uma área: os setores censitários e uma luz em cada localidade com cliente */
export function MapaPerto({ largura, altura, projecao: inteira, origem, saindo, aoSair, terra, formas, malhas, localidades }: PropriedadesMapaPerto) {
  const chave = useId().replace(/:/g, '');
  const [apontado, definirApontado] = useState<Ponto | null>(null);
  const estreito = largura < 640;
  // clicar dentro da área aproxima de novo, em volta do ponto; clicar outra vez volta
  const [foco, definirFoco] = useState<{ x: number; y: number } | null>(null);
  const [jaFocou, definirJaFocou] = useState<{ x: number; y: number } | null>(null);
  const projecao = useMemo<Projecao>(() => {
    if (!foco) return inteira;
    return (x, y) => {
      const [px, py] = inteira(x, y);
      return [largura / 2 + (px - foco.x) * LUPA, altura / 2 + (py - foco.y) * LUPA];
    };
  }, [inteira, foco, largura, altura]);
  // cada aproximação parte de onde a anterior estava
  const partida = useMemo(() => {
    if (!jaFocou) return origem;
    const lupa: Projecao = (x, y) => {
      const [px, py] = inteira(x, y);
      return [largura / 2 + (px - jaFocou.x) * LUPA, altura / 2 + (py - jaFocou.y) * LUPA];
    };
    return mover(foco ? aproximacao(lupa, inteira) : aproximacao(inteira, lupa));
  }, [jaFocou, foco, origem, inteira, largura, altura]);
  const aoClicar = (e: MouseEvent) => {
    definirApontado(null);
    if (foco) return definirFoco(null);
    const caixa = e.currentTarget.closest('.perto')!.getBoundingClientRect();
    const novo = { x: e.clientX - caixa.left, y: e.clientY - caixa.top };
    definirJaFocou(novo);
    definirFoco(novo);
  };

  const fundo = useMemo(() => ({ terra: tracado(terra, projecao), contorno: tracado(formas, projecao) }), [terra, formas, projecao]);

  const { pontos, acesos, faltam } = useMemo(() => {
    const achados = new Map<string, Ponto>();
    const doLugar = new Set<object>();
    const semLugar: string[] = [];
    for (const nome of malhas.length ? localidades : []) {
      const lugar = acharLugar(nome, malhas);
      if (!lugar) {
        semLugar.push(nome);
        continue;
      }
      const id = `${lugar.municipio}|${lugar.nome}`;
      if (achados.has(id)) continue;
      const [x, y] = projecao(...meioDoLugar(lugar.setores));
      achados.set(id, { chave: id, nome: lugar.nome, x, y });
      lugar.setores.forEach((s) => doLugar.add(s));
    }
    return { pontos: [...achados.values()], acesos: doLugar, faltam: semLugar };
  }, [malhas, localidades, projecao]);

  const setores = useMemo(
    () =>
      malhas.flatMap((m) =>
        m.setores.map((s, i) => {
          const [x, y] = meioDoLugar([s]);
          const [px, py] = projecao(x, y);
          return {
            d: tracado([{ nome: '', aneis: s.aneis }], projecao),
            tipo: acesos.has(s) ? 'aceso' : s.u ? 'urbano' : 'rural',
            ponto: { chave: `${m.nome}${i}`, nome: s.l.length ? m.lugares[s.l[0]] : m.nome, x: px, y: py },
          };
        }),
      ),
    [malhas, acesos, projecao],
  );

  // os nomes que cabem sem um cobrir o outro; os demais aparecem ao apontar
  const nomes = useMemo(() => {
    const postos: Array<Ponto & { l: number }> = [];
    for (const p of pontos) {
      const l = p.nome.length * (estreito ? 6 : 7) + 20;
      const x = Math.min(largura - l / 2 - 8, Math.max(l / 2 + 8, p.x));
      for (const y of [p.y - 40, p.y + 20]) {
        if (y < 76 || y > altura - 20 || p.x < 0 || p.x > largura) continue;
        if (postos.some((o) => Math.abs(o.x - x) < (o.l + l) / 2 + 4 && Math.abs(o.y - y) < 28)) continue;
        if (pontos.some((o) => o !== p && Math.abs(o.x - x) < l / 2 && Math.abs(o.y - 3 - y) < 14)) continue;
        postos.push({ ...p, x, y, l });
        break;
      }
    }
    return postos;
  }, [pontos, estreito, largura, altura]);

  return (
    <div className="perto" data-saindo={saindo || undefined}>
      <div key={foco ? 'lupa' : 'inteira'} className="desenho" data-lupa={jaFocou ? true : undefined} data-focada={foco ? true : undefined} style={{ '--origem': saindo ? origem : partida } as CSSProperties}>
        <svg width={largura} height={altura} onClick={foco ? aoClicar : aoSair} role="img" aria-label={`Localidades com clientes: ${pontos.map((p) => p.nome).join(', ')}`}>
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
          <path className="terra" d={fundo.terra} fill={`url(#${chave}-pontos)`} />
          <path className="espessura" d={fundo.contorno} transform="translate(0 14)" />
          <path className="chao" d={fundo.contorno} />
          <g className="setores" key={malhas.length ? 'com' : 'sem'} onClick={(e) => { e.stopPropagation(); aoClicar(e); }} onMouseLeave={() => definirApontado(null)}>
            {setores.map((s) => (
              <path key={s.ponto.chave} className={s.tipo} d={s.d} onMouseEnter={() => definirApontado(s.ponto)} />
            ))}
          </g>
          <path className="contorno" d={fundo.contorno} />
          <g className="luzes" onClick={(e) => { e.stopPropagation(); aoClicar(e); }}>
            {pontos.map((p, i) => (
              <g key={p.chave} style={{ '--espera': `${(i * 0.37) % 3}s` } as CSSProperties} onMouseEnter={() => definirApontado(p)} onMouseLeave={() => definirApontado(null)}>
                <rect x={p.x - 1} y={p.y - 29} width="2" height="26" fill={`url(#${chave}-feixe)`} />
                <circle className="halo" cx={p.x} cy={p.y - 3} r="6" />
                <circle cx={p.x} cy={p.y - 3} r="2.25" />
              </g>
            ))}
          </g>
        </svg>
      </div>
      <div className="nomes" key={foco ? 'nomes-lupa' : 'nomes'}>
        {nomes.map((p) => (
          <span key={p.chave} className="etiqueta" style={{ left: p.x, top: p.y }}>
            {p.nome}
          </span>
        ))}
        {apontado && !nomes.some((n) => n.chave === apontado.chave) && (
          <span className="etiqueta apontada" style={{ left: Math.min(largura - 90, Math.max(90, apontado.x)), top: Math.max(20, apontado.y - 40) }}>
            {apontado.nome}
          </span>
        )}
      </div>
      {faltam.length > 0 && (
        <details className="nova-vidro faltam">
          <summary>Sem lugar no mapa</summary>
          <ul>
            {faltam.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
