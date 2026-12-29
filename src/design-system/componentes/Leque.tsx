import { useState, type CSSProperties } from 'react';

export interface GomoLeque {
  id: string;
  nome: string;
  /** só daqui: linha inteira, com a ponta marcada */
  proprios: number;
  /** daqui e de outros lugares: linha curta */
  divididos: number;
}

const LARGO = 928;
const ALTO = 482;
const C = { x: 464, y: 424 };
const ESCALA = [172, 178] as const;
const DENTRO = 188;
const CURTA = 284;
const INTEIRA = 340;
const BORDA = 360;
// os nomes pedem mais folga dos lados do que em cima
const NOMES = { x: 412, y: 396 };

const ponto = (raio: number, angulo: number) => ({ x: C.x + Math.cos(angulo) * raio, y: C.y + Math.sin(angulo) * raio });
const arco = (raio: number, de = Math.PI, ate = 2 * Math.PI) => {
  const [a, b] = [ponto(raio, de), ponto(raio, ate)];
  return `M${a.x} ${a.y} A${raio} ${raio} 0 0 1 ${b.x} ${b.y}`;
};
const lugar = (p: { x: number; y: number }): CSSProperties => ({ left: `${(p.x / LARGO) * 100}%`, top: `${(p.y / ALTO) * 100}%` });

export interface PropriedadesLeque {
  rotulo: string;
  gomos: GomoLeque[];
  /** o que a cúpula mostra */
  total: number;
  nomeTotal: string;
  /** quem não cabe num gomo, sob a cúpula */
  outros: Array<{ id: string; nome: string; total: number }>;
  ativo: string;
  aoEscolher: (id: string) => void;
}

/** o leque: um gomo por lugar e uma linha por pessoa; escolher um filtra, escolher de novo desfaz */
export function Leque({ rotulo, gomos, total, nomeTotal, outros, ativo, aoEscolher }: PropriedadesLeque) {
  const [sobre, definirSobre] = useState('');
  const escolher = (id: string) => aoEscolher(id === ativo ? '' : id);
  const vao = Math.PI / Math.max(1, gomos.length);
  const riscos = Math.max(1, Math.round(Math.PI / 0.0125));

  return (
    <div className="nova-leque" role="group" aria-label={rotulo} data-escolhido={gomos.some((g) => g.id === ativo) || undefined}>
      <svg viewBox={`0 0 ${LARGO} ${ALTO}`} aria-hidden="true">
        <defs>
          <radialGradient id="nova-leque-linha" gradientUnits="userSpaceOnUse" cx={C.x} cy={C.y} r={INTEIRA}>
            <stop offset={DENTRO / INTEIRA} className="de" />
            <stop offset="1" className="ate" />
          </radialGradient>
        </defs>
        <path className="borda" d={arco(BORDA)} />
        {Array.from({ length: riscos + 1 }, (_, i) => {
          const a = Math.PI + (Math.PI * i) / riscos;
          const [p, q] = [ponto(ESCALA[0], a), ponto(ESCALA[1], a)];
          return <line key={i} className="risco" x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
        })}
        {gomos.map((g, i) => {
          const meio = Math.PI + vao * (i + 0.5);
          const n = g.proprios + g.divididos;
          // os próprios no meio do gomo, os divididos dos lados
          const antes = Math.floor(g.divididos / 2);
          // com pouca gente as linhas não se espalham demais
          const passo = Math.min((vao * 0.88) / Math.max(1, n), 0.0135);
          // a pétala: a linha encurta do meio para as beiradas
          const altura = (j: number, quantas: number) => (quantas < 2 ? 1 : 0.42 + 0.58 * Math.cos((Math.PI / 2) * ((2 * j) / (quantas - 1) - 1)) ** 1.4);
          return (
            <g
              key={g.id}
              className="gomo"
              data-ativo={g.id === ativo || undefined}
              data-sobre={g.id === sobre || undefined}
              onClick={() => escolher(g.id)}
              onPointerEnter={() => definirSobre(g.id)}
              onPointerLeave={() => definirSobre('')}
            >
              <path className="alvo" d={`${arco(BORDA, meio - vao / 2, meio + vao / 2)} L${C.x} ${C.y} Z`} />
              {Array.from({ length: n }, (_, j) => {
                const a = meio + (j - (n - 1) / 2) * passo;
                const inteira = j >= antes && j < antes + g.proprios;
                const [p, q] = [ponto(DENTRO, a), ponto(inteira ? CURTA + (INTEIRA - CURTA) * altura(j - antes, g.proprios) : DENTRO + (CURTA - DENTRO) * altura(j, n), a)];
                return (
                  <g key={j} style={{ animationDelay: `${(i * 28 + j * 6).toFixed(0)}ms` }} className="pessoa" data-inteira={inteira || undefined}>
                    <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} />
                    {inteira && <circle cx={q.x} cy={q.y} r={2.2} />}
                  </g>
                );
              })}
              <path className="trecho" d={arco(BORDA, meio - vao * 0.41, meio + vao * 0.41)} />
            </g>
          );
        })}
      </svg>
      <button type="button" className="cupula" style={lugar(C)} aria-label={`${nomeTotal}: ${total}. Mostrar todas`} onClick={() => aoEscolher('')}>
        <b>{total.toLocaleString('pt-BR')}</b>
        <span>{nomeTotal}</span>
      </button>
      {gomos.map((g, i) => (
        <button
          key={g.id}
          type="button"
          className="nome"
          style={lugar({ x: C.x + Math.cos(Math.PI + vao * (i + 0.5)) * NOMES.x, y: C.y + Math.sin(Math.PI + vao * (i + 0.5)) * NOMES.y })}
          aria-pressed={g.id === ativo}
          data-sobre={g.id === sobre || undefined}
          onClick={() => escolher(g.id)}
          onPointerEnter={() => definirSobre(g.id)}
          onPointerLeave={() => definirSobre('')}
        >
          <b>{(g.proprios + g.divididos).toLocaleString('pt-BR')}</b>
          {g.nome}
        </button>
      ))}
      {outros.length > 0 && (
        <div className="outros">
          {outros.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.id === ativo} onClick={() => escolher(o.id)}>
              <b>{o.total.toLocaleString('pt-BR')}</b> {o.nome}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
