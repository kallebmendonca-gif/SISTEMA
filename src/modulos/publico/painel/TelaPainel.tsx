import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { Botao, Icone, LogoEscritorio, Modal, obterTemaPorId, Selecao } from '../../../design-system';
import { aplicarVariaveisTemaNoDocumento } from '../../../nucleo/configuracao/AplicadorTema';
import { useAoVivo } from '../../../nucleo/servicos/aoVivo';
import { chamadasNovas, consultarPainel, escolherVoz, textoFalado, type ChamadaPainel, type DadosPainel } from './servicoPainel';
import { useVideosPainel } from './useVideosPainel';

/** ajustes desta TV, guardados nela */
interface Ajustes {
  voz: string;
  velocidade: string;
  volumeVoz: string;
  volumeVideo: string;
}
const CHAVE_AJUSTES = 'painel_tv_ajustes';
const AJUSTES_INICIAIS: Ajustes = { voz: '', velocidade: '0.9', volumeVoz: '1', volumeVideo: '0.5' };
/** enquanto a voz fala, o vídeo fica neste tanto do volume */
const VIDEO_DURANTE_VOZ = 0.12;
const DESTAQUE_MINIMO_MS = 6000;

const TEMA = obterTemaPorId('gkm');
const PERCENTUAIS = ['0', '0.25', '0.5', '0.75', '1'].map((valor) => ({ valor, rotulo: `${Number(valor) * 100}%` }));
const esperar = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));

function lerAjustes(): Ajustes {
  try {
    return { ...AJUSTES_INICIAIS, ...(JSON.parse(localStorage.getItem(CHAVE_AJUSTES) ?? '{}') as Partial<Ajustes>) };
  } catch {
    return AJUSTES_INICIAIS;
  }
}

function falar(partes: string[], ajustes: Ajustes): Promise<void> {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  const voz = escolherVoz(speechSynthesis.getVoices(), ajustes.voz);
  speechSynthesis.cancel();
  const fala = new Promise<void>((ok) => {
    partes.forEach((texto, i) => {
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR';
      if (voz) u.voice = voz;
      u.rate = Number(ajustes.velocidade);
      u.volume = Number(ajustes.volumeVoz);
      if (i === partes.length - 1) u.onend = u.onerror = () => ok();
      speechSynthesis.speak(u);
    });
  });
  // alguns navegadores não avisam o fim da fala
  return Promise.race([fala, esperar(20_000)]);
}

