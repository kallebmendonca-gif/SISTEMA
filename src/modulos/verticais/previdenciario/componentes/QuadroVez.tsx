import { useEffect, useRef, useState } from 'react';
import { BotaoPilula, EstadoErro, Icone, formatarDataBr, textoDias } from '../../../../design-system';
import { diaLocal, diasAtePrazo, textoPrazo } from '../../../../design-system/utilitarios/prazos';
import { useEscopoPermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { tempoPrazo, type BeneficioPrev, type SituacaoPrev } from '../servicos/servicoPrevidenciarioApi';
import { ACAO_PREV, VEZES, desdeQuando, parteDoPrazo, prazoDoBeneficio, prazoVencido, type VezPrev } from '../servicos/vezPrevidenciario';
import { BotaoJudicial } from './BotaoJudicial';

const ICONE: Record<SituacaoPrev, string> = {
  em_preparacao: 'file-plus',
  exigencia: 'alert',
  pendente_cliente: 'user',
  em_analise: 'landmark',
  em_recurso: 'scale',
  concedido: 'check',
  indeferido: 'x',
};

const POR_VEZ = 50;
const soDia = (v: string) => (v.length > 16 ? diaLocal(v) : v.slice(0, 10));
const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

/** o tempo que importa em cada situação */
function tempo(b: BeneficioPrev): string {
  if (b.situacao === 'em_preparacao') return tempoPrazo(b.prazoRequerimento);
  const prazo = prazoDoBeneficio(b);
  if (prazo) return textoPrazo(diasAtePrazo(prazo));
  const desde = desdeQuando(b);
  if (!desde) return '';
  if (b.situacao === 'concedido' || b.situacao === 'indeferido') return formatarDataBr(soDia(desde));
  const dias = -diasAtePrazo(soDia(desde));
  return dias <= 0 ? 'Desde hoje' : `Há ${textoDias(dias)}`;
}

export interface FiltroVez {
  id: string;
  rotulo: string;
  total: number;
}

export interface PropriedadesQuadroVez {
  vez: VezPrev;
  /** nulo enquanto não se sabe */
  totais: Record<VezPrev, number | null>;
  alertas: Partial<Record<VezPrev, boolean>>;
  aoMudarVez: (vez: VezPrev) => void;
  filtros: FiltroVez[];
  filtro: string;
  aoFiltrar: (id: string) => void;
  itens: BeneficioPrev[];
  carregando: boolean;
  erro: string | null;
  aoTentarNovamente: () => void;
  aberto: string;
  aoAbrir: (id: string) => void;
  aoIrParaFicha: (b: BeneficioPrev) => void;
  vazio: string;
}

/** De quem é a vez: as abas recortadas no alto, a fila à esquerda e o benefício escolhido à direita. */
export function QuadroVez(p: PropriedadesQuadroVez) {
  const { config } = useConfiguracao();
  const [quantos, definirQuantos] = useState(POR_VEZ);
  const lista = useRef<HTMLUListElement>(null);
  const escolhido = p.itens.find((b) => b.id === p.aberto) ?? p.itens[0];
  const beneficioDe = (b: BeneficioPrev) => config.previdenciario.beneficios.find((x) => x.id === b.beneficio)?.rotulo ?? b.titulo;

  useEffect(() => {
    definirQuantos(POR_VEZ);
    lista.current?.scrollTo({ top: 0 });
  }, [p.vez, p.filtro]);

  const esperando = p.carregando && p.itens.length === 0;
  return (
    <section className="prev-quadro">
      <div className="prev-abas">
        <div role="group" aria-label="De quem é a vez">
          {VEZES.map((v) => (
            <button key={v.id} type="button" aria-pressed={v.id === p.vez} onClick={() => p.aoMudarVez(v.id)}>
              <span>{v.rotulo}</span>
              <b data-alerta={p.alertas[v.id] || undefined} title={p.alertas[v.id] ? 'Há prazo vencido' : undefined}>
                {p.totais[v.id]?.toLocaleString('pt-BR') ?? '—'}
              </b>
            </button>
          ))}
        </div>
      </div>

      <div className="prev-corpo" data-sem-item={!escolhido || undefined}>
        <div className="fila">
          {p.filtros.length > 1 && (
            <div className="filtros" role="group" aria-label="Situação">
              {p.filtros.map((f) => (
                <button key={f.id} type="button" aria-pressed={f.id === p.filtro} onClick={() => p.aoFiltrar(f.id)}>
                  {f.rotulo}
                  {f.id && <small>{f.total.toLocaleString('pt-BR')}</small>}
                </button>
              ))}
            </div>
          )}
          {p.erro ? (
            <div className="recado">
              <EstadoErro mensagem={p.erro} aoTentarNovamente={p.aoTentarNovamente} />
            </div>
          ) : esperando ? (
            <ul aria-busy="true" aria-label="Carregando">
              {[0, 1, 2, 3, 4].map((i) => (
                <li key={i} className="espera" />
              ))}
            </ul>
          ) : p.itens.length === 0 ? (
            <div className="recado">
              <Icone nome="inbox" tamanho={28} />
              <p>{p.vazio}</p>
            </div>
          ) : (
            <ul ref={lista}>
              {p.itens.slice(0, quantos).map((b) => {
                const parte = parteDoPrazo(b);
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      aria-pressed={b.id === escolhido?.id}
                      data-vencido={prazoVencido(b) || undefined}
                      onClick={() => {
                        // sem lugar para o painel ao lado, a linha já abre a ficha
                        if (window.matchMedia('(min-width: 64rem)').matches) p.aoAbrir(b.id);
                        else p.aoIrParaFicha(b);
                      }}
                    >
                      <i title={ACAO_PREV[b.situacao]}>
                        <Icone nome={ICONE[b.situacao]} tamanho={17} />
                      </i>
                      <span className="quem">
                        <strong>{b.nome}</strong>
                        <small>{beneficioDe(b)}</small>
                      </span>
                      <span className="tempo">
                        <em>{tempo(b)}</em>
                        {parte !== null && (
                          <span className="regua" aria-hidden="true">
                            <span style={{ width: `${Math.max(4, Math.round(parte * 100))}%` }} />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
              {p.itens.length > quantos && (
                <li className="mais">
                  <button type="button" onClick={() => definirQuantos((n) => n + POR_VEZ)}>
                    Mostrar mais
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
        {!p.erro && escolhido && <BeneficioAberto key={escolhido.id} b={escolhido} aoIrParaFicha={() => p.aoIrParaFicha(escolhido)} />}
      </div>
    </section>
  );
}

function BeneficioAberto({ b, aoIrParaFicha }: { b: BeneficioPrev; aoIrParaFicha: () => void }) {
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('previdenciario:beneficio:editar');
  const podeEditar = escopo === 'todas' || (escopo !== null && Boolean(usuario?.unidades.includes(b.regiaoId)));

  const texto = ['exigencia', 'pendente_cliente'].includes(b.situacao) ? b.exigencia : b.situacao === 'indeferido' ? b.motivo : null;
  const dia = (v: string | null) => (v ? formatarDataBr(soDia(v)) : '—');
  const comHora = (v: string | null) => {
    if (!v) return undefined;
    // o requerimento já vem no horário de Brasília; o prazo vem como instante
    const hora = v.length > 16 ? new Date(v).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : v.slice(11, 16);
    return hora || undefined;
  };
  const datas: Array<{ rotulo: string; valor: string; apoio?: string; alerta?: boolean }> = [
    { rotulo: 'Aprovado em', valor: dia(b.abertoEm), apoio: comHora(b.abertoEm) },
    ...(b.situacao === 'em_preparacao'
      ? [{ rotulo: 'Requerer até', valor: dia(b.prazoRequerimento), apoio: comHora(b.prazoRequerimento), alerta: prazoVencido(b) }]
      : [{ rotulo: 'Requerido em', valor: dia(b.requerimentoEm), apoio: comHora(b.requerimentoEm) }]),
    ...(b.situacao === 'exigencia' ? [{ rotulo: 'Exigência de', valor: dia(b.exigenciaEm) }] : []),
    ...(b.situacao === 'pendente_cliente' ? [{ rotulo: 'Pendente desde', valor: dia(b.exigenciaEm) }] : []),
    ...(b.exigenciaPrazo && ['exigencia', 'pendente_cliente'].includes(b.situacao)
      ? [{ rotulo: 'Cumprir até', valor: dia(b.exigenciaPrazo), alerta: prazoVencido(b) }]
      : []),
    ...(b.situacao === 'concedido' ? [{ rotulo: 'Concedido em', valor: dia(b.concedidoEm) }] : []),
    ...(b.situacao === 'indeferido' ? [{ rotulo: 'Indeferido em', valor: dia(b.encerradoEm) }] : []),
    ...(b.judicial?.enviadoEm
      ? [{ rotulo: b.judicial.recebidoEm ? 'Recebido no Judicial em' : 'Enviado ao Judicial em', valor: dia(b.judicial.recebidoEm ?? b.judicial.enviadoEm) }]
      : []),
  ];
  const categoria = config.previdenciario.categorias.find((c) => c.id === b.categoria)?.rotulo ?? b.categoria;

  return (
    <article className="aberto">
      <div className="miolo">
      <header>
        <h2>{ACAO_PREV[b.situacao]}</h2>
        {texto && <p>{texto}</p>}
      </header>
      <ul className="datas">
        {datas.map((d) => (
          <li key={d.rotulo} data-alerta={d.alerta || undefined}>
            <strong>{d.valor}</strong>
            <span>
              {d.rotulo}
              {d.apoio && <small>{d.apoio}</small>}
            </span>
          </li>
        ))}
      </ul>
      <dl>
        {b.protocolo && (
          <div>
            <dt>Protocolo</dt>
            <dd>{b.protocolo}</dd>
          </div>
        )}
        <div>
          <dt>CPF</dt>
          <dd>{formatarCpf(b.cpf)}</dd>
        </div>
        <div>
          <dt>Localidade</dt>
          <dd>{[b.localidadeNome, b.regiaoNome].filter(Boolean).join(' · ') || '—'}</dd>
        </div>
        <div>
          <dt>Categoria</dt>
          <dd>{categoria}</dd>
        </div>
      </dl>
      </div>
      <footer>
        <dl className="provas">
          <dt>Provas</dt>
          <dd>{b.provas.join(' · ') || '—'}</dd>
        </dl>
        <BotaoJudicial beneficio={b} podeEditar={podeEditar} vidro />
        <BotaoPilula tom="papel" icone="user" onClick={aoIrParaFicha}>
          Ficha
        </BotaoPilula>
      </footer>
    </article>
  );
}
