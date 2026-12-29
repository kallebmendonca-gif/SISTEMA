import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { ENQUADRE_INICIAL, INCLINA_MAXIMA, ZOOM_MAXIMO, ajustarEnquadre, posicaoDaImagem, type Enquadre, type Medidas } from './enquadre';
import { Icone } from './Icone';

export interface PropriedadesEnquadrarFoto {
  url: string;
  nome: string;
  /** cada ajuste feito, do primeiro ao último: desfazer tira o último; sem nenhum, vale a foto original */
  passos: Enquadre[];
  aoMudar: (passos: Enquadre[]) => void;
  /** sem edição, mostra só como a foto fica */
  editando: boolean;
  aoEditar: (editando: boolean) => void;
  desabilitado?: boolean;
}

/** ajustes do mesmo gesto, com menos disto entre eles, contam como um só para desfazer */
const PAUSA_MS = 600;
/** a foto e as setas andam nesta fração da largura da moldura */
const PASSO = 0.02;

/** A foto na moldura 3x4 de documento: arrastar, aproximar, girar e acertar o prumo sobre a grade do rosto. */
export function EnquadrarFoto({ url, nome, passos, aoMudar, editando, aoEditar, desabilitado }: PropriedadesEnquadrarFoto) {
  const [medidas, definirMedidas] = useState<Medidas | null>(null);
  const [falhou, definirFalhou] = useState(false);
  const palco = useRef<HTMLDivElement>(null);
  const moldura = useRef<HTMLDivElement>(null);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef({ nome: '', quando: 0 });
  // vários movimentos podem chegar antes do próximo desenho
  const atuais = useRef(passos);
  atuais.current = passos;

  const enquadre = passos.at(-1) ?? ENQUADRE_INICIAL;

  function mudar(nomeGesto: string, conta: (e: Enquadre) => Enquadre) {
    if (!medidas || desabilitado) return;
    const antes = atuais.current.at(-1) ?? ENQUADRE_INICIAL;
    const depois = ajustarEnquadre(conta(antes), medidas);
    if (JSON.stringify(depois) === JSON.stringify(antes)) return;
    const agora = Date.now();
    const mesmo = gesto.current.nome === nomeGesto && (dedos.current.size > 0 || agora - gesto.current.quando < PAUSA_MS);
    gesto.current = { nome: nomeGesto, quando: agora };
    // o primeiro passo é a foto só cortada em 3x4
    const lista = atuais.current;
    atuais.current = mesmo && lista.length > 1 ? [...lista.slice(0, -1), depois] : [...(lista.length ? lista : [ENQUADRE_INICIAL]), depois];
    aoMudar(atuais.current);
  }

  /** aproxima mantendo parado o ponto sob o cursor ou entre os dedos */
  function aproximar(nomeGesto: string, fator: number, centro = { x: 0, y: 0 }) {
    mudar(nomeGesto, (e) => {
      const zoom = Math.min(Math.max(e.zoom * fator, 1), ZOOM_MAXIMO);
      const r = zoom / e.zoom;
      return { ...e, zoom, x: centro.x - (centro.x - e.x) * r, y: centro.y - (centro.y - e.y) * r };
    });
  }

  function noQuadro(x: number, y: number) {
    const q = moldura.current!.getBoundingClientRect();
    return { x: (x - q.left - q.width / 2) / q.width, y: (y - q.top - q.height / 2) / q.width };
  }

  // a roda aproxima a foto em vez de rolar a página
  const aoRodar = useRef<(e: WheelEvent) => void>(() => undefined);
  aoRodar.current = (e) => {
    e.preventDefault();
    aproximar('roda', Math.exp(-e.deltaY / 600), noQuadro(e.clientX, e.clientY));
  };
  useEffect(() => {
    const alvo = palco.current;
    if (!alvo || !editando) return;
    const ouvir = (e: WheelEvent) => aoRodar.current(e);
    alvo.addEventListener('wheel', ouvir, { passive: false });
    alvo.focus({ preventScroll: true });
    return () => alvo.removeEventListener('wheel', ouvir);
  }, [editando]);

  function aoMover(e: PointerEvent) {
    const antes = dedos.current.get(e.pointerId);
    if (!antes) return;
    const agora = { x: e.clientX, y: e.clientY };
    const outro = [...dedos.current].find(([id]) => id !== e.pointerId)?.[1];
    dedos.current.set(e.pointerId, agora);
    if (outro) {
      const distancia = (p: { x: number; y: number }) => Math.hypot(p.x - outro.x, p.y - outro.y);
      aproximar('pinca', distancia(agora) / Math.max(distancia(antes), 1), noQuadro((agora.x + outro.x) / 2, (agora.y + outro.y) / 2));
      return;
    }
    const largura = moldura.current!.getBoundingClientRect().width;
    mudar('arrasto', (q) => ({ ...q, x: q.x + (agora.x - antes.x) / largura, y: q.y + (agora.y - antes.y) / largura }));
  }

  function soltar(e: PointerEvent) {
    dedos.current.delete(e.pointerId);
    gesto.current.nome = '';
  }

  function desfazer() {
    gesto.current.nome = '';
    const menos = atuais.current.slice(0, -1);
    atuais.current = menos;
    aoMudar(menos);
    if (menos.length === 0) aoEditar(false);
  }

  function voltarAoOriginal() {
    atuais.current = [];
    aoMudar([]);
    aoEditar(false);
  }

  function aoTeclar(e: KeyboardEvent) {
    if (!editando) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (passos.length > 0) desfazer();
      return;
    }
    if ((e.target as HTMLElement).closest('input')) return;
    const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (seta) {
      e.preventDefault();
      // aqui as setas movem a foto: não trocam de arquivo
      e.stopPropagation();
      const p = e.shiftKey ? PASSO * 4 : PASSO;
      mudar('setas', (q) => ({ ...q, x: q.x + seta[0] * p, y: q.y + seta[1] * p }));
    } else if (e.key === '+' || e.key === '=' || e.key === '-') {
      e.preventDefault();
      aproximar('teclas', e.key === '-' ? 1 / 1.05 : 1.05);
    }
  }

  const foto = (
    <img
      src={url}
      alt={nome}
      draggable={false}
      onLoad={(e) => definirMedidas({ largura: e.currentTarget.naturalWidth, altura: e.currentTarget.naturalHeight })}
      onError={() => definirFalhou(true)}
      style={medidas ? posicaoDaImagem(enquadre, medidas) : { visibility: 'hidden' }}
    />
  );

  if (falhou) return <p className="ds-enquadre-falha">Não foi possível abrir a foto</p>;

  return (
    <div className="ds-enquadre" data-editando={editando || undefined} onKeyDown={aoTeclar}>
      <div
        ref={palco}
        className="palco"
        tabIndex={editando ? 0 : undefined}
        role={editando ? 'group' : undefined}
        aria-label={editando ? 'Posição da foto na moldura' : undefined}
        onPointerDown={(e) => {
          if (!editando || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={aoMover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        <div ref={moldura} className="moldura">
          {foto}
          {editando && (
            <svg viewBox="0 0 300 400" aria-hidden="true">
              <path d="M100 0V400M200 0V400M0 133.3H300M0 266.7H300" />
              <ellipse cx="150" cy="184" rx="86" ry="120" />
              <path className="olhos" d="M64 172H236" />
            </svg>
          )}
        </div>
      </div>
      <div className="controles">
        {editando ? (
          <>
            <Regua rotulo="Zoom" valor={enquadre.zoom} min={1} max={ZOOM_MAXIMO} passo={0.01} texto={`${Math.round(enquadre.zoom * 100)}%`} aoMudar={(v) => aproximar('zoom', v / (atuais.current.at(-1) ?? ENQUADRE_INICIAL).zoom)} />
            <Regua rotulo="Inclinação" valor={enquadre.inclina} min={-INCLINA_MAXIMA} max={INCLINA_MAXIMA} passo={0.5} texto={`${enquadre.inclina.toLocaleString('pt-BR')}°`} aoMudar={(inclina) => mudar('inclina', (e) => ({ ...e, inclina }))} />
            <div className="botoes">
              <button
                type="button"
                onClick={() => {
                  gesto.current.nome = '';
                  mudar('giro', (e) => ({ ...e, giro: ((e.giro + 90) % 360) as Enquadre['giro'], x: -e.y, y: e.x }));
                  gesto.current.nome = '';
                }}
              >
                <Icone nome="rotate-cw" /> Girar
              </button>
              <button type="button" disabled={passos.length === 0} onClick={desfazer}>
                <Icone nome="undo-2" /> Desfazer
              </button>
              <button type="button" onClick={voltarAoOriginal}>
                <Icone nome="image" /> Voltar à original
              </button>
              <button type="button" className="principal" onClick={() => aoEditar(false)}>
                <Icone nome="check" /> Concluir
              </button>
            </div>
          </>
        ) : (
          !desabilitado && (
            <div className="botoes">
              <button type="button" onClick={voltarAoOriginal}>
                <Icone nome="undo-2" /> Voltar à original
              </button>
              <button type="button" className="principal" onClick={() => aoEditar(true)}>
                <Icone nome="crop" /> Ajustar
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function Regua({ rotulo, valor, min, max, passo, texto, aoMudar }: { rotulo: string; valor: number; min: number; max: number; passo: number; texto: string; aoMudar: (v: number) => void }) {
  return (
    <label>
      <span>{rotulo}</span>
      <input type="range" min={min} max={max} step={passo} value={valor} aria-valuetext={texto} onChange={(e) => aoMudar(Number(e.target.value))} />
      <output>{texto}</output>
    </label>
  );
}
