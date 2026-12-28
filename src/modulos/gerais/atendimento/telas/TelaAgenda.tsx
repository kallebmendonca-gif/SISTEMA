import { useCallback, useEffect, useState } from 'react';
import {
  Botao,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  Campo,
  ClienteFila,
  EstadoCarregando,
  EstadoErro,
  mascararCpf,
  mascararTelefone,
  MenuAcoes,
  Selo,
  Tabela,
  useAviso,
  type ItemMenuAcoes,
  type TomSemantico,
} from '../../../../design-system';
import { useAoVivo } from '../../../../nucleo/servicos/aoVivo';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { ModalAgendamento } from '../componentes/ModalAgendamento';
import { atrasado, DIAS_SEMANA, hojeIso, rotuloDe, somarDiasIso } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { Agendamento, AgendaPeriodo } from '../tipos';

type Linha = { chave: string; hora: string; item?: Agendamento };
type Edicao = { agendamento?: Agendamento; hora?: string };

function situacaoDe(a: Agendamento, agenda: AgendaPeriodo): { tom: TomSemantico; rotulo: string } {
  if (a.situacao === 'chegou') return { tom: 'sucesso', rotulo: a.codigo ? `Chegou · ${a.codigo}` : 'Chegou' };
  if (a.situacao === 'faltou') return { tom: 'perigo', rotulo: 'Faltou' };
  if (a.situacao === 'cancelado') return { tom: 'neutro', rotulo: 'Cancelado' };
  return atrasado(a, agenda.hoje, agenda.hora) ? { tom: 'alerta', rotulo: 'Atrasado' } : { tom: 'info', rotulo: 'Marcado' };
}

