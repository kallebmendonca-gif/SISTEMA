import { useEffect, useState } from 'react';
import {
  BarrasFinas,
  BotaoPilula,
  CartaoMedida,
  DiaMarcado,
  EstadoErro,
  Fluxo,
  formatarDataBr,
  LinhaItem,
  MedidorGomos,
  Numero,
  Painel,
  Progresso,
  Seta,
} from '../../../../design-system';
import type { BarraFina } from '../../../../design-system';
import { corPrazo, diasAtePrazo, textoPrazo } from '../../../../design-system/utilitarios/prazos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useServicoAberto } from '../../../../nucleo/servico';
import { useMudancaServico } from '../../../../nucleo/servico/mudanca';
import type { CicloDefesoConfig } from '../../../../nucleo/tipos';
import { ID_ABA_REQUERIMENTOS, ID_ABA_TRATAR, ORDEM_SITUACOES, ROTULO_ABA_TRATAR, SITUACOES_DEFESO } from '../servicos/codigosDefeso';
import { deferidosPorSemana } from '../servicos/resumoDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import { useCicloDefeso } from '../servicos/useCicloDefeso';
import { useTratamentoDefeso } from '../servicos/useTratamentoDefeso';
import type { PainelMetasDefeso, SituacaoDefeso } from '../tipos';
import { MetasDefeso } from './MetasDefeso';

