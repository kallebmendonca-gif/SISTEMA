import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BotaoPilula, DiaMarcado, Icone, Numero, Ondas, juntarClasses, useAviso } from '../../../../design-system';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import { hojeIsoLocal, previaNotificacao, TIPOS_NOTIFICACAO } from '../servicos/codigosJudicial';
import { agruparMudancas, mesesDasMudancas, noMes, tituloSemTipo } from '../servicos/mudancasJudicial';
import type { MudancaProcesso } from '../servicos/mudancasJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { NotificacaoJudicial, NotificacaoUrgente } from '../tipos';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (mes: string) => `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;
const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

export interface PropriedadesMudancasJudicial {
  /** as não lidas dos processos que passaram pelos filtros */
  novas: NotificacaoUrgente[];
  filtros: ReactNode;
  podeMarcar: boolean;
  aoLer: (ids: string[]) => void;
  aoAbrir: (processoId: string) => void;
}

/** o que mudou nos processos: quando, em quais e o quê */
export function MudancasJudicial({ novas, filtros, podeMarcar, aoLer, aoAbrir }: PropriedadesMudancasJudicial) {
  const [mes, definirMes] = useEstadoGuardado('judicial.mes', '');
  const [soIntimacao, definirSoIntimacao] = useEstadoGuardado('judicial.intimacao', false);
  const [aberto, definirAberto] = useEstadoGuardado('judicial.aberto', '');

  const meses = useMemo(() => mesesDasMudancas(novas, hojeIsoLocal()), [novas]);
  const intimacoes = novas.filter((n) => n.tipo === 'intimacao').length;
  // o recorte que deixou de existir (tudo lido naquele mês) não esvazia a lista
  const escolhido = meses.find((m) => m.mes === mes && m.total > 0);
  const comIntimacao = soIntimacao && intimacoes > 0;
  const visiveis = agruparMudancas(novas.filter((n) => (!escolhido || noMes(n.data, escolhido)) && (!comIntimacao || n.tipo === 'intimacao')));
  const atual = visiveis.find((p) => p.processoId === aberto) ?? visiveis[0];

  return (
    <>
      {novas.length > 0 && (
        <section className="nova-painel nova-noite" aria-label="Movimentações não lidas por mês">
          <div className="resumo">
            <Numero valor={novas.length} tamanho="xl" />
            <p>{novas.length === 1 ? 'movimentação' : 'movimentações'}</p>
            {intimacoes > 0 && (
              <button type="button" aria-pressed={comIntimacao} onClick={() => {
                  definirSoIntimacao(!comIntimacao);
                  definirMes('');
                }}>
                <Icone nome="bell" tamanho={15} />
                {plural(intimacoes, 'intimação', 'intimações')}
              </button>
            )}
          </div>
          <Ondas
            rotulo="Movimentações não lidas por mês"
            ativo={escolhido?.mes ?? ''}
            aoEscolher={(id) => {
              definirMes(id);
              definirSoIntimacao(false);
            }}
            pontos={meses.map((m, i) => ({
              id: m.mes,
              rotulo: `${m.eAntes ? 'até ' : ''}${MESES[Number(m.mes.slice(5)) - 1].slice(0, 3)}${m.mes.endsWith('-01') || (i === 0 && !meses.some((x) => x.mes.endsWith('-01'))) ? ` ${m.mes.slice(2, 4)}` : ''}`,
              nome: `${m.eAntes ? 'Até ' : ''}${nomeMes(m.mes)}`,
              valor: m.total,
            }))}
          />
        </section>
      )}
      {filtros}
      {atual ? (
        <div className="nova-painel nova-mudou">
          <ul aria-label="Processos com movimentação não lida">
            {visiveis.map((p) => (
              <li key={p.processoId}>
                <button
                  type="button"
                  aria-current={p === atual || undefined}
                  onClick={() => (window.matchMedia('(max-width: 64rem)').matches ? aoAbrir(p.processoId) : definirAberto(p.processoId))}
                >
                  <DiaMarcado data={p.novas[0].data} alerta={p.intimacoes > 0} />
                  <span>
                    <strong>{p.clienteNome}</strong>
                    <small>{p.intimacoes > 0 ? plural(p.intimacoes, 'intimação', 'intimações') : tituloSemTipo(p.novas[0])}</small>
                  </span>
                  <em aria-label={`${p.novas.length} não lidas`}>{p.novas.length}</em>
                </button>
              </li>
            ))}
          </ul>
          <ProcessoAberto key={atual.processoId} processo={atual} podeMarcar={podeMarcar} aoLer={aoLer} aoAbrir={() => aoAbrir(atual.processoId)} />
        </div>
      ) : (
        <div className="nova-painel">
          <p className="nova-vazio">Nenhuma movimentação não lida</p>
        </div>
      )}
    </>
  );
}

