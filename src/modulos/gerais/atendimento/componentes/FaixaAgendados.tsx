import { useEffect, useRef } from 'react';
import type { Agendamento } from '../tipos';

/** quem ainda vai chegar hoje, na linha do tempo; a hora de agora separa os atrasados */
export function FaixaAgendados({ itens, hora, aoAbrir }: { itens: Agendamento[]; hora: string; aoAbrir: (a: Agendamento) => void }) {
  const agora = useRef<HTMLLIElement>(null);
  const passados = itens.filter((a) => a.hora < hora);
  const proximos = itens.filter((a) => a.hora >= hora);
  useEffect(() => {
    const li = agora.current;
    if (li?.parentElement) li.parentElement.scrollLeft = li.offsetLeft - li.parentElement.offsetLeft - 220;
  }, [passados.length]);
  if (!itens.length) return null;
  const item = (a: Agendamento, atrasado: boolean) => (
    <li key={a.id}>
      <button type="button" data-atrasado={atrasado || undefined} title={a.nome} onClick={() => aoAbrir(a)}>
        <b>{a.hora}</b>
        <span>{a.nome.split(' ').slice(0, 2).join(' ')}</span>
      </button>
    </li>
  );
  return (
    <section className="nova-faixa-dia" aria-label="Agendados de hoje">
      <h2>Agendados</h2>
      <ol>
        {passados.map((a) => item(a, true))}
        <li ref={agora} className="agora">
          <time>{hora}</time>
        </li>
        {proximos.map((a) => item(a, false))}
      </ol>
    </section>
  );
}