/** A TV da recepção (sem login: o link é a chave). Chama por voz, mostra as últimas chamadas e toca os vídeos. */
export function TelaPainel() {
  const { token = '' } = useParams<{ token: string }>();
  const [dados, definirDados] = useState<DadosPainel | null>(null);
  const [situacao, definirSituacao] = useState<'carregando' | 'pronto' | 'invalido' | 'semConexao'>('carregando');
  const [destaque, definirDestaque] = useState<ChamadaPainel | null>(null);
  const [somLigado, definirSomLigado] = useState(false);
  const [ajustes, definirAjustes] = useState(lerAjustes);
  const [ajustando, definirAjustando] = useState(false);
  const [controles, definirControles] = useState(true);
  const [vozes, definirVozes] = useState<SpeechSynthesisVoice[]>([]);
  const [hora, definirHora] = useState(() => new Date());

  const ultima = useRef<number | null>(null);
  const espera = useRef<Array<{ chamada: ChamadaPainel; frase: string }>>([]);
  const anunciando = useRef(false);
  const estado = useRef({ somLigado, ajustes });
  estado.current = { somLigado, ajustes };

  useEffect(() => {
    aplicarVariaveisTemaNoDocumento(TEMA, 'claro');
    document.title = 'Painel de atendimento';
    const id = window.setInterval(() => definirHora(new Date()), 5000);
    return () => window.clearInterval(id);
  }, []);

  const anunciar = useCallback(async () => {
    if (anunciando.current) return;
    anunciando.current = true;
    for (let item = espera.current.shift(); item; item = espera.current.shift()) {
      definirDestaque(item.chamada);
      const { somLigado: comSom, ajustes: a } = estado.current;
      await Promise.all([comSom ? falar(textoFalado(item.chamada, item.frase), a) : undefined, esperar(DESTAQUE_MINIMO_MS)]);
    }
    definirDestaque(null);
    anunciando.current = false;
  }, []);

  const carregar = useCallback(async () => {
    const r = await consultarPainel(token);
    if (r.tipo !== 'sucesso') {
      // sem conexão, fica o que já estava na tela
      definirSituacao(r.tipo === 'invalido' ? 'invalido' : 'semConexao');
      return;
    }
    definirSituacao('pronto');
    definirDados(r.dados);
    const novas = chamadasNovas(r.dados.chamadas, ultima.current);
    ultima.current = Math.max(ultima.current ?? 0, ...r.dados.chamadas.map((c) => c.id));
    if (novas.length) {
      espera.current.push(...novas.map((chamada) => ({ chamada, frase: r.dados.frase })));
      void anunciar();
    }
  }, [token, anunciar]);
  useEffect(() => {
    void carregar();
  }, [carregar]);
  useAoVivo(dados?.aoVivo, () => void carregar(), 20_000);

  // as vozes chegam depois da página
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const ler = () => definirVozes(speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang)));
    ler();
    speechSynthesis.addEventListener('voiceschanged', ler);
    return () => speechSynthesis.removeEventListener('voiceschanged', ler);
  }, []);

  // os botões e o cursor somem com a TV parada
  useEffect(() => {
    let id = 0;
    const mostrar = () => {
      definirControles(true);
      window.clearTimeout(id);
      id = window.setTimeout(() => definirControles(false), 4000);
    };
    mostrar();
    window.addEventListener('pointermove', mostrar);
    window.addEventListener('keydown', mostrar);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('pointermove', mostrar);
      window.removeEventListener('keydown', mostrar);
    };
  }, []);

  // a tela não apaga; ao voltar para a aba, pede de novo
  useEffect(() => {
    const manter = () => {
      if (document.visibilityState === 'visible') void navigator.wakeLock?.request('screen').catch(() => undefined);
    };
    manter();
    document.addEventListener('visibilitychange', manter);
    return () => document.removeEventListener('visibilitychange', manter);
  }, []);

  const mudarAjuste = (k: keyof Ajustes, v: string) => {
    const novos = { ...ajustes, [k]: v };
    definirAjustes(novos);
    try {
      localStorage.setItem(CHAVE_AJUSTES, JSON.stringify(novos));
    } catch {
      // sem armazenamento, vale até fechar
    }
  };

  const videos = useVideosPainel(dados?.videos ?? []);

  if (situacao === 'invalido' || !dados) {
    return (
      <div className="sobre-marca flex min-h-screen flex-col items-center justify-center gap-6 bg-lateral text-2xl font-medium">
        <LogoEscritorio logo={TEMA.logo} className="h-24 w-24" />
        {situacao === 'invalido' ? 'Link inválido' : situacao === 'semConexao' ? 'Sem conexão' : null}
      </div>
    );
  }

  const [atual, ...anteriores] = dados.chamadas;
  const visivel = controles || ajustando;
  return (
    <div className={`sobre-marca flex h-screen flex-col gap-[2vh] overflow-hidden bg-lateral p-[2.2vw] ${visivel ? '' : 'cursor-none'}`}>
      <header className="flex items-center justify-between gap-6">
        <LogoEscritorio logo={TEMA.logo} completo className="h-[8vh] w-[18vh]" />
        <div className="flex items-center gap-4">
          {!somLigado && (
            <Botao
              icone="volume"
              onClick={() => {
                definirSomLigado(true);
                void falar(['Som ligado.'], ajustes);
              }}
            >
              Ligar o som
            </Botao>
          )}
          <div className={`flex gap-2 transition-opacity ${visivel ? '' : 'pointer-events-none opacity-0'}`}>
            <Botao variante="secundaria" icone="sliders" apenasIcone aria-label="Ajustes" title="Ajustes" onClick={() => definirAjustando(true)} />
            <Botao
              variante="secundaria"
              icone="eye"
              onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)}
            >
              Tela cheia
            </Botao>
          </div>
          {situacao === 'semConexao' && <Icone nome="alerta" tamanho={32} className="text-texto-suave" />}
          <time className="font-titulo text-[5vh] font-semibold leading-none tabular-nums">
            {hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </time>
        </div>
      </header>

      <main className={`grid min-h-0 flex-1 gap-[2vw] ${videos.length ? 'grid-cols-[3fr_2fr]' : 'grid-cols-1'}`}>
        {videos.length > 0 && (
          <Videos enderecos={videos} mudo={!somLigado} volume={Number(ajustes.volumeVideo) * (destaque && somLigado ? VIDEO_DURANTE_VOZ : 1)} />
        )}
        <div className="flex min-h-0 flex-col gap-[2vh]">
          <section className="flex flex-1 flex-col items-center justify-center rounded-[2rem] border border-borda-forte bg-superficie p-[2vw] text-center">
            {atual ? <Chamada chamada={atual} grande={!videos.length} /> : <p className="text-[3.5vh] text-texto-suave">Aguarde a chamada</p>}
          </section>
          {anteriores.length > 0 && (
            <ul aria-label="Últimas chamadas" className="grid gap-[1vh]">
              {anteriores.map((c) => (
                <li key={c.id} className="flex items-baseline justify-between gap-4 rounded-2xl bg-superficie px-[1.4vw] py-[1vh] text-[2.8vh]">
                  <span className="truncate font-semibold tabular-nums">{c.rotulo}</span>
                  <span className="shrink-0 text-texto-suave">{c.guiche}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      {dados.guiches.length > 0 && (
        <footer className="flex gap-[1vw] overflow-hidden">
          {dados.guiches.map((g) => (
            <div key={g.id} className="min-w-0 flex-1 rounded-2xl bg-superficie px-[1.2vw] py-[1.2vh]">
              <p className="truncate text-[2vh] text-texto-suave">{g.rotulo}</p>
              <p className="truncate text-[2.8vh] font-semibold tabular-nums">{g.clientes.map((c) => c.rotulo).join(' · ')}</p>
            </div>
          ))}
        </footer>
      )}

      {destaque && (
        <div key={destaque.id} role="alert" className="destaque-marca painel-chamada fixed inset-0 z-40 flex flex-col items-center justify-center p-[4vw] text-center">
          <Chamada chamada={destaque} grande />
        </div>
      )}

      <Modal aberto={ajustando} aoFechar={() => definirAjustando(false)} titulo="Ajustes desta TV" tamanho="sm">
        <div className="space-y-4">
          <Selecao
            rotulo="Voz"
            valor={ajustes.voz}
            aoMudar={(v) => mudarAjuste('voz', v)}
            opcoes={[{ valor: '', rotulo: 'Automática' }, ...vozes.map((v) => ({ valor: v.name, rotulo: v.name }))]}
          />
          <Selecao
            rotulo="Velocidade da voz"
            valor={ajustes.velocidade}
            aoMudar={(v) => mudarAjuste('velocidade', v)}
            opcoes={[
              { valor: '0.75', rotulo: 'Devagar' },
              { valor: '0.9', rotulo: 'Normal' },
              { valor: '1.1', rotulo: 'Rápida' },
            ]}
          />
          <Selecao rotulo="Volume da voz" valor={ajustes.volumeVoz} aoMudar={(v) => mudarAjuste('volumeVoz', v)} opcoes={PERCENTUAIS.slice(1)} />
          <Selecao rotulo="Volume do vídeo" valor={ajustes.volumeVideo} aoMudar={(v) => mudarAjuste('volumeVideo', v)} opcoes={PERCENTUAIS} />
          <Botao variante="secundaria" icone="volume" onClick={() => void falar(textoFalado({ id: 0, rotulo: 'N001', codigo: 'N001', porNome: false, setor: '', guiche: 'Guichê 1', atendente: '' }, dados.frase), ajustes)}>
            Testar a voz
          </Botao>
        </div>
      </Modal>
    </div>
  );
}

function Chamada({ chamada: c, grande }: { chamada: ChamadaPainel; grande: boolean }) {
  // o nome comprido cabe em letra menor que a senha
  const tamanho = c.porNome ? (grande ? 'text-[11vh]' : 'text-[6vh]') : grande ? 'text-[26vh]' : 'text-[15vh]';
  return (
    <>
      <p className={`font-titulo font-bold leading-[1.05] tabular-nums tracking-tight ${tamanho}`}>{c.rotulo}</p>
      <p className={`mt-[2vh] font-titulo font-semibold ${grande ? 'text-[8vh]' : 'text-[5vh]'}`}>{c.guiche}</p>
      <p className={`mt-[1vh] text-texto-suave ${grande ? 'text-[4vh]' : 'text-[2.8vh]'}`}>{[c.setor, c.atendente].filter(Boolean).join(' · ')}</p>
    </>
  );
}

function Videos({ enderecos, mudo, volume }: { enderecos: string[]; mudo: boolean; volume: number }) {
  const [indice, definirIndice] = useState(0);
  const ref = useRef<HTMLVideoElement>(null);
  const atual = enderecos[indice % enderecos.length];

  useEffect(() => {
    if (ref.current) ref.current.volume = Math.min(1, Math.max(0, volume));
  }, [volume, atual]);

  return (
    <video
      ref={ref}
      key={atual}
      src={atual}
      autoPlay
      playsInline
      muted={mudo}
      loop={enderecos.length === 1}
      onEnded={() => definirIndice((i) => (i + 1) % enderecos.length)}
      onError={() => enderecos.length > 1 && window.setTimeout(() => definirIndice((i) => (i + 1) % enderecos.length), 3000)}
      className="h-full min-h-0 w-full rounded-[2rem] bg-superficie object-contain"
    />
  );
}
