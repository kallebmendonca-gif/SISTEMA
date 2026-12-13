import { useEffect, useRef } from 'react';
import Vivus from 'vivus';
import { juntarClasses } from '../utilitarios/classes';
import {
  ALTURA_LETRA,
  LARGURA_LETRA,
  letrasDesenhaveis,
  TRACOS_LETRAS,
} from '../utilitarios/tracosLetras';

export interface PropriedadesIniciaisAnimadas {
  /** ex.: "GKM" */
  sigla: string;
  /** rótulo acessível (padrão: "Carregando") */
  rotulo?: string;
  className?: string;
}

const ESPACO = 18;
const MARGEM = 6;
const PAUSA_MS = 450;

/** desenha a sigla traço a traço (Vivus), apaga e repete enquanto estiver na tela */
export function IniciaisAnimadas({
  sigla,
  rotulo = 'Carregando',
  className,
}: PropriedadesIniciaisAnimadas) {
  const svgRef = useRef<SVGSVGElement>(null);
  const letras = letrasDesenhaveis(sigla);
  const chave = letras.join('');

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !chave) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let pausa: ReturnType<typeof setTimeout> | undefined;
    const animacao = new Vivus(
      svg,
      {
        type: 'oneByOne',
        duration: 110,
        animTimingFunction: Vivus.LINEAR,
        pathTimingFunction: Vivus.EASE_OUT,
        start: 'autostart',
      },
      (v) => {
        // fim do desenho: apaga mais rápido; fim do apagar: desenha de novo
        pausa = setTimeout(() => v.play(v.getStatus() === 'end' ? -2 : 1), PAUSA_MS);
      },
    );
    return () => {
      if (pausa) clearTimeout(pausa);
      animacao.stop().destroy();
    };
  }, [chave]);

  if (letras.length === 0) return null;
  const largura = letras.length * LARGURA_LETRA + (letras.length - 1) * ESPACO;

  return (
    <svg
      // a chave recria o SVG quando a sigla muda, para o Vivus partir de traços limpos
      key={chave}
      ref={svgRef}
      role="img"
      aria-label={rotulo}
      viewBox={`${-MARGEM} ${-MARGEM} ${largura + MARGEM * 2} ${ALTURA_LETRA + MARGEM * 2 + 2}`}
      className={juntarClasses('w-auto text-primaria', className ?? 'h-16')}
      fill="none"
      stroke="currentColor"
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {letras.map((letra, i) => (
        <g key={`${letra}-${i}`} transform={`translate(${i * (LARGURA_LETRA + ESPACO)} 0)`}>
          {TRACOS_LETRAS[letra].map((d, j) => (
            <path key={j} d={d} />
          ))}
        </g>
      ))}
    </svg>
  );
}
