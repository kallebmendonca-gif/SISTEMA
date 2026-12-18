import { useEffect, useMemo, useState } from 'react';
import {
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  RodapeEdicaoPagina,
  Selecao,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { ultimosMeses } from '../servicos/codigosCloser';
import {
  servicoMetasApi,
  type CloserMeta,
  type MetaSalva,
  type PainelMetas,
} from '../servicos/servicoMetasApi';

const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const quantidade = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }));
/** a meta em edição: closer × produto → quantidade digitada */
type Grade = Record<string, string>;
const chave = (closerId: string, produto: string) => `${closerId}:${produto}`;

function gradeDe(metas: MetaSalva[]): Grade {
  return Object.fromEntries(metas.map((m) => [chave(m.closerId, m.produto), String(m.quantidade)]));
}

/** Metas do Canal Closer: ranking do mês ou da semana, com os marcos; o gestor define a meta por closer e produto. */
export default function TelaMetasCloser() {
  const { notificar } = useAviso();
  const meses = ultimosMeses();
  const [mes, definirMes] = useState(meses[0].valor);
  const [semana, definirSemana] = useState('');
  const [painel, definirPainel] = useState<PainelMetas | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);

  useEffect(() => {
    let cancelado = false;
    definirErro(null);
    servicoMetasApi
      .obter(mes, semana ? Number(semana) : null)
      .then((r) => !cancelado && definirPainel(r))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'));
    return () => {
      cancelado = true;
    };
  }, [mes, semana, recarga]);

  const salvas = useMemo(() => gradeDe(painel?.metas ?? []), [painel?.metas]);
  const edicao = useModoEdicao(salvas);

  const opcoesSemana = [
    { valor: '', rotulo: 'Mês inteiro' },
    ...(painel?.semanas ?? []).map((s) => ({
      valor: String(s.numero),
      rotulo: `Semana ${s.numero} · ${diaMes(s.inicio)} a ${diaMes(s.fim)}`,
    })),
  ];

  async function salvar() {
    const erros: Record<string, string> = {};
    const metas: MetaSalva[] = [];
    for (const [k, v] of Object.entries(edicao.rascunho)) {
      const texto = v.trim();
      if (!texto) continue;
      const n = Number(texto);
      if (!Number.isInteger(n) || n < 0 || n > 10000) {
        erros[k] = 'De 0 a 10.000.';
        continue;
      }
      const [closerId, produto] = k.split(':');
      if (n > 0) metas.push({ closerId, produto, quantidade: n });
    }
    if (Object.keys(erros).length) {
      edicao.definirErros(erros);
      return;
    }
    await edicao.executarSalvamento(async (r) => {
      await servicoMetasApi.salvar(mes, metas);
      notificar({ tom: 'sucesso', titulo: 'Metas salvas' });
      definirRecarga((n) => n + 1);
      return r;
    });
  }

  if (erro && !painel) {
    return <EstadoErro mensagem={erro} aoTentarNovamente={() => definirRecarga((n) => n + 1)} />;
  }
  if (!painel) return <EstadoCarregando />;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Metas"
        trilha={['Início', 'Canal Closer', 'Metas']}
        seletores={
          <div className="flex flex-wrap items-center gap-2">
            <Selecao
              aria-label="Mês"
              opcoes={meses}
              valor={mes}
              disabled={edicao.editando}
              aoMudar={(v) => {
                definirMes(v);
                definirSemana('');
              }}
            />
            {!edicao.editando && (
              <Selecao aria-label="Período" opcoes={opcoesSemana} valor={semana} aoMudar={definirSemana} />
            )}
          </div>
        }
        acoes={
          <BotaoEditarPagina
            podeEditar={painel.podeEditar}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            aoEditar={() => {
              // a meta é do mês: a edição sempre mostra o mês inteiro
              definirSemana('');
              edicao.editar();
            }}
          />
        }
      />

      {edicao.editando ? (
        <GradeMetas painel={painel} grade={edicao.rascunho} erros={edicao.erros} salvando={edicao.salvando}
          aoMudar={(k, v) => {
            edicao.atualizar((atual) => ({ ...atual, [k]: v }));
            edicao.limparErro(k);
          }}
        />
      ) : (
        <Ranking painel={painel} />
      )}

      <RodapeEdicaoPagina
        editando={edicao.editando}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
      />
    </div>
  );
}

