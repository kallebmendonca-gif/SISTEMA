import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Icone } from './Icone';
import { carregadoAte, proximaVelocidade, retomada, tempo } from './tempoVideo';

// valem para o próximo vídeo aberto, enquanto a página estiver aberta
const preferencia = { volume: 1, mudo: false, velocidade: 1 };
const paradas = new Map<string, number>();
const SALTO = 5;
const SOME_EM = 2600;

export interface PropriedadesVideo {
  url: string;
  nome: string;
  /** com ela, o vídeo aberto de novo continua de onde parou */
  chave?: string;
}

/**
 * O vídeo de um documento: toca enquanto chega, mostra o que já carregou e quando está esperando.
 * O endereço pode mudar no meio (a autorização vence): continua do mesmo ponto.
 */
export function Video({ url, nome, chave }: PropriedadesVideo) {
  const raiz = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const fundo = useRef<HTMLCanvasElement>(null);
  const [tocando, definirTocando] = useState(false);
  const [esperando, definirEsperando] = useState(true);
  const [agora, definirAgora] = useState(0);
  const [duracao, definirDuracao] = useState(0);
  const [carregado, definirCarregado] = useState(0);
  const [arraste, definirArraste] = useState<number | null>(null);
  const [volume, definirVolume] = useState(preferencia.volume);
  const [mudo, definirMudo] = useState(preferencia.mudo);
  const [velocidade, definirVelocidade] = useState(preferencia.velocidade);
  const [giro, definirGiro] = useState(0);
  const [cheia, definirCheia] = useState(false);
  const [aVista, definirAVista] = useState(true);
  const [falha, definirFalha] = useState(false);
  const [soSom, definirSoSom] = useState(false);
  const [baixando, definirBaixando] = useState<number | null>(null);
  const sumir = useRef(0);
  const arrastando = useRef(false);
  // o ponto a que voltar quando os dados chegarem
  const voltar = useRef({ em: chave ? (paradas.get(chave) ?? 0) : 0, tocar: false });

  const recarregar = useCallback(() => {
    const v = video.current;
    if (!v) return;
    definirFalha(false);
    definirEsperando(true);
    v.src = url;
    v.load();
  }, [url]);

  const primeira = useRef(true);
  useEffect(() => {
    const v = video.current;
    if (v && !primeira.current) voltar.current = { em: v.currentTime || voltar.current.em, tocar: !v.paused };
    primeira.current = false;
    recarregar();
  }, [recarregar]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.volume = volume;
    v.muted = mudo;
    v.playbackRate = velocidade;
    Object.assign(preferencia, { volume, mudo, velocidade });
  }, [volume, mudo, velocidade]);

  useEffect(() => {
    const mudou = () => definirCheia(document.fullscreenElement === raiz.current);
    document.addEventListener('fullscreenchange', mudou);
    return () => {
      document.removeEventListener('fullscreenchange', mudou);
      window.clearTimeout(sumir.current);
    };
  }, []);

  const mostrar = useCallback(() => {
    definirAVista(true);
    window.clearTimeout(sumir.current);
    sumir.current = window.setTimeout(() => definirAVista(false), SOME_EM);
  }, []);

  /** a cor do próprio vídeo preenche os lados */
  const pintar = () => {
    const [v, tela] = [video.current, fundo.current];
    if (v?.videoWidth && tela) tela.getContext('2d')?.drawImage(v, 0, 0, tela.width, tela.height);
  };

  const alternar = () => {
    const v = video.current;
    if (!v || falha) return;
    // quem interrompe antes de começar cancela o pedido: não é erro
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
    mostrar();
  };
  const irAte = (s: number) => {
    const v = video.current;
    if (!v || !duracao) return;
    v.currentTime = Math.min(duracao, Math.max(0, s));
    definirAgora(v.currentTime);
    mostrar();
  };
  const alternarCheia = () => {
    if (document.fullscreenElement === raiz.current) void document.exitFullscreen();
    else if (raiz.current?.requestFullscreen) void raiz.current.requestFullscreen().catch(() => undefined);
    // no iPhone só o próprio vídeo abre em tela cheia
    else (video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  };
  const mudarVolume = (n: number) => {
    definirVolume(Math.min(1, Math.max(0, Math.round(n * 100) / 100)));
    definirMudo(n <= 0);
    mostrar();
  };

  async function baixar() {
    definirBaixando(0);
    try {
      const r = await fetch(url);
      if (!r.ok || !r.body) throw new Error();
      const total = Number(r.headers.get('content-length')) || 0;
      const partes: BlobPart[] = [];
      const leitor = r.body.getReader();
      for (let lido = 0; ; ) {
        const { done, value } = await leitor.read();
        if (done) break;
        partes.push(value as unknown as BlobPart);
        lido += value.length;
        if (total) definirBaixando(Math.floor((lido / total) * 100));
      }
      const endereco = URL.createObjectURL(new Blob(partes));
      const a = document.createElement('a');
      a.href = endereco;
      a.download = nome;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(endereco), 10_000);
    } catch {
      window.open(url, '_blank', 'noopener');
    } finally {
      definirBaixando(null);
    }
  }

  function aoTeclar(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const noBotao = (e.target as HTMLElement).closest('button, a');
    const tecla = e.key.toLowerCase();
    if ((tecla === ' ' || tecla === 'enter') && noBotao) return e.stopPropagation();
    const acoes: Record<string, () => void> = {
      ' ': alternar,
      k: alternar,
      arrowleft: () => irAte(agora - SALTO),
      arrowright: () => irAte(agora + SALTO),
      arrowup: () => mudarVolume(volume + 0.1),
      arrowdown: () => mudarVolume(volume - 0.1),
      m: () => definirMudo((x) => !x),
      f: alternarCheia,
    };
    if (!acoes[tecla]) return;
    e.preventDefault();
    e.stopPropagation();
    acoes[tecla]();
  }

  const ponto = arraste ?? agora;
  const parte = (n: number) => `${duracao ? Math.min(100, (n / duracao) * 100) : 0}%`;
  const semSom = mudo || volume === 0;
  const controles = aVista || !tocando || arraste !== null;

  return (
    <div
      ref={raiz}
      className="ds-video"
      role="group"
      aria-label={`Vídeo ${nome}`}
      tabIndex={0}
      data-controles={controles || undefined}
      onKeyDown={aoTeclar}
      onPointerMove={mostrar}
      onFocus={mostrar}
      onPointerLeave={() => definirAVista(false)}
    >
      <canvas ref={fundo} width={24} height={24} aria-hidden="true" />
      <video
        ref={video}
        playsInline
        preload="metadata"
        data-deitado={giro % 180 ? '' : undefined}
        style={{ '--giro': `${giro}deg` } as CSSProperties}
        onClick={() => {
          // no toque, o primeiro só traz os controles
          if (controles || !window.matchMedia('(hover: none)').matches) alternar();
          else mostrar();
        }}
        onDoubleClick={alternarCheia}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          definirDuracao(Number.isFinite(v.duration) ? v.duration : 0);
          definirSoSom(!v.videoWidth);
          v.playbackRate = velocidade;
          const em = retomada(voltar.current.em, v.duration);
          if (em) v.currentTime = em;
          if (voltar.current.tocar) void v.play().catch(() => undefined);
          voltar.current = { em, tocar: false };
        }}
        onLoadedData={() => {
          definirEsperando(false);
          // o primeiro quadro só pode ser copiado depois de aparecer
          video.current?.requestVideoFrameCallback?.(pintar);
          pintar();
        }}
        onDurationChange={(e) => definirDuracao(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onProgress={(e) => {
          const { buffered, currentTime } = e.currentTarget;
          definirCarregado(carregadoAte(Array.from({ length: buffered.length }, (_, i) => [buffered.start(i), buffered.end(i)]), currentTime));
        }}
        onTimeUpdate={(e) => {
          definirAgora(e.currentTarget.currentTime);
          if (chave) paradas.set(chave, e.currentTarget.currentTime);
          pintar();
        }}
        onPlay={() => {
          definirTocando(true);
          mostrar();
        }}
        onPause={() => definirTocando(false)}
        onWaiting={() => definirEsperando(true)}
        onSeeking={() => definirEsperando(true)}
        onSeeked={() => {
          definirEsperando(false);
          pintar();
        }}
        onCanPlay={() => definirEsperando(false)}
        onPlaying={() => definirEsperando(false)}
        onError={(e) => {
          const v = e.currentTarget;
          if (!v.getAttribute('src')) return;
          voltar.current = { em: agora, tocar: false };
          definirFalha(true);
          definirEsperando(false);
          definirTocando(false);
        }}
      />

      {falha ? (
        <div className="aviso" role="alert">
          <strong>Não foi possível tocar o vídeo</strong>
          <div>
            <button type="button" onClick={recarregar}>
              <Icone nome="refresh" tamanho={16} /> Tentar de novo
            </button>
            <button type="button" disabled={baixando !== null} onClick={() => void baixar()}>
              <Icone nome="download" tamanho={16} /> {baixando === null ? 'Baixar' : `${baixando}%`}
            </button>
          </div>
        </div>
      ) : (
        <>
          {soSom && duracao > 0 && <p className="aviso">Este vídeo só tem som no navegador. Baixe para ver a imagem.</p>}
          {esperando ? <span className="espera" role="status" aria-label="Carregando o vídeo" /> : !tocando && !soSom && (
            <button type="button" className="tocar" aria-label="Tocar" onClick={alternar}>
              <Icone nome="play" tamanho={26} />
            </button>
          )}
          <div className="barra">
            <div className="trilho" style={{ '--feito': parte(ponto), '--carregado': parte(Math.max(carregado, agora)) } as CSSProperties}>
              <input
                type="range"
                min={0}
                max={duracao || 1}
                step={0.1}
                value={Math.min(ponto, duracao || 1)}
                disabled={!duracao}
                aria-label="Posição no vídeo"
                aria-valuetext={`${tempo(ponto)} de ${tempo(duracao)}`}
                onPointerDown={() => (arrastando.current = true)}
                onChange={(e) => (arrastando.current ? definirArraste(Number(e.target.value)) : irAte(Number(e.target.value)))}
                onPointerUp={(e) => {
                  arrastando.current = false;
                  irAte(Number(e.currentTarget.value));
                  definirArraste(null);
                }}
                onPointerCancel={() => {
                  arrastando.current = false;
                  definirArraste(null);
                }}
              />
              {arraste !== null && <output>{tempo(arraste)}</output>}
            </div>
            <div className="botoes">
              <button type="button" aria-label={tocando ? 'Pausar' : 'Tocar'} title={tocando ? 'Pausar' : 'Tocar'} onClick={alternar}>
                <Icone nome={tocando ? 'pause' : 'play'} tamanho={18} />
              </button>
              <span className="tempo">
                {tempo(ponto)} <small>/ {tempo(duracao)}</small>
              </span>
              <span className="som">
                <button type="button" aria-label={semSom ? 'Ligar o som' : 'Tirar o som'} title={semSom ? 'Ligar o som' : 'Tirar o som'} onClick={() => (volume === 0 ? mudarVolume(1) : definirMudo((x) => !x))}>
                  <Icone nome={semSom ? 'volume-x' : 'volume'} tamanho={18} />
                </button>
                <input type="range" min={0} max={1} step={0.05} value={semSom ? 0 : volume} aria-label="Volume" style={{ '--feito': `${(semSom ? 0 : volume) * 100}%` } as CSSProperties} onChange={(e) => mudarVolume(Number(e.target.value))} />
              </span>
              <button type="button" className="velocidade" aria-label={`Velocidade ${String(velocidade).replace('.', ',')}`} title="Velocidade" data-mudada={velocidade !== 1 || undefined} onClick={() => definirVelocidade(proximaVelocidade)}>
                {String(velocidade).replace('.', ',')}×
              </button>
              <button type="button" aria-label="Girar" title="Girar" onClick={() => definirGiro((g) => (g + 90) % 360)}>
                <Icone nome="rotate-cw" tamanho={17} />
              </button>
              <button type="button" aria-label="Baixar" title="Baixar" disabled={baixando !== null} onClick={() => void baixar()}>
                {baixando === null ? <Icone nome="download" tamanho={17} /> : <small>{baixando}%</small>}
              </button>
              <button type="button" aria-label={cheia ? 'Sair da tela cheia' : 'Tela cheia'} title={cheia ? 'Sair da tela cheia' : 'Tela cheia'} onClick={alternarCheia}>
                <Icone nome={cheia ? 'contract' : 'expand'} tamanho={17} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
