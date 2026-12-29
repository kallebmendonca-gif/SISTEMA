import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CabecalhoPagina, EstadoErro, Filtros, Icone, diaLocal, formatarDataBr, juntarClasses, ordenarFila, textoDias } from '../../../../design-system';
import { diasAtePrazo } from '../../../../design-system/utilitarios/prazos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import type { SetorProduto } from '../../../../nucleo/tipos';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { prazoPosVenda, proximoPosVenda } from '../servicos/codigosCloser';
import { ICONE_SETOR_PRODUTO, ROTULO_SETOR_PRODUTO, rotuloOrigemRetorno } from '../servicos/servicoProdutosApi';
import { filtrarVendas, servicoVendasApi, type EtapaVenda, type PastaVenda, type ProdutoVenda, type QuadroPosVenda, type Venda } from '../servicos/servicoVendasApi';

/** os produtos de uma venda que estão na mesma etapa */
interface Parada {
  venda: Venda;
  produtos: ProdutoVenda[];
}
const naEtapa = (vendas: Venda[], etapa: EtapaVenda): Parada[] =>
  vendas.map((venda) => ({ venda, produtos: venda.produtos.filter((p) => p.etapa === etapa) })).filter((x) => x.produtos.length > 0);

/** o que falta: o que alguém escreveu ou, sem isso, os documentos que os produtos pedem */
function oQueFalta({ venda, produtos }: Parada, pasta?: PastaVenda): string {
  const voltou = produtos.find((p) => p.retorno)?.retorno;
  if (voltou) return `${rotuloOrigemRetorno(voltou.de)}: ${voltou.motivo}`;
  if (venda.pendencia) return venda.pendencia;
  if (!pasta) return '';
  const faltam = [...new Set(produtos.flatMap((p) => (pasta.itens[p.id]?.exige ?? []).filter((e) => e.situacao !== 'ok').map((e) => e.nome)))];
  if (!faltam.length && !pasta.documentos) faltam.push('Documentos');
  if (!pasta.senhaVale) faltam.push('Senha Gov');
  return faltam.join(' · ');
}

