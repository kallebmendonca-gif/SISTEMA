import { useCallback, useEffect, useState } from 'react';
import { BotaoPilula, Campo, EstadoCarregando, EstadoErro, Icone, useAviso } from '../../../../design-system';
import { useAoVivo } from '../../../../nucleo/servicos/aoVivo';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { ModalAgendado, situacaoAgendado } from '../componentes/ModalAgendado';
import { ModalAgendamento } from '../componentes/ModalAgendamento';
import { SeletorBase, useBaseEscolhida } from '../componentes/SeletorBase';
import { DIAS_SEMANA, hojeIso, somarDiasIso } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { Agendamento, AgendaPeriodo } from '../tipos';

type Edicao = { agendamento?: Agendamento; hora?: string };
type Horario = { hora: string; itens: Agendamento[]; livres: number };

const semanaDe = (dia: string) => {
  const segunda = somarDiasIso(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => somarDiasIso(segunda, i));
};

export default function TelaAgenda() {
  const { notificar } = useAviso();
  const [base, definirBase] = useBaseEscolhida();
  const [dia, definirDia] = useState(hojeIso);
  const [agenda, definirAgenda] = useState<AgendaPeriodo | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [ocupado, definirOcupado] = useState(false);
  const [aberto, definirAberto] = useState<Agendamento | null>(null);
  const [edicao, definirEdicao] = useState<Edicao | null>(null);

  const carregar = useCallback(async () => {
    try {
      const a = await servicoAtendimentoApi.obterAgenda(dia, base);
      definirAgenda(a);
      definirErro(null);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [dia, base]);
  useEffect(() => {
    definirAgenda(null);
    void carregar();
  }, [carregar]);
  useAoVivo(agenda?.aoVivo, () => void carregar());

  async function agir<T>(acao: () => Promise<T>, sucesso: (r: T) => string) {
    definirOcupado(true);
    try {
      notificar({ tom: 'sucesso', titulo: sucesso(await acao()) });
      definirAberto(null);
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível concluir' });
    }
    await carregar();
    definirOcupado(false);
  }

  const mudarDia = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && definirDia(v);

  const horarios: Horario[] = agenda
    ? [...new Set([...agenda.itens.map((a) => a.hora), ...agenda.horarios.filter((h) => h.livres > 0).map((h) => h.hora)])].sort().map((hora) => ({
        hora,
        itens: agenda.itens.filter((a) => a.hora === hora),
        livres: agenda.horarios.find((h) => h.hora === hora)?.livres ?? 0,
      }))
    : [];
  const turnos = [
    { rotulo: 'Manhã', horarios: horarios.filter((h) => h.hora < '12:00') },
    { rotulo: 'Tarde', horarios: horarios.filter((h) => h.hora >= '12:00') },
  ].filter((t) => t.horarios.length);
  const data = new Date(`${dia}T12:00:00Z`);

  return (
    <>
      <CabecalhoAtendimento titulo="Agenda" seletores={agenda && <SeletorBase bases={agenda.bases} valor={agenda.base} aoMudar={definirBase} />} />
      <div className="nova-agenda">
        <aside className="nova-painel heroi dia" aria-label="Dia">
          <p className="mes">{data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
          <strong>{data.getUTCDate()}</strong>
          <p>{DIAS_SEMANA[data.getUTCDay()]}</p>
          <div className="semana">
            <button type="button" aria-label="Semana anterior" onClick={() => definirDia(somarDiasIso(dia, -7))}>
              <Icone nome="chevron-left" tamanho={16} />
            </button>
            <ol>
              {semanaDe(dia).map((d) => (
                <li key={d}>
                  <button type="button" aria-pressed={d === dia} aria-current={d === hojeIso() ? 'date' : undefined} onClick={() => definirDia(d)}>
                    <small>{DIAS_SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()].slice(0, 3)}</small>
                    {Number(d.slice(8))}
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" aria-label="Próxima semana" onClick={() => definirDia(somarDiasIso(dia, 7))}>
              <Icone nome="chevron-right" tamanho={16} />
            </button>
          </div>
          <div className="ir">
            <Campo aria-label="Data" tipo="data" valor={dia} aoMudar={mudarDia} />
            {dia !== hojeIso() && (
              <BotaoPilula tom="vidro" onClick={() => definirDia(hojeIso())}>
                Hoje
              </BotaoPilula>
            )}
          </div>
          <BotaoPilula tom="papel" icone="plus" className="novo" disabled={!agenda} onClick={() => definirEdicao({})}>
            Novo agendamento
          </BotaoPilula>
        </aside>

        {erro && !agenda ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={() => (base ? definirBase('') : void carregar())} />
        ) : !agenda ? (
          <EstadoCarregando />
        ) : (
          <div className="turnos">
            {!turnos.length && <p className="nova-vazio">Sem horários neste dia</p>}
            {turnos.map((t) => (
              <section key={t.rotulo} className="nova-painel" aria-label={t.rotulo}>
                <header>
                  <h2>{t.rotulo}</h2>
                </header>
                <ol className="horarios">
                  {t.horarios.map((h) => (
                    <li key={h.hora} data-livre={!h.itens.length || undefined}>
                      <b>{h.hora}</b>
                      {h.itens.map((a) => {
                        const s = situacaoAgendado(a, agenda.hoje, agenda.hora);
                        return (
                          <button key={a.id} type="button" className="marcado" data-tom={s.tom} title={a.nome} onClick={() => definirAberto(a)}>
                            <strong>{a.nome}</strong>
                            <small>{s.rotulo}</small>
                          </button>
                        );
                      })}
                      {h.livres > 0 && (
                        <button type="button" className="livre" aria-label={`Agendar às ${h.hora}`} onClick={() => definirEdicao({ hora: h.hora })}>
                          <Icone nome="plus" tamanho={15} />
                          {h.livres > 1 ? `${h.livres} livres` : 'Livre'}
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </div>

      {aberto && agenda && (
        <ModalAgendado
          agendamento={aberto}
          setores={agenda.setores}
          hoje={agenda.hoje}
          hora={agenda.hora}
          ocupado={ocupado}
          aoFechar={() => definirAberto(null)}
          aoEditar={() => {
            definirAberto(null);
            definirEdicao({ agendamento: aberto });
          }}
          aoChegar={() => void agir(() => servicoAtendimentoApi.confirmarChegada(aberto.id), (s) => `Senha ${s.codigo}`)}
          aoAgir={(acao, texto) => void agir(() => servicoAtendimentoApi.agirNoAgendamento(aberto.id, acao), () => texto)}
        />
      )}
      {edicao && agenda && (
        <ModalAgendamento
          agendamento={edicao.agendamento}
          base={agenda.base}
          dia={edicao.agendamento?.dia ?? (dia < agenda.hoje ? agenda.hoje : dia)}
          hora={edicao.hora}
          setores={agenda.setores}
          aoFechar={() => definirEdicao(null)}
          aoSalvar={(novoDia) => {
            definirEdicao(null);
            if (novoDia === dia) void carregar();
            else definirDia(novoDia);
          }}
        />
      )}
    </>
  );
}
