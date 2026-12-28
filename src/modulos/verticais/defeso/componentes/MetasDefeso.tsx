import { useState } from 'react';
import { ArcoPartes, BarrasFinas, formatarDataBr, Icone, LinhaItem, Numero, Painel, Selo, TrilhaPontos } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { SITUACOES_META } from '../servicos/codigosDefeso';
import { nomeCurtoRegiao } from '../servicos/resumoDefeso';
import type { PainelMetasDefeso } from '../tipos';

const n = (v: number) => v.toLocaleString('pt-BR');
const diaMes = (d: string) => formatarDataBr(d).slice(0, 5);

function Premio({ ganho, children }: { ganho: boolean; children: string }) {
  return (
    <span className="nova-premio" data-ganho={ganho || undefined}>
      <Icone nome={ganho ? 'check' : 'lock'} tamanho={14} />
      {children}
    </span>
  );
}

/** a campanha do ciclo: a meta local é a de cada região; a global, todas alcançarem a sua */
export function MetasDefeso({ painel, aoAbrirTratar }: { painel: PainelMetasDefeso | null; aoAbrirTratar: () => void }) {
  const { irPara } = useNavegacao();
  const podeValidar = usePermissao('clientes:validacao-app:executar');
  const [apontada, definirApontada] = useState<string | null>(null);

  const total = painel?.total;
  const global = painel?.global;
  const regioes = (painel?.regioes ?? []).filter((r) => r.meta > 0);
  const semMeta = (painel?.regioes ?? []).filter((r) => !r.meta && (r.validados || r.emValidacao));
  const foco = regioes.find((r) => r.id === apontada);

  // das regiões que a pessoa não vê, só se sabe quantas alcançaram a meta
  const outras = Math.max(0, (global?.regioes ?? 0) - regioes.length);
  const outrasBatidas = (global?.batidas ?? 0) - regioes.filter((r) => r.falta === 0).length;
  const partes = [
    ...regioes.map((r) => ({ id: r.id, nome: nomeCurtoRegiao(r.nome), parte: r.validados / r.meta })),
    ...Array.from({ length: outras }, (_, i) => ({ id: `outra-${i}`, nome: '', parte: i < outrasBatidas ? 1 : 0 })),
  ];

  const necessario = regioes.reduce((t, r) => t + (r.necessario ?? 0), 0);
  const media = Math.round(regioes.reduce((t, r) => t + r.media, 0) * 10) / 10;
  const caminho = painel?.caminho ?? [];
  const agora = caminho.filter((p) => p.realizado !== undefined).length - 1;

  return (
    <>
      <Painel heroi>
        <div className="nova-metas">
          <div>
            <p className="rotulo">Meta local</p>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <Numero valor={global?.batidas ?? null} tamanho="lg" />
              {global && <span className="fraco text-sm">de {n(global.regioes)} regiões</span>}
            </p>
            <Premio ganho={Boolean(global?.batidas)}>Bônus</Premio>
          </div>
          <ArcoPartes
            rotulo={partes.map((p) => `${p.nome || 'Outra região'}: ${Math.floor(Math.min(1, p.parte) * 100)}%`).join(', ')}
            partes={partes}
            ativa={foco?.id ?? null}
            aoApontar={definirApontada}
          >
            <p className="rotulo">{foco ? nomeCurtoRegiao(foco.nome) : 'Clientes na meta'}</p>
            <Numero valor={foco ? foco.validados : (total?.validados ?? null)} tamanho="xl" />
            <p className="fraco text-sm">{total ? `de ${n(foco ? foco.meta : total.meta)}` : ''}</p>
          </ArcoPartes>
          <div>
            <p className="rotulo">Meta global</p>
            <p className="nova-dinheiro t-lg">{global ? (global.batida ? 'Alcançada' : 'Em aberto') : '—'}</p>
            <Premio ganho={Boolean(global?.batida)}>Bônus em dobro</Premio>
          </div>
        </div>
      </Painel>

      <Painel titulo="Regiões">
        <div className="nova-regioes">
          <p aria-hidden="true">
            <span />
            <span />
            <span>Na meta</span>
            <span>Falta</span>
            <span>Por semana</span>
            <span>Prazo</span>
            <span />
          </p>
          {regioes.map((r) => (
            <div key={r.id} data-ativa={r.id === apontada || undefined} onMouseEnter={() => definirApontada(r.id)} onMouseLeave={() => definirApontada(null)}>
              <span className="font-medium">{r.nome}</span>
              <TrilhaPontos parte={r.validados / r.meta} rotulo={`${r.nome}: na meta`} />
              <span data-rotulo="Na meta">
                {n(r.validados)} <small>/ {n(r.meta)}</small>
              </span>
              <span data-rotulo="Falta">{n(r.falta)}</span>
              <span data-rotulo="Por semana">
                {r.necessario === null ? '—' : n(r.necessario)} <small>média {n(r.media)}</small>
              </span>
              <span data-rotulo="Prazo">{r.prazo ? formatarDataBr(r.prazo) : '—'}</span>
              <span>
                <Selo tom={SITUACOES_META[r.situacao].tom}>{r.situacao === 'batida' ? (global?.batida ? 'Bônus em dobro' : 'Bônus') : SITUACOES_META[r.situacao].rotulo}</Selo>
              </span>
            </div>
          ))}
          {semMeta.map((r) => (
            <div key={r.id}>
              <span className="font-medium">{r.nome}</span>
              <span />
              <span data-rotulo="Clientes">{n(r.validados)}</span>
              <span />
              <span />
              <span />
              <span>
                <Selo tom="neutro">{SITUACOES_META.sem_meta.rotulo}</Selo>
              </span>
            </div>
          ))}
        </div>
      </Painel>

      <div className="nova-colunas duas">
        <Painel titulo="Semana a semana">
          {caminho.length > 1 && (
            <BarrasFinas
              dados={caminho.map((p) => ({ rotulo: diaMes(p.semana), feito: p.realizado, previsto: p.necessario, ritmo: p.ritmo }))}
              marcada={agora}
              rotuloMarcada="Esta semana"
              nomes={{ feito: 'Na meta', previsto: 'Necessário até o prazo', ritmo: 'No ritmo atual' }}
            />
          )}
        </Painel>
        <Painel titulo="Para alcançar">
          <div className="mt-2">
            <LinhaItem icone="target" titulo="Falta" valor={total ? n(total.falta) : '—'} />
            <LinhaItem icone="calendar" titulo="Necessário por semana" valor={total ? n(necessario) : '—'} valorApoio={total ? `média ${n(media)}` : undefined} />
            <LinhaItem
              icone="identidade"
              titulo="Validados sem RGP em ordem"
              valor={typeof total?.semRgp === 'number' ? n(total.semRgp) : '—'}
              aoClicar={total?.semRgp ? aoAbrirTratar : undefined}
            />
            <LinhaItem
              icone="user-check"
              titulo="Em validação"
              valor={total ? n(total.emValidacao) : '—'}
              aoClicar={podeValidar && total?.emValidacao ? () => irPara('/clientes?aba=validacao') : undefined}
            />
          </div>
        </Painel>
      </div>
    </>
  );
}