/** O pós-venda: da pasta à Controladoria e aos setores, com a linha de para onde cada venda vai. */
export default function TelaPosVendaCloser() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const [quadro, definirQuadro] = useState<QuadroPosVenda | null>(null);
  const [pastas, definirPastas] = useState<Record<string, PastaVenda>>({});
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useEstadoGuardado('closer.posVenda.busca', '');
  const [closerId, definirCloserId] = useEstadoGuardado('closer.posVenda.closer', '');
  const [setor, definirSetor] = useEstadoGuardado('closer.posVenda.setor', '');
  const [apontada, definirApontada] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirQuadro(await servicoVendasApi.quadro());
      servicoVendasApi.pastas().then(definirPastas, () => undefined);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const prazoDias = quadro?.prazoDias ?? 30;
  const closers = useMemo(() => {
    const nomes = new Map((quadro?.vendas ?? []).filter((v) => v.closerId).map((v) => [v.closerId!, v.closerNome ?? '—']));
    return [...nomes].map(([valor, rotulo]) => ({ valor, rotulo })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  }, [quadro]);
  const vendas = useMemo(() => filtrarVendas(quadro?.vendas ?? [], busca).filter((v) => !closerId || v.closerId === closerId), [quadro, busca, closerId]);

  const naPasta = useMemo(() => ordenarFila(naEtapa(vendas, 'pasta'), (x) => ({ nome: x.venda.clienteNome, prazo: x.venda.assinadoEm })), [vendas]);
  const conferindo = useMemo(
    () => ordenarFila(naEtapa(vendas, 'controladoria'), (x) => ({ nome: x.venda.clienteNome, prazo: x.produtos.some((p) => p.retorno) ? '0' : x.produtos[0].etapaEm })),
    [vendas],
  );
  // no setor, só o que chegou neste mês
  const noSetor = useMemo(() => {
    const mes = diaLocal(new Date().toISOString()).slice(0, 7);
    return naEtapa(vendas, 'setor').flatMap((x) => x.produtos.filter((p) => diaLocal(p.etapaEm).slice(0, 7) === mes).map((p) => ({ venda: x.venda, p })));
  }, [vendas]);
  const setores = (Object.keys(ROTULO_SETOR_PRODUTO) as SetorProduto[]).filter(
    (s) => config.closer.produtos.some((p) => p.ativo && p.setor === s) || vendas.some((v) => v.produtos.some((p) => p.setor === s)),
  );
  const doSetor = noSetor.filter((x) => !setor || x.p.setor === setor).sort((a, b) => b.p.etapaEm.localeCompare(a.p.etapaEm));

  // ---- a linha: da venda apontada (ou da primeira) até o próximo passo dela
  const mapa = useRef<HTMLDivElement>(null);
  const [linhas, definirLinhas] = useState<string[]>([]);
  const ativa = [...naPasta.map((x) => ({ ...x, chave: `pasta-${x.venda.id}` })), ...conferindo.map((x) => ({ ...x, chave: `controladoria-${x.venda.id}` }))];
  const atual = ativa.find((x) => x.chave === apontada) ?? ativa[0];
  const paraControladoria = Boolean(atual?.chave.startsWith('pasta-')) && quadro?.caminho.pasta_completa === 'controladoria';
  const destinos = atual ? (paraControladoria ? ['controladoria'] : [...new Set(atual.produtos.map((p) => `setor-${p.setor}`))]) : [];
  const chaveDestinos = destinos.join('|');
  const chaveAtual = atual?.chave;

  const tracar = useCallback(() => {
    const raiz = mapa.current;
    if (!raiz || !chaveAtual || window.matchMedia('(max-width: 63.99rem)').matches) {
      definirLinhas([]);
      return;
    }
    const base = raiz.getBoundingClientRect();
    const item = raiz.querySelector(`[data-no="${chaveAtual}"]`);
    const lista = item?.closest('.lista')?.getBoundingClientRect();
    const de = item?.getBoundingClientRect();
    // rolada para fora da lista, a venda não puxa linha
    if (!de || !lista || de.bottom < lista.top + 8 || de.top > lista.bottom - 8) {
      definirLinhas([]);
      return;
    }
    const y = Math.min(Math.max(de.top + de.height / 2, lista.top + 12), lista.bottom - 12) - base.top;
    const x = de.right - base.left;
    definirLinhas(
      chaveDestinos.split('|').flatMap((d) => {
        const ate = raiz.querySelector(`[data-no="${d}"]`)?.getBoundingClientRect();
        if (!ate) return [];
        const [x2, y2] = [ate.left - base.left, ate.top - base.top + ate.height / 2];
        const meio = Math.max(18, (x2 - x) / 2);
        return [`M${x} ${y} C${x + meio} ${y} ${x2 - meio} ${y2} ${x2} ${y2}`];
      }),
    );
  }, [chaveAtual, chaveDestinos]);
  useLayoutEffect(() => {
    tracar();
    const raiz = mapa.current;
    if (!raiz) return;
    const olho = new ResizeObserver(tracar);
    olho.observe(raiz);
    raiz.addEventListener('scroll', tracar, true);
    return () => {
      olho.disconnect();
      raiz.removeEventListener('scroll', tracar, true);
    };
  }, [tracar, quadro, pastas, vendas]);

  const abrir = (v: Venda) => irPara(`/closer/vendas/${v.id}`);
  const coluna = (etapa: 'pasta' | 'controladoria', titulo: string, itens: Parada[], vazio: string) => (
    <section aria-label={titulo}>
      <header data-no={etapa} data-destino={destinos.includes(etapa) || undefined}>
        <h2>{titulo}</h2>
        <b>{quadro ? itens.length : '—'}</b>
      </header>
      <ul className="lista" aria-busy={!quadro || undefined}>
        {itens.map((x) => {
          const chave = `${etapa}-${x.venda.id}`;
          const falta = oQueFalta(x, etapa === 'pasta' || x.produtos.some((p) => p.retorno) ? pastas[x.venda.id] : undefined);
          const prazo = prazoPosVenda(x.venda.assinadoEm, prazoDias);
          const dias = prazo ? diasAtePrazo(prazo) : null;
          return (
            <li key={chave}>
              <button
                type="button"
                data-no={chave}
                data-atual={chave === chaveAtual || undefined}
                onMouseEnter={() => definirApontada(chave)}
                onFocus={() => definirApontada(chave)}
                onClick={() => abrir(x.venda)}
              >
                <span className="quem">
                  <strong>{x.venda.clienteNome}</strong>
                  <small>{x.produtos.map((p) => p.nome).join(' · ')}</small>
                </span>
                {dias !== null && prazo && (
                  <span className="dias" data-alerta={dias <= proximoPosVenda(prazoDias) || undefined} title={`Prazo: ${formatarDataBr(prazo)}`}>
                    {dias < 0 ? `Vencido há ${textoDias(-dias)}` : dias === 0 ? 'Vence hoje' : textoDias(dias)}
                  </span>
                )}
                {falta && (
                  <span className={juntarClasses('falta', 'line-clamp-2')} data-voltou={x.produtos.some((p) => p.retorno) || undefined}>
                    {falta}
                  </span>
                )}
              </button>
            </li>
          );
        })}
        {quadro && itens.length === 0 && <li className="vazio">{vazio}</li>}
      </ul>
    </section>
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Pós-venda" trilha={['Início', 'Canal Closer', 'Pós-venda']} />
      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={Boolean(busca || closerId)}
        aoLimpar={() => {
          definirBusca('');
          definirCloserId('');
        }}
        selecoes={closers.length > 1 ? [{ id: 'closer', rotulo: 'Todos os closers', valor: closerId, aoMudar: definirCloserId, opcoes: closers }] : []}
      />
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : (
        <div className="closer-mapa" ref={mapa}>
          {coluna('pasta', 'Pasta a completar', naPasta, 'Nenhuma pasta a completar')}
          {coluna('controladoria', 'Controladoria', conferindo, 'Nenhuma pasta a conferir')}
          <section aria-label="Setores">
            <div className="setores" role="group" aria-label="Chegaram neste mês, por setor">
              {setores.map((s) => (
                <button key={s} type="button" data-no={`setor-${s}`} data-destino={destinos.includes(`setor-${s}`) || undefined} aria-pressed={s === setor} onClick={() => definirSetor(s === setor ? '' : s)}>
                  <Icone nome={ICONE_SETOR_PRODUTO[s]} tamanho={18} />
                  <b>{quadro ? noSetor.filter((x) => x.p.setor === s).length : '—'}</b>
                  {ROTULO_SETOR_PRODUTO[s]}
                </button>
              ))}
            </div>
            <h2 className="titulo">Chegaram neste mês</h2>
            <ul className="lista">
              {doSetor.map(({ venda, p }) => (
                <li key={p.id}>
                  <button type="button" onClick={() => abrir(venda)}>
                    <span className="quem">
                      <strong>{venda.clienteNome}</strong>
                      <small>{p.nome}</small>
                    </span>
                    <span className="dias">
                      {formatarDataBr(diaLocal(p.etapaEm)).slice(0, 5)}
                      {p.valor !== null && <small>{formatarMoedaSimples(p.valor)}</small>}
                    </span>
                  </button>
                </li>
              ))}
              {quadro && doSetor.length === 0 && <li className="vazio">Nenhuma venda no mês</li>}
            </ul>
          </section>
          <svg className="linhas" aria-hidden="true">
            {linhas.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
