import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icone, juntarClasses, Modal } from '../../../../design-system';
import { formatarMinutos, minutosDesde, rotuloDe } from '../servicos/codigosAtendimento';
import { gomoArco, montarSala } from '../servicos/salaEspera';
import { useRelogio } from '../servicos/useFila';
import type { FilaDoDia, SenhaAtendimento } from '../tipos';

export interface GomoSala {
  id: string;
  rotulo: string;
  apoio?: string;
  icone?: string;
  aceso?: boolean;
  dica?: string;
  desabilitado?: boolean;
  aoClicar?: () => void;
}

const primeiroNome = (nome: string) => nome.split(' ')[0];

/** quem espera em volta do disco, na ordem da chamada: a bolha cresce com a espera */
export function SalaEspera({
  dados,
  fila,
  ausentes,
  gomos,
  rotuloGomos,
  volta,
  apagado,
  children,
  aoAbrir,
}: {
  dados: FilaDoDia;
  fila: SenhaAtendimento[];
  ausentes: SenhaAtendimento[];
  gomos: GomoSala[];
  rotuloGomos: string;
  /** de 0 a 1: quanto da volta de pontos está acesa */
  volta?: number;
  /** o disco claro, quando não há o que fazer nele */
  apagado?: boolean;
  /** o que fica dentro do disco */
  children: ReactNode;
  aoAbrir: (senha: SenhaAtendimento, lista: 'fila' | 'ausentes') => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tamanho, definirTamanho] = useState({ l: 0, a: 0 });
  const [vendoResto, definirVendoResto] = useState(false);
  const agora = useRelogio(dados.agora);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => definirTamanho({ l: el.clientWidth, a: el.clientHeight });
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const estreita = tamanho.l > 0 && tamanho.l < 640;
  const esperas = fila.map((s) => minutosDesde(s.chegouEm, agora));
  const chave = esperas.map((m) => Math.min(1, m / dados.alertaMin).toFixed(2)).join();
  const sala = useMemo(() => {
    const pesos = chave ? chave.split(',').map(Number) : [];
    return montarSala(tamanho.l || 1000, tamanho.a || 560, pesos, gomos.length > 0);
  }, [chave, tamanho, gomos.length]);

  const cabem = estreita || sala.lugares.length === fila.length ? fila.length : Math.max(0, sala.lugares.length - 1);
  const resto = fila.slice(cabem);
  const { disco, arco } = sala;
  const posto = (x: number, y: number, r: number) => (estreita ? undefined : { width: r * 2, height: r * 2, transform: `translate(${x - r}px, ${y - r}px)` });

  const bolha = (s: SenhaAtendimento, i: number) => {
    const p = sala.lugares[i];
    const passou = esperas[i] >= dados.alertaMin;
    return (
      <li key={s.id} style={p && posto(p.x, p.y, p.r)}>
        <button
          type="button"
          className={juntarClasses('bolha', i === 0 && 'proxima', passou && 'passou')}
          aria-label={`${i + 1}º: ${s.codigo}, ${s.nome}, ${rotuloDe(dados.prioridades, s.prioridade)}, espera ${formatarMinutos(esperas[i])}`}
          title={s.nome}
          onClick={() => aoAbrir(s, 'fila')}
        >
          <b>{s.codigo}</b>
          <span>{primeiroNome(s.nome)}</span>
          <em>{formatarMinutos(esperas[i])}</em>
        </button>
      </li>
    );
  };

  return (
    <section className="nova-sala" aria-label="Sala de espera" data-estreita={estreita || undefined}>
      <div className="chao" ref={ref}>
        <div className={juntarClasses('disco', apagado && 'apagado')} style={posto(disco.x, disco.y, disco.r)}>
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            {Array.from({ length: 60 }, (_, i) => (
              <circle key={i} r="0.95" cy="-91" transform={`rotate(${i * 6})`} data-aceso={(volta !== undefined && i < volta * 60) || undefined} />
            ))}
          </svg>
          {children}
        </div>
        {gomos.length > 0 && (
          <div className="arco" role="group" aria-label={rotuloGomos} style={estreita ? undefined : { transform: `translate(${disco.x}px, ${disco.y}px)` }}>
            {gomos.map((g, i) => {
              const { caminho, meio } = gomoArco(i, gomos.length, arco.dentro, arco.fora);
              return (
                <button key={g.id} type="button" data-aceso={g.aceso || undefined} title={g.dica} disabled={g.desabilitado || !g.aoClicar} data-parado={!g.aoClicar || undefined} onClick={g.aoClicar}>
                  {!estreita && (
                    <svg aria-hidden="true">
                      <path d={caminho} />
                    </svg>
                  )}
                  <span style={estreita ? undefined : { transform: `translate(${meio.x}px, ${meio.y}px) translate(-50%, -50%)`, maxWidth: arco.fora - arco.dentro - 10 }}>
                    {g.icone && <Icone nome={g.icone} tamanho={18} />}
                    <b>{g.rotulo}</b>
                    {g.apoio && <small>{g.apoio}</small>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <ol className="fila" aria-label="Fila">
          {fila.slice(0, cabem).map(bolha)}
          {resto.length > 0 && (
            <li style={sala.lugares[cabem] && posto(sala.lugares[cabem].x, sala.lugares[cabem].y, sala.lugares[cabem].r)}>
              <button type="button" className="bolha" aria-label={`Mais ${resto.length} na fila`} onClick={() => definirVendoResto(true)}>
                <b>+{resto.length}</b>
              </button>
            </li>
          )}
        </ol>
      </div>
      {ausentes.length > 0 && (
        <div className="ausentes">
          <h2>Ausentes</h2>
          <ul>
            {ausentes.map((s) => (
              <li key={s.id}>
                <button type="button" title={s.nome} onClick={() => aoAbrir(s, 'ausentes')}>
                  <b>{s.codigo}</b> {primeiroNome(s.nome)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Modal aberto={vendoResto} aoFechar={() => definirVendoResto(false)} titulo="Restante da fila" tamanho="sm">
        <ol className="space-y-1">
          {resto.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className="nova-linha"
                onClick={() => {
                  definirVendoResto(false);
                  aoAbrir(s, 'fila');
                }}
              >
                <span className="nova-bola">{cabem + i + 1}º</span>
                <span className="meio">
                  <strong>{s.nome}</strong>
                  <small>{s.codigo}</small>
                </span>
                <span className="fim">
                  <strong>{formatarMinutos(esperas[cabem + i])}</strong>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </Modal>
    </section>
  );
}
