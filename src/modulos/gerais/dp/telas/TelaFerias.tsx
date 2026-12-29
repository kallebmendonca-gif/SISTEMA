import { useCallback, useEffect, useMemo, useState } from 'react';
import { CabecalhoPagina, Campo, EstadoCarregando, EstadoErro, formatarDataBr, Icone, juntarClasses, NumerosRecorte } from '../../../../design-system';
import { iniciais } from '../../../../design-system/utilitarios/iniciais';
import { usePermissao } from '../../../../nucleo/acessos';
import { hojeIso } from '../../financeiro/servicos/codigosFinanceiro';
import { ModalPessoaDp } from '../componentes/ModalPessoaDp';
import { montarMes, noRecorte, ordenarPorUrgencia, somarMeses, type DiaCalendario, type RecorteFerias } from '../servicos/calendarioFerias';
import { SITUACAO_FERIAS, TIPO_OCORRENCIA } from '../servicos/codigosDp';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { ConfiguracaoDp, PessoaDp } from '../tipos';

const RECORTES: Array<{ id: RecorteFerias; rotulo: string }> = [
  { id: 'todas', rotulo: 'Pessoas' },
  { id: 'fora', rotulo: 'Fora hoje' },
  { id: 'vencida', rotulo: 'Férias vencidas' },
  { id: 'a_gozar', rotulo: 'A gozar' },
  { id: 'em_aquisicao', rotulo: 'Em aquisição' },
  { id: 'gozada', rotulo: 'Gozadas' },
  { id: 'desligadas', rotulo: 'Desligadas' },
];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mesPorExtenso = (mes: string) => new Date(`${mes}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });

/** férias e afastamentos no calendário, com as pessoas ao lado, da mais urgente para a menos */
export default function TelaFerias() {
  const podeEditar = usePermissao('dp:folha:editar');
  const hoje = hojeIso();
  const [pessoas, definirPessoas] = useState<PessoaDp[] | null>(null);
  const [cfg, definirCfg] = useState<ConfiguracaoDp | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [mes, definirMes] = useState(hoje.slice(0, 7));
  const [dia, definirDia] = useState('');
  const [recorte, definirRecorte] = useState<RecorteFerias>('todas');
  const [busca, definirBusca] = useState('');
  const [aberta, definirAberta] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const [p, c] = await Promise.all([servicoDpApi.listarPessoas(), servicoDpApi.obterConfiguracao()]);
      definirPessoas(p.itens);
      definirCfg(c);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const ordenadas = useMemo(() => ordenarPorUrgencia(pessoas ?? []), [pessoas]);
  const dias = useMemo(() => montarMes(mes, pessoas ?? []), [mes, pessoas]);

  const cabecalho = <CabecalhoPagina titulo="Férias e afastamentos" trilha={['Início', 'Administrativo', 'Férias e afastamentos']} />;
  if (erro) return <>{cabecalho}<EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} /></>;
  if (!pessoas || !cfg) return <>{cabecalho}<EstadoCarregando /></>;

  const escolhido = dia ? dias.find((d) => d.data === dia) : undefined;
  const doDia = escolhido && new Set([...escolhido.fora.map((f) => f.pessoa.id), ...escolhido.limites.map((p) => p.id)]);
  const termo = normalizar(busca.trim());
  const lista = ordenadas.filter((p) => (termo ? normalizar(p.nome).includes(termo) : doDia ? doDia.has(p.id) : noRecorte(p, recorte)));
  const irParaMes = (m: string) => {
    definirMes(m);
    definirDia('');
  };

  return (
    <>
      {cabecalho}
      <div className="nova-ao-lado">
        <NumerosRecorte
          rotulo="Situação das férias"
          ativo={termo || doDia ? '' : recorte}
          aoEscolher={(id) => {
            definirBusca('');
            definirDia('');
            definirRecorte(id as RecorteFerias);
          }}
          itens={RECORTES.map((r) => ({ ...r, valor: pessoas.filter((p) => noRecorte(p, r.id)).length })).filter((r) => r.valor > 0 || r.id === 'fora')}
        />
      </div>
      <div className="nova-ferias">
        <section className="nova-painel nova-calendario" aria-label="Calendário de férias e afastamentos">
          <header>
            <h2>
              {mesPorExtenso(mes)} <small>{mes.slice(0, 4)}</small>
            </h2>
            <div>
              {mes !== hoje.slice(0, 7) && (
                <button type="button" className="hoje" onClick={() => irParaMes(hoje.slice(0, 7))}>
                  Hoje
                </button>
              )}
              <button type="button" aria-label="Mês anterior" onClick={() => irParaMes(somarMeses(mes, -1))}>
                <Icone nome="chevron-left" tamanho={17} />
              </button>
              <button type="button" aria-label="Próximo mês" onClick={() => irParaMes(somarMeses(mes, 1))}>
                <Icone nome="chevron-right" tamanho={17} />
              </button>
            </div>
          </header>
          <div className="semana" aria-hidden="true">
            {SEMANA.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          <div className="dias">
            {dias.map((d) => (
              <Dia
                key={d.data}
                dia={d}
                hoje={d.data === hoje}
                escolhido={d.data === dia}
                aoEscolher={() => {
                  definirBusca('');
                  definirDia(d.data === dia ? '' : d.data);
                }}
              />
            ))}
          </div>
          <ul className="legenda">
            <li className="ferias">Férias</li>
            <li className="afastamento">Afastamento</li>
            <li className="limite">Limite para sair de férias</li>
          </ul>
        </section>

        <section className="nova-painel pessoas" aria-label="Pessoas">
          {/* sem busca nem dia, o número marcado no alto já diz o que a lista mostra */}
          {(termo || escolhido) && (
            <header>
              <h2>
                {termo ? 'Pessoas' : formatarDataBr(escolhido!.data)}
                <small> ({lista.length})</small>
              </h2>
            </header>
          )}
          <Campo tipo="busca" aria-label="Buscar" placeholder="Buscar por nome" valor={busca} aoMudar={definirBusca} />
          <div className="lista">
            {lista.length === 0 && <p className="nova-vazio">Ninguém</p>}
            <ul>
              {lista.map((p) => (
                <li key={p.id}>
                  <button type="button" data-apagada={p.desligamento ? true : undefined} onClick={() => definirAberta(p.id)}>
                    <span className={juntarClasses('nova-bola', !p.desligamento && p.ferias?.situacao === 'vencida' && 'alerta')} aria-hidden="true">
                      {iniciais(p.nome)}
                    </span>
                    <span className="quem">
                      <strong>{p.nome}</strong>
                      <small>{[p.cargo, `desde ${formatarDataBr(p.admissao)}`].filter(Boolean).join(' · ')}</small>
                      {p.desligamento ? (
                        <small>Desligamento em {formatarDataBr(p.desligamento)}</small>
                      ) : (
                        p.ausente && (
                          <small className="fora">
                            {TIPO_OCORRENCIA[p.ausente.tipo]} até {formatarDataBr(p.ausente.fim)}
                          </small>
                        )
                      )}
                      {!p.desligamento && p.ferias && (
                        <small className="tabular-nums" data-situacao={p.ferias.situacao}>
                          {SITUACAO_FERIAS[p.ferias.situacao].rotulo} · {p.ferias.dias} dias até {formatarDataBr(p.ferias.limite)}
                        </small>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
      <ModalPessoaDp
        pessoa={pessoas.find((p) => p.id === aberta) ?? null}
        configuracao={cfg}
        podeEditar={podeEditar}
        aoFechar={() => definirAberta(null)}
        aoMudar={(p) => definirPessoas((l) => (l ?? []).map((x) => (x.id === p.id ? p : x)))}
      />
    </>
  );
}

function Dia({ dia: d, hoje, escolhido, aoEscolher }: { dia: DiaCalendario; hoje: boolean; escolhido: boolean; aoEscolher: () => void }) {
  const marcas = [
    ...d.fora.map((f) => ({ id: f.pessoa.id, nome: f.pessoa.nome, classe: f.ocorrencia.tipo })),
    ...d.limites.map((p) => ({ id: `limite-${p.id}`, nome: p.nome, classe: 'limite' })),
  ];
  const resumo = [d.fora.length && `${d.fora.length} fora`, d.limites.length && `${d.limites.length} no limite`].filter(Boolean).join(', ');
  return (
    <button
      type="button"
      disabled={marcas.length === 0}
      aria-pressed={escolhido}
      aria-label={[formatarDataBr(d.data), resumo].filter(Boolean).join(': ')}
      aria-current={hoje ? 'date' : undefined}
      data-vizinho={d.vizinho || undefined}
      data-cheio={d.fora.length > 0 || undefined}
      onClick={aoEscolher}
    >
      <b>{Number(d.data.slice(8))}</b>
      <span>
        {marcas.slice(0, marcas.length > 2 ? 1 : 2).map((m) => (
          <i key={m.id} className={m.classe} title={m.nome}>
            {m.nome.split(' ')[0]}
          </i>
        ))}
        {marcas.length > 2 && <i>+{marcas.length - 1}</i>}
      </span>
    </button>
  );
}
