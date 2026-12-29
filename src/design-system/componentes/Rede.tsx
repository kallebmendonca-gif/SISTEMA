import type { CSSProperties } from 'react';
import { iniciais } from '../utilitarios/iniciais';

export interface PontoRede {
  id: string;
  nome: string;
  /** ainda não entra: só o contorno */
  vazado?: boolean;
}

export interface NoRede {
  id: string;
  nome: string;
  pontos: PontoRede[];
  /** não é um lugar: contorno tracejado, sem ligação com o centro */
  solto?: boolean;
}

const LARGO = 1000;
const ALTO = 640;
const CENTRO = { x: 500, y: 320 };
const RAIO_CENTRO = 74;
const RAIO_NO = 30;
const PASSO = 27;
/** mais que isto não cabe no leque: o último vira "+N" */
const CABEM = 11;

const mdc = (a: number, b: number): number => (b ? mdc(b, a % b) : a);

const RAIO_X = 350;
const RAIO_Y = 215;

/** ângulos que dividem o contorno da elipse em trechos iguais, a partir do alto */
function dividirElipse(n: number): number[] {
  const PASSOS = 720;
  const ponto = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / PASSOS;
  const andado = [0];
  for (let i = 1; i <= PASSOS; i++) {
    const [a, b] = [ponto(i - 1), ponto(i)];
    andado.push(andado[i - 1] + Math.hypot(RAIO_X * (Math.cos(b) - Math.cos(a)), RAIO_Y * (Math.sin(b) - Math.sin(a))));
  }
  return Array.from({ length: n }, (_, i) => ponto(andado.findIndex((d) => d >= (andado[PASSOS] * i) / n)));
}

/** os nós na elipse, com os mais cheios longe uns dos outros */
function espalhar(nos: NoRede[]): Array<NoRede & { angulo: number; x: number; y: number }> {
  const n = nos.length;
  let salto = Math.max(1, Math.round(n * 0.38));
  while (mdc(salto, n) !== 1) salto += 1;
  const angulos = dividirElipse(n);
  return [...nos]
    .sort((a, b) => b.pontos.length - a.pontos.length)
    .map((no, i) => {
      const angulo = angulos[(i * salto) % n];
      return { ...no, angulo, x: CENTRO.x + RAIO_X * Math.cos(angulo), y: CENTRO.y + RAIO_Y * Math.sin(angulo) };
    });
}

/** o leque de pontos para fora do nó, em fileiras */
function leque(quantos: number, angulo: number): Array<{ x: number; y: number }> {
  const lugares: Array<{ x: number; y: number }> = [];
  for (let raio = RAIO_NO + 21; lugares.length < quantos; raio += PASSO) {
    const cabem = Math.max(1, Math.floor((raio * 2.3) / PASSO) + 1);
    const nesta = Math.min(cabem, quantos - lugares.length);
    for (let i = 0; i < nesta; i++) {
      const a = angulo + ((i - (nesta - 1) / 2) * PASSO) / raio;
      lugares.push({ x: Math.cos(a) * raio, y: Math.sin(a) * raio });
    }
  }
  return lugares;
}

const lugar = (x: number, y: number): CSSProperties => ({ left: `${(x / LARGO) * 100}%`, top: `${(y / ALTO) * 100}%` });

export interface PropriedadesRede {
  rotulo: string;
  centro: { id: string; valor: number; nome: string; pontos: PontoRede[] };
  nos: NoRede[];
  ativo: string;
  aoEscolher: (id: string) => void;
}

/** a rede: o centro, os grupos em volta e as pessoas de cada um; escolher um filtra, escolher de novo desfaz */
export function Rede({ rotulo, centro, nos, ativo, aoEscolher }: PropriedadesRede) {
  const postos = espalhar(nos);
  const escolher = (id: string) => aoEscolher(id === ativo ? '' : id);
  const orbita = centro.pontos.slice(0, 24);
  return (
    <div className="nova-rede" role="group" aria-label={rotulo} data-escolhido={ativo ? true : undefined}>
      <svg viewBox={`0 0 ${LARGO} ${ALTO}`} aria-hidden="true">
        <defs>
          {postos.map((n, i) => (
            <linearGradient key={n.id} id={`nova-rede-${i}`} gradientUnits="userSpaceOnUse" x1={CENTRO.x} y1={CENTRO.y} x2={n.x} y2={n.y}>
              <stop offset="0.15" className="de" />
              <stop offset="1" className="ate" />
            </linearGradient>
          ))}
        </defs>
        <circle className="halo" cx={CENTRO.x} cy={CENTRO.y} r={168} />
        <circle className="escala" cx={CENTRO.x} cy={CENTRO.y} r={140} />
        {postos.map((n, i) => (
          <g key={n.id} data-ativo={n.id === ativo || undefined}>
            {!n.solto && <line x1={CENTRO.x} y1={CENTRO.y} x2={n.x} y2={n.y} stroke={`url(#nova-rede-${i})`} />}
            {leque(Math.min(n.pontos.length, CABEM), n.angulo).map((p, j) => (
              <line key={j} className="fio" x1={n.x} y1={n.y} x2={n.x + p.x} y2={n.y + p.y} />
            ))}
          </g>
        ))}
      </svg>
      {orbita.map((p, i) => {
        const a = -Math.PI / 2 + (2 * Math.PI * i) / orbita.length;
        return <Ponto key={p.id} ponto={p} x={CENTRO.x + Math.cos(a) * (RAIO_CENTRO + 30)} y={CENTRO.y + Math.sin(a) * (RAIO_CENTRO + 30)} apagado={Boolean(ativo) && ativo !== centro.id} />;
      })}
      <button type="button" className="centro" style={lugar(CENTRO.x, CENTRO.y)} aria-pressed={ativo === centro.id} onClick={() => escolher(centro.id)}>
        <b>{centro.valor.toLocaleString('pt-BR')}</b>
        {centro.nome}
      </button>
      {postos.map((n) => {
        const sobram = n.pontos.length - CABEM;
        const vistos = n.pontos.slice(0, sobram > 0 ? CABEM - 1 : CABEM);
        const lugares = leque(Math.min(n.pontos.length, CABEM), n.angulo);
        const apagado = Boolean(ativo) && ativo !== n.id;
        return (
          <div key={n.id} className="contents">
            {vistos.map((p, i) => (
              <Ponto key={p.id} ponto={p} x={n.x + lugares[i].x} y={n.y + lugares[i].y} apagado={apagado} />
            ))}
            {sobram > 0 && (
              <span className="ponto" aria-hidden="true" data-apagado={apagado || undefined} style={lugar(n.x + lugares[CABEM - 1].x, n.y + lugares[CABEM - 1].y)}>
                +{sobram + 1}
              </span>
            )}
            <button
              type="button"
              className="no"
              style={lugar(n.x, n.y)}
              data-solto={n.solto || undefined}
              data-acima={n.y > CENTRO.y + 60 || undefined}
              data-apagado={apagado || undefined}
              aria-pressed={n.id === ativo}
              onClick={() => escolher(n.id)}
            >
              <b>{n.pontos.length}</b>
              <span>{n.nome}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

function Ponto({ ponto, x, y, apagado }: { ponto: PontoRede; x: number; y: number; apagado: boolean }) {
  return (
    <span className="ponto" aria-hidden="true" title={ponto.nome} data-vazado={ponto.vazado || undefined} data-apagado={apagado || undefined} style={lugar(x, y)}>
      {iniciais(ponto.nome)}
    </span>
  );
}
