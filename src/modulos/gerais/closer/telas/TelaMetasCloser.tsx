import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Selecao,
  useAviso,
  useModoEdicao,
  TabelaLivre,
  Bloco,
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
      />

      {edicao.editando ? (
        <GradeMetas painel={painel} grade={edicao.rascunho} erros={edicao.erros} salvando={edicao.salvando}
          mudou={edicao.mudou} erroGeral={edicao.erroGeral} aoCancelar={edicao.cancelar} aoSalvar={salvar}
          aoMudar={(k, v) => {
            edicao.atualizar((atual) => ({ ...atual, [k]: v }));
            edicao.limparErro(k);
          }}
        />
      ) : (
        <Ranking
          painel={painel}
          acoes={
            painel.podeEditar && (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="edit"
                disabled={edicao.outroEmEdicao}
                onClick={() => {
                  // a meta é do mês: a edição sempre mostra o mês inteiro
                  definirSemana('');
                  edicao.editar();
                }}
              >
                Editar
              </Botao>
            )
          }
        />
      )}
    </div>
  );
}

function Ranking({ painel, acoes }: { painel: PainelMetas; acoes: ReactNode }) {
  const [aberto, definirAberto] = useState<string | null>(null);
  const nomeProduto = (id: string) => painel.produtos.find((p) => p.id === id)?.nome ?? id;

  if (painel.closers.length === 0) {
    return <EstadoVazio icone="target" titulo="Nenhum closer no período" />;
  }

  return (
    <Cartao>
      <CabecalhoCartao titulo="Ranking" acoes={acoes} />
      <CorpoCartao className="space-y-2">
        {painel.closers.map((c, i) => (
          <Bloco key={c.id} disposicao="livre">
            <button
              type="button"
              aria-expanded={aberto === c.id}
              onClick={() => definirAberto(aberto === c.id ? null : c.id)}
              className="grid w-full grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-2.5 text-left hover:bg-superficie-elevada sm:grid-cols-[1.5rem_minmax(0,2fr)_minmax(0,3fr)_9rem]"
            >
              <span className="text-xs tabular-nums text-texto-suave">{i + 1}</span>
              <span className="text-sm font-medium text-texto">{c.nome}</span>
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
          </Bloco>
        ))}
      </CorpoCartao>
    </Cartao>
  );
}

function DetalheCloser({ closer, nomeProduto }: { closer: CloserMeta; nomeProduto: (id: string) => string }) {
  return (
    <div className="border-t border-borda">
      <TabelaLivre moldura={false}>
        <thead>
          <tr>
            <th>Produto</th>
            <th className="text-right">Realizado</th>
            <th className="text-right">Meta</th>
            <th className="hidden text-right sm:table-cell">Valor realizado</th>
            <th className="hidden text-right sm:table-cell">Valor da meta</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {closer.produtos.map((p) => (
            <tr key={p.produto}>
              <td className="text-texto">{nomeProduto(p.produto)}</td>
              <td className="text-right">{quantidade(p.realizado)}</td>
              <td className="text-right">{p.meta ? quantidade(p.meta) : '—'}</td>
              <td className="hidden text-right sm:table-cell">{formatarMoedaSimples(p.valorRealizado)}</td>
              <td className="hidden text-right sm:table-cell">{p.meta ? formatarMoedaSimples(p.valorMeta) : '—'}</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td>Total</td>
            <td className="text-right">{quantidade(closer.realizado)}</td>
            <td className="text-right">{closer.meta ? quantidade(closer.meta) : '—'}</td>
            <td className="hidden text-right sm:table-cell">{formatarMoedaSimples(closer.valorRealizado)}</td>
            <td className="hidden text-right sm:table-cell">{closer.meta ? formatarMoedaSimples(closer.valorMeta) : '—'}</td>
          </tr>
        </tbody>
      </TabelaLivre>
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
  mudou,
  erroGeral,
  aoCancelar,
  aoSalvar,
  aoMudar,
}: {
  painel: PainelMetas;
  grade: Grade;
  erros: Record<string, string>;
  salvando: boolean;
  mudou: boolean;
  erroGeral: string | null;
  aoCancelar: () => void;
  aoSalvar: () => Promise<void>;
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
    <CartaoEditavel
      titulo="Metas do mês"
      podeEditar
      editando
      mudou={mudou}
      salvando={salvando}
      erroGeral={erroGeral}
      aoEditar={() => undefined}
      aoCancelar={aoCancelar}
      aoSalvar={aoSalvar}
    >
        <TabelaLivre moldura={false} className="min-w-max">
          <thead>
            <tr>
              <th>Produto</th>
              {painel.closers.map((c) => (
                <th key={c.id} className="w-28">
                  {c.nome}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {produtos.map((p) => (
              <tr key={p.id}>
                <td>
                  <p className="text-texto">{p.nome}</p>
                  <p className="text-xs tabular-nums text-texto-suave">{formatarMoedaSimples(p.valor)}</p>
                </td>
                {painel.closers.map((c) => {
                  const k = chave(c.id, p.id);
                  return (
                    <td key={c.id} className="align-top">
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
            <tr className="font-semibold">
              <td>Total</td>
              {painel.closers.map((c) => {
                const t = total(c.id);
                return (
                  <td key={c.id} className="tabular-nums">
                    <p>{t.quantidade}</p>
                    <p className="text-xs font-normal text-texto-suave">{formatarMoedaSimples(t.valor)}</p>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </TabelaLivre>
    </CartaoEditavel>
  );
}