function Ranking({ painel }: { painel: PainelMetas }) {
  const [aberto, definirAberto] = useState<string | null>(null);
  const nomeProduto = (id: string) => painel.produtos.find((p) => p.id === id)?.nome ?? id;

  if (painel.closers.length === 0) {
    return <EstadoVazio icone="target" titulo="Nenhum closer no período" />;
  }

  return (
    <Cartao>
      <CabecalhoCartao titulo="Ranking" />
      <CorpoCartao className="space-y-2">
        {painel.closers.map((c, i) => (
          <div key={c.id} className="rounded-lg border border-borda">
            <button
              type="button"
              aria-expanded={aberto === c.id}
              onClick={() => definirAberto(aberto === c.id ? null : c.id)}
              className="grid w-full grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-2.5 text-left hover:bg-superficie-elevada sm:grid-cols-[1.5rem_10rem_minmax(0,1fr)_auto]"
            >
              <span className="text-xs tabular-nums text-texto-suave">{i + 1}</span>
              <span className="truncate text-sm font-medium text-texto">{c.nome}</span>
              <div className="col-span-2 sm:col-span-1">
                <BarraMeta percentual={c.percentual} marcos={painel.marcos} />
              </div>
              <span className="col-span-2 text-right text-sm tabular-nums text-texto sm:col-span-1">
                {c.percentual === null ? (
                  <>
                    {quantidade(c.realizado)} <span className="text-texto-suave">· Sem meta</span>
                  </>
                ) : (
                  <>
                    {quantidade(c.realizado)}/{quantidade(c.meta)} · <b>{c.percentual}%</b>
                  </>
                )}
              </span>
            </button>
            {aberto === c.id && <DetalheCloser closer={c} nomeProduto={nomeProduto} />}
          </div>
        ))}
      </CorpoCartao>
    </Cartao>
  );
}