export default function TelaAgenda() {
  const { notificar } = useAviso();
  const [dia, definirDia] = useState(hojeIso);
  const [agenda, definirAgenda] = useState<AgendaPeriodo | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [ocupado, definirOcupado] = useState(false);
  const [edicao, definirEdicao] = useState<Edicao | null>(null);

  const carregar = useCallback(async () => {
    try {
      const a = await servicoAtendimentoApi.obterAgenda(dia);
      definirAgenda(a);
      definirErro(null);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [dia]);
  useEffect(() => {
    definirAgenda(null);
    void carregar();
  }, [carregar]);
  useAoVivo(agenda?.aoVivo, () => void carregar());

  async function agir<T>(acao: () => Promise<T>, sucesso: (r: T) => string) {
    definirOcupado(true);
    try {
      notificar({ tom: 'sucesso', titulo: sucesso(await acao()) });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível concluir' });
    }
    await carregar();
    definirOcupado(false);
  }

  const mudarDia = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && definirDia(v);

  const variosSetores = (agenda?.setores.filter((s) => s.ativo).length ?? 0) > 1;

  // os marcados e os horários livres do dia, na mesma lista
  const linhas: Linha[] = agenda
    ? [
        ...agenda.itens.map((a) => ({ chave: a.id, hora: a.hora, item: a })),
        ...agenda.horarios.filter((h) => h.livres > 0).map((h) => ({ chave: `livre-${h.hora}`, hora: h.hora })),
      ].sort((a, b) => a.hora.localeCompare(b.hora))
    : [];

  const acoes = (a: Agendamento): ItemMenuAcoes[] => {
    const fazer = (acao: 'faltou' | 'cancelar' | 'reabrir', texto: string) => () =>
      void agir(() => servicoAtendimentoApi.agirNoAgendamento(a.id, acao), () => texto);
    if (a.situacao === 'marcado')
      return [
        { rotulo: 'Editar', icone: 'edit', aoClicar: () => definirEdicao({ agendamento: a }) },
        ...(a.dia <= agenda!.hoje ? [{ rotulo: 'Faltou', icone: 'user', aoClicar: fazer('faltou', 'Falta registrada') }] : []),
        { rotulo: 'Cancelar agendamento', icone: 'x-circle', tom: 'perigo', aoClicar: fazer('cancelar', 'Agendamento cancelado') },
      ];
    if (a.situacao !== 'chegou' && a.dia >= agenda!.hoje) return [{ rotulo: 'Remarcar no mesmo horário', icone: 'undo-2', aoClicar: fazer('reabrir', 'Agendamento reaberto') }];
    return [];
  };

  return (
    <div className="space-y-5">
      <CabecalhoAtendimento titulo="Agenda" />
      <div className="flex flex-wrap items-center gap-2">
        <Botao variante="secundaria" icone="chevron-left" apenasIcone aria-label="Dia anterior" onClick={() => definirDia(somarDiasIso(dia, -1))} />
        <Campo aria-label="Data" tipo="data" className="w-44" valor={dia} aoMudar={mudarDia} />
        <Botao variante="secundaria" icone="chevron-right" apenasIcone aria-label="Próximo dia" onClick={() => definirDia(somarDiasIso(dia, 1))} />
        {dia !== hojeIso() && (
          <Botao variante="fantasma" onClick={() => definirDia(hojeIso())}>
            Hoje
          </Botao>
        )}
        <span className="ml-1 text-sm text-texto-suave">{DIAS_SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()]}</span>
        <Botao icone="plus" className="max-sm:w-full sm:ml-auto" disabled={!agenda} onClick={() => definirEdicao({})}>
          Novo agendamento
        </Botao>
      </div>

      {erro && !agenda ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !agenda ? (
        <EstadoCarregando />
      ) : (
        <Tabela
          dados={linhas}
          obterChave={(l) => l.chave}
          itensPorPagina={60}
          contagem={false}
          vazioTitulo="Sem horários neste dia"
          colunas={[
            { id: 'hora', cabecalho: 'Horário', renderizar: (l) => <span className="font-semibold tabular-nums">{l.hora}</span> },
            {
              id: 'nome',
              cabecalho: 'Cliente',
              classeCelula: COLUNA_CLIENTE_FILA,
              renderizar: ({ item: a }) =>
                a ? (
                  <ClienteFila
                    nome={a.nome}
                    apoio={[a.cpf && mascararCpf(a.cpf), a.telefone && mascararTelefone(a.telefone)].filter(Boolean).join(' · ')}
                    noCelular={
                      <>
                        <Selo tom={situacaoDe(a, agenda).tom}>{situacaoDe(a, agenda).rotulo}</Selo>
                        {variosSetores && rotuloDe(agenda.setores, a.setor)}
                      </>
                    }
                  />
                ) : (
                  <span className="text-texto-suave">Livre</span>
                ),
            },
            ...(variosSetores
              ? [
                  {
                    id: 'setor',
                    cabecalho: 'Setor',
                    classeCabecalho: COLUNA_FILA,
                    classeCelula: COLUNA_FILA,
                    renderizar: ({ item: a }: Linha) => (a ? rotuloDe(agenda.setores, a.setor) : ''),
                  },
                ]
              : []),
            {
              id: 'situacao',
              cabecalho: 'Situação',
              classeCabecalho: COLUNA_FILA,
              classeCelula: COLUNA_FILA,
              renderizar: ({ item: a }) => {
                if (!a) return null;
                const s = situacaoDe(a, agenda);
                return (
                  <Selo tom={s.tom}>
                    {s.rotulo}
                  </Selo>
                );
              },
            },
          ]}
          acoesLinha={({ item: a, hora }) => {
            if (!a)
              return (
                <Botao variante="fantasma" tamanho="sm" icone="plus" onClick={() => definirEdicao({ hora })}>
                  Agendar
                </Botao>
              );
            const itens = acoes(a);
            return (
              <div className="flex items-center justify-end gap-1.5">
                {a.situacao === 'marcado' && a.dia === agenda.hoje && (
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="user-check"
                    disabled={ocupado}
                    onClick={() => void agir(() => servicoAtendimentoApi.confirmarChegada(a.id), (s) => `Senha ${s.codigo}`)}
                  >
                    Confirmar chegada
                  </Botao>
                )}
                {itens.length > 0 && <MenuAcoes itens={itens} desabilitado={ocupado} rotuloBotao={`Ações de ${a.nome}`} />}
              </div>
            );
          }}
        />
      )}

      {edicao && agenda && (
        <ModalAgendamento
          agendamento={edicao.agendamento}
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
    </div>
  );
}