function ProcessoAberto({ processo: p, podeMarcar, aoLer, aoAbrir }: { processo: MudancaProcesso; podeMarcar: boolean; aoLer: (ids: string[]) => void; aoAbrir: () => void }) {
  const { notificar } = useAviso();
  const [textos, definirTextos] = useState<Map<string, NotificacaoJudicial>>(new Map());
  const [vara, definirVara] = useState<string | null>(null);
  const [marcando, definirMarcando] = useState<string[]>([]);
  const vivo = useRef(true);

  // os títulos já vieram com a lista; o texto e a vara chegam depois
  useEffect(() => {
    vivo.current = true;
    servicoJudicialApi
      .obterProcesso(p.processoId)
      .then((d) => {
        if (!vivo.current) return;
        definirTextos(new Map(d.notificacoes.map((n) => [n.id, n])));
        definirVara(d.vara || null);
      })
      .catch(() => undefined);
    return () => {
      vivo.current = false;
    };
  }, [p.processoId]);

  // da intimação corre prazo: ela só sai uma a uma
  const emLote = p.novas.filter((n) => n.tipo !== 'intimacao').map((n) => n.id);

  async function marcar(ids: string[]) {
    definirMarcando(ids);
    const lidas: string[] = [];
    let falha: unknown = null;
    const fila = [...ids];
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let id = fila.shift(); id && !falha; id = fila.shift()) {
          try {
            await servicoJudicialApi.marcarNotificacaoLida(p.processoId, id);
            lidas.push(id);
          } catch (e) {
            falha = e;
          }
        }
      }),
    );
    if (vivo.current) definirMarcando([]);
    aoLer(lidas);
    if (falha) notificar({ tom: 'perigo', titulo: falha instanceof Error ? falha.message : 'Não foi possível marcar como lida' });
    else if (ids.length > 1) notificar({ tom: 'sucesso', titulo: `${ids.length} movimentações lidas` });
  }

  return (
    <article className="aberto">
      <header>
        <h2>{p.clienteNome}</h2>
        <p className="tabular-nums">{p.numero ?? 'A ajuizar'}</p>
        <p>{[p.tipoAcaoRotulo, p.faseRotulo, vara, p.advogadoNome].filter(Boolean).join(' · ')}</p>
      </header>
      <ol>
        {p.novas.map((n, i) => {
          const completo = textos.get(n.id);
          const texto = completo?.texto ? previaNotificacao(completo) : '';
          return (
            <li key={n.id} className={juntarClasses(n.tipo === 'intimacao' && 'intimacao')}>
              <time dateTime={n.data}>{n.data !== p.novas[i - 1]?.data && formatarDataIsoBr(n.data)}</time>
              <div>
                <strong>{n.tipo === 'movimentacao' ? tituloSemTipo(n) : `${TIPOS_NOTIFICACAO[n.tipo]} · ${tituloSemTipo(n)}`}</strong>
                {texto && <p>{texto}</p>}
                {completo?.link && (
                  <a href={completo.link} target="_blank" rel="noopener noreferrer">
                    Ver no tribunal
                    <Icone nome="arrow-up-right" tamanho={13} />
                  </a>
                )}
              </div>
              {podeMarcar && (
                <button type="button" title="Marcar como lida" aria-label="Marcar como lida" disabled={marcando.length > 0} onClick={() => void marcar([n.id])}>
                  <Icone nome="check" tamanho={15} />
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <footer>
        {podeMarcar && emLote.length > 1 && (
          <BotaoPilula tom="vidro" disabled={marcando.length > 0} onClick={() => void marcar(emLote)}>
            {marcando.length > 1 ? 'Marcando…' : `Marcar ${emLote.length} como lidas`}
          </BotaoPilula>
        )}
        <BotaoPilula tom="papel" onClick={aoAbrir}>
          Abrir processo
        </BotaoPilula>
      </footer>
    </article>
  );
}