function DetalheCloser({ closer, nomeProduto }: { closer: CloserMeta; nomeProduto: (id: string) => string }) {
  return (
    <div className="border-t border-borda px-3 py-2.5">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-texto-suave">
            <th className="py-1 text-left font-medium">Produto</th>
            <th className="py-1 text-right font-medium">Realizado</th>
            <th className="py-1 text-right font-medium">Meta</th>
            <th className="hidden py-1 text-right font-medium sm:table-cell">Valor realizado</th>
            <th className="hidden py-1 text-right font-medium sm:table-cell">Valor da meta</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {closer.produtos.map((p) => (
            <tr key={p.produto} className="border-t border-borda/60">
              <td className="py-1.5 text-texto">{nomeProduto(p.produto)}</td>
              <td className="py-1.5 text-right">{quantidade(p.realizado)}</td>
              <td className="py-1.5 text-right">{p.meta ? quantidade(p.meta) : '—'}</td>
              <td className="hidden py-1.5 text-right sm:table-cell">{formatarMoedaSimples(p.valorRealizado)}</td>
              <td className="hidden py-1.5 text-right sm:table-cell">{p.meta ? formatarMoedaSimples(p.valorMeta) : '—'}</td>
            </tr>
          ))}
          <tr className="border-t border-borda font-semibold">
            <td className="py-1.5">Total</td>
            <td className="py-1.5 text-right">{quantidade(closer.realizado)}</td>
            <td className="py-1.5 text-right">{closer.meta ? quantidade(closer.meta) : '—'}</td>
            <td className="hidden py-1.5 text-right sm:table-cell">{formatarMoedaSimples(closer.valorRealizado)}</td>
            <td className="hidden py-1.5 text-right sm:table-cell">{closer.meta ? formatarMoedaSimples(closer.valorMeta) : '—'}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** a barra vai até o último marco; a cor diz o marco alcançado */
function BarraMeta({ percentual, marcos }: { percentual: number | null; marcos: number[] }) {
  const teto = Math.max(100, ...marcos);
  const p = percentual ?? 0;
  const ultimo = marcos[marcos.length - 1] ?? 100;
  const cor = percentual === null ? 'bg-borda' : p >= ultimo ? 'bg-sucesso' : p >= (marcos[0] ?? 0) ? 'bg-alerta' : 'bg-perigo';
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={teto}
      aria-valuenow={p}
      className="relative h-2.5 w-full overflow-hidden rounded-full bg-superficie-elevada"
    >
      <span className={`absolute inset-y-0 left-0 rounded-full ${cor}`} style={{ width: `${Math.min(p, teto) / teto * 100}%` }} />
      {marcos
        .filter((m) => m < teto)
        .map((m) => (
          <span key={m} className="absolute inset-y-0 w-px bg-texto-suave/50" style={{ left: `${(m / teto) * 100}%` }} />
        ))}
    </div>
  );
}

function GradeMetas({
  painel,
  grade,
  erros,
  salvando,
  aoMudar,
}: {
  painel: PainelMetas;
  grade: Grade;
  erros: Record<string, string>;
  salvando: boolean;
  aoMudar: (chave: string, valor: string) => void;
}) {
  // produtos ativos e os que já têm meta no mês
  const produtos = painel.produtos.filter(
    (p) => p.ativo || painel.metas.some((m) => m.produto === p.id),
  );
  const total = (closerId: string) =>
    produtos.reduce(
      (a, p) => {
        const n = Number(grade[chave(closerId, p.id)] ?? '') || 0;
        return { quantidade: a.quantidade + n, valor: a.valor + n * p.valor };
      },
      { quantidade: 0, valor: 0 },
    );

  if (painel.closers.length === 0) {
    return <EstadoVazio icone="target" titulo="Nenhum closer" />;
  }

  return (
    <Cartao className="border-primaria ring-1 ring-primaria/20">
      <CabecalhoCartao titulo="Metas do mês" />
      <CorpoCartao className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="text-xs text-texto-suave">
              <th className="py-1.5 pr-3 text-left font-medium">Produto</th>
              {painel.closers.map((c) => (
                <th key={c.id} className="w-28 px-1.5 py-1.5 text-left font-medium">
                  {c.nome}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {produtos.map((p) => (
              <tr key={p.id} className="border-t border-borda/60">
                <td className="py-1.5 pr-3">
                  <p className="text-texto">{p.nome}</p>
                  <p className="text-xs tabular-nums text-texto-suave">{formatarMoedaSimples(p.valor)}</p>
                </td>
                {painel.closers.map((c) => {
                  const k = chave(c.id, p.id);
                  return (
                    <td key={c.id} className="px-1.5 py-1.5 align-top">
                      <Campo
                        aria-label={`${c.nome} · ${p.nome}`}
                        tipo="numero"
                        placeholder="0"
                        disabled={salvando}
                        valor={grade[k] ?? ''}
                        aoMudar={(v) => aoMudar(k, v)}
                        erro={erros[k]}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="border-t border-borda font-semibold">
              <td className="py-2 pr-3">Total</td>
              {painel.closers.map((c) => {
                const t = total(c.id);
                return (
                  <td key={c.id} className="px-1.5 py-2 tabular-nums">
                    <p>{t.quantidade}</p>
                    <p className="text-xs font-normal text-texto-suave">{formatarMoedaSimples(t.valor)}</p>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </CorpoCartao>
    </Cartao>
  );
}
