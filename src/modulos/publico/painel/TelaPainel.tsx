import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { Botao, BotaoPilula, Icone, LogoEscritorio, Modal, obterTemaPorId, Selecao } from '../../../design-system';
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
    document.title = 'Painel de atendimento';
    const id = window.setInterval(() => definirHora(new Date()), 5000);
    return () => window.clearInterval(id);
  }, []);

  // a logo e as cores são as do escritório do link
  const tema = obterTemaPorId(dados?.escritorio.tema ?? '');
  useEffect(() => {
    aplicarVariaveisTemaNoDocumento(tema, 'claro');
    document.documentElement.setAttribute('data-visual', 'novo');
    return () => document.documentElement.removeAttribute('data-visual');
  }, [tema]);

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
      <div className="sobre-marca nova-tv flex-col items-center justify-center gap-6 text-2xl font-medium">
        <LogoEscritorio logo={tema.logo} className="h-24 w-24" />
        {situacao === 'invalido' ? 'Link inválido' : situacao === 'semConexao' ? 'Sem conexão' : null}
      </div>
    );
  }

  const [atual, ...anteriores] = dados.chamadas;
  const visivel = controles || ajustando;
  return (
    <div className={`sobre-marca nova-tv ${visivel ? '' : 'cursor-none'}`}>
      <header className="flex items-center justify-between gap-6">
        <LogoEscritorio logo={tema.logo} completo className="h-[8vh] w-[18vh]" />
        <div className="flex items-center gap-4">
          {!somLigado && (
            <BotaoPilula
              tom="papel"
              icone="volume"
              onClick={() => {
                definirSomLigado(true);
                void falar(['Som ligado.'], ajustes);
              }}
            >
              Ligar o som
            </BotaoPilula>
          )}
          <div className={`flex gap-2 transition-opacity ${visivel ? '' : 'pointer-events-none opacity-0'}`}>
            <BotaoPilula tom="vidro" icone="sliders" onClick={() => definirAjustando(true)}>
              Ajustes
            </BotaoPilula>
            <BotaoPilula
              tom="vidro"
              icone="eye"
              onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)}
            >
              Tela cheia
            </BotaoPilula>
          </div>
          {situacao === 'semConexao' && <Icone nome="alerta" tamanho={32} className="text-texto-suave" />}
          <time className="font-titulo text-[6vh] font-light leading-none tracking-tighter tabular-nums">
            {hora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </time>
        </div>
      </header>

      <main data-com-video={videos.length > 0 || undefined}>
        {videos.length > 0 && (
          <Videos enderecos={videos} mudo={!somLigado} volume={Number(ajustes.volumeVideo) * (destaque && somLigado ? VIDEO_DURANTE_VOZ : 1)} />
        )}
        <section className="disco" aria-label="Última chamada">
          {atual ? <Chamada chamada={atual} /> : <p className="aguarde">Aguarde a chamada</p>}
        </section>
        {anteriores.length > 0 && (
          <ul aria-label="Últimas chamadas" className="anteriores">
            {anteriores.map((c) => (
              <li key={c.id} data-nome={c.porNome || undefined}>
                <b>{c.rotulo}</b>
                <span>{c.guiche}</span>
              </li>
            ))}
          </ul>
        )}
      </main>

      {dados.guiches.length > 0 && (
        <footer>
          {dados.guiches.map((g) => (
            <div key={g.id}>
              <span>{g.rotulo}</span>
              <b>{g.clientes.map((c) => c.rotulo).join(' · ')}</b>
            </div>
          ))}
        </footer>
      )}

      {destaque && (
        <div key={destaque.id} role="alert" className="painel-chamada chamada-cheia">
          <section className="disco">
            <Chamada chamada={destaque} />
          </section>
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

function Chamada({ chamada: c }: { chamada: ChamadaPainel }) {
  return (
    <>
      {/* o nome comprido cabe em letra menor que a senha */}
      <strong data-nome={c.porNome || undefined}>{c.rotulo}</strong>
      <p>{c.guiche}</p>
      <small>{[c.setor, c.atendente].filter(Boolean).join(' · ')}</small>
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
      className="video"
    />
  );
}