const n = (v: number) => v.toLocaleString('pt-BR');
const pct = (parte: number) => `${(parte * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const diaMes = (d: string) => formatarDataBr(d).slice(0, 5);

const CORES: Record<SituacaoDefeso, string> = {
  em_preparacao: 'var(--nova-leve)',
  preparado: 'var(--nova-meio)',
  em_analise: 'var(--nova-forte)',
  notificado: 'var(--cor-alerta)',
  deferido: 'var(--cor-sucesso)',
  indeferido: 'var(--cor-perigo)',
};

/** as metas do ciclo; null: desligadas ou ainda carregando */
function useMetas(ciclo: CicloDefesoConfig) {
  const [painel, definirPainel] = useState<PainelMetasDefeso | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const recarregar = () => definirRecarga((x) => x + 1);
  const ligadas = Boolean(ciclo.metasAtivas);
  useEffect(() => {
    if (!ligadas) return;
    let vivo = true;
    definirErro(null);
    servicoDefesoApi.obterMetas(ciclo.id).then(
      (r) => vivo && definirPainel(r),
      (e) => vivo && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'),
    );
    return () => {
      vivo = false;
    };
  }, [ciclo.id, ligadas, recarga]);
  useMudancaServico(recarregar);
  return { ligadas, painel, erro, recarregar };
}

/** o ciclo num olhar: quanto da meta já foi, o caminho dos clientes, as regiões e os prazos */
export function VisaoGeralDefeso({ ciclo }: { ciclo: CicloDefesoConfig }) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { abrirNaFicha } = useServicoAberto();
  const metas = useMetas(ciclo);
  const lista = useCicloDefeso({ ciclo: ciclo.id });
  const tratamento = useTratamentoDefeso({ ciclo: ciclo.id, busca: '', regiaoId: '' });

  const erro = metas.erro ?? lista.erro ?? tratamento.erro;
  if (erro) {
    return (
      <EstadoErro
        mensagem={erro}
        aoTentarNovamente={() => {
          metas.recarregar();
          lista.recarregar();
          tratamento.recarregar();
        }}
      />
    );
  }

  // o que ainda não chegou é traço, nunca zero
  const temLista = !(lista.carregando && lista.total === 0) && !(tratamento.carregando && tratamento.itens.length === 0);
  const q = (s: SituacaoDefeso) => lista.contagem[s] ?? 0;
  const aTratar = tratamento.itens.length;
  const clientes = ORDEM_SITUACOES.reduce((t, s) => t + q(s), 0) + aTratar;
  const { vencidos } = lista.avisos;
  const abrirFila = (etapa: string) => irPara(`/defeso/${ciclo.id}?aba=${ID_ABA_REQUERIMENTOS}&etapa=${etapa}`);

  const feito = temLista ? q('deferido') : null;
  const parte = feito !== null && clientes > 0 ? feito / clientes : null;
  const barras: BarraFina[] = deferidosPorSemana(lista.servicos).map((p) => ({ rotulo: diaMes(p.semana), feito: p.total }));

  // sem metas, cada região mostra quantos dos seus clientes já foram deferidos; com uma região só, as localidades dela
  const umaRegiao = new Set([...lista.servicos.map((s) => s.regiaoNome), ...tratamento.itens.map((t) => t.regiao?.nome ?? '')]).size === 1;
  const porLugar = new Map<string, { feito: number; de: number; notificados: number }>();
  const semLugar = umaRegiao ? 'Sem localidade' : 'Sem região';
  const somar = (nome: string, s?: SituacaoDefeso) => {
    const r = porLugar.get(nome) ?? { feito: 0, de: 0, notificados: 0 };
    porLugar.set(nome, { feito: r.feito + Number(s === 'deferido'), de: r.de + 1, notificados: r.notificados + Number(s === 'notificado') });
  };
  lista.servicos.forEach((s) => somar((umaRegiao ? s.localidadeNome : s.regiaoNome) || semLugar, s.situacao));
  tratamento.itens.forEach((t) => somar((umaRegiao ? t.localidade : t.regiao?.nome) || semLugar));

  const lugares = [...porLugar].sort((a, b) => b[1].de - a[1].de || a[0].localeCompare(b[0], 'pt-BR'));

  const prazos = lista.servicos.filter((s) => s.situacao === 'notificado' && s.prazoNotificacao);
  const apoio: Partial<Record<SituacaoDefeso, string>> = {
    notificado: vencidos ? `${n(vencidos)} ${vencidos === 1 ? 'vencida' : 'vencidas'}` : undefined,
  };

  return (
    <div className="flex flex-col gap-3.5">
      {metas.ligadas ? (
        <MetasDefeso painel={metas.painel} aoAbrirTratar={() => abrirFila(ID_ABA_TRATAR)} />
      ) : (
        <div className="nova-abertura">
          <Painel heroi>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="rotulo">Requerimentos deferidos</p>
                <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
                  <Numero valor={feito} tamanho="xl" />
                  {feito !== null && <span className="fraco text-sm">de {n(clientes)}</span>}
                </p>
              </div>
              <BotaoPilula tom="papel" onClick={() => abrirFila('')}>
                Ver requerimentos
              </BotaoPilula>
            </div>
            {barras.length > 1 && <BarrasFinas dados={barras} nomes={{ feito: 'Deferidos' }} />}
          </Painel>

          <Painel titulo="Resultado do ciclo">
            <div className="my-auto pt-4">
              <MedidorGomos parte={parte} rotulo={parte === null ? 'Sem número' : pct(parte)}>
                <span className="nova-dinheiro t-lg">{parte === null ? '—' : pct(parte)}</span>
                <p className="mt-1 text-xs text-texto-suave">deferidos</p>
              </MedidorGomos>
            </div>
            <div className="mt-4">
              <LinhaItem icone="clock" titulo="Em andamento" valor={temLista ? n(clientes - q('deferido') - q('indeferido')) : '—'} />
            </div>
          </Painel>
        </div>
      )}

      <Fluxo
        rotulo="Caminho dos clientes no ciclo"
        aoAbrir={abrirFila}
        passos={[
          { id: ID_ABA_TRATAR, rotulo: ROTULO_ABA_TRATAR, valor: temLista ? aTratar : null, cor: 'var(--cor-borda-forte)' },
          ...ORDEM_SITUACOES.map((s) => ({
            id: s,
            rotulo: SITUACOES_DEFESO[s].rotulo,
            valor: temLista ? q(s) : null,
            cor: CORES[s],
            apoio: apoio[s] && <span className="font-medium text-perigo">{apoio[s]}</span>,
          })),
        ]}
      />

      <div className={prazos.length && !metas.ligadas ? 'nova-colunas duas' : undefined}>
        {metas.ligadas ? null : umaRegiao ? (
          <Painel titulo="Localidades" quantos={lugares.length}>
            <ul className="nova-lugares">
              {lugares.map(([nome, r]) => (
                <li key={nome}>
                  <span>{nome}</span>
                  <Progresso parte={r.feito / r.de} rotulo={`${nome}: deferidos`} />
                  <span>
                    {n(r.feito)} <small>/ {n(r.de)}</small>
                  </span>
                </li>
              ))}
            </ul>
          </Painel>
        ) : (
          <div className="nova-medidas">
            {lugares.map(([nome, r]) => (
                    <CartaoMedida key={nome} titulo={nome} feito={r.feito} de={r.de} dados={r.notificados ? [{ rotulo: 'Notificados', valor: n(r.notificados) }] : undefined} />
            ))}
          </div>
        )}
        {prazos.length > 0 && (
          <Painel titulo="Próximos prazos" quantos={prazos.length} acoes={<Seta rotulo="Ver notificados" aoClicar={() => abrirFila('notificado')} />}>
            <div className="mt-2">
              {prazos.slice(0, 6).map((s) => {
                const dias = diasAtePrazo(s.prazoNotificacao!);
                return (
                  <LinhaItem
                    key={s.id}
                    marca={<DiaMarcado data={s.prazoNotificacao!} alerta={dias < 0} />}
                    titulo={s.nome}
                    apoio={s.exigencia ?? undefined}
                    valor={<span className={corPrazo(dias)}>{textoPrazo(dias)}</span>}
                    aoClicar={() => abrirNaFicha('defeso', s.id, s.clienteId, config.escritorio.rotulos.defeso ?? 'Defeso')}
                  />
                );
              })}
            </div>
          </Painel>
        )}
      </div>
    </div>
  );
}
