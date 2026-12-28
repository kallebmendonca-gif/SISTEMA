import { useEffect, useMemo, useState } from 'react';
import {
  Botao,
  BotaoPilula,
  CabecalhoPagina,
  Chaves,
  DiaMarcado,
  EstadoCarregando,
  Icone,
  LinhaItem,
  MapaVivo,
  Mensagem,
  Numero,
  NumerosRecorte,
  Painel,
  diasAtePrazo,
  formatarDataBr,
  textoPrazo,
} from '../../design-system';
import { useUsuarioAtual } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../navegacao/estadoGuardado';
import { useServicoAberto } from '../servico';
import { FAIXAS_PRAZO, faixaDoPrazo, organizarCasos } from './organizarInicio';
import type { CasoDoModulo, FaixaPrazo } from './organizarInicio';
import { acharRegiao, filasDe, totalDasFilas } from './regioesInicio';
import { useInicio } from './useInicio';
import type { FilasDoModulo } from './useInicio';
import { useMapaInicio } from './useMapaInicio';

type Visao = 'organico' | 'digital';

const SEM_INTERIOR = { malhas: [], localidades: [] };

const n = (v: number) => v.toLocaleString('pt-BR');

function saudacao(hora: number) {
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function TelaInicio() {
  const usuario = useUsuarioAtual();
  const { config, tema } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { abrirNaFicha } = useServicoAberto();
  const { casos, modulos, falhas, carregando, recarregar } = useInicio();
  const guardarRolagem = useRolagemGuardada('inicio', !carregando);
  const unidades = config.unidades;
  const [visaoGuardada, definirVisao] = useEstadoGuardado<Visao>('inicio.visao', 'organico');
  const [escolhida, definirEscolhida] = useEstadoGuardado<string | null>('inicio.regiao', null);
  const { terra, organico, digital, digitais, interior } = useMapaInicio(unidades, tema.mapa, escolhida);
  const [comPainel, definirComPainel] = useState(false);
  const visao: Visao = digital ? visaoGuardada : 'organico';
  const ativa = visao === 'organico' ? (unidades.find((u) => u.id === escolhida) ?? null) : null;
  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';

  // o que ainda não tem região aparece nas duas visões; só some quando se escolhe uma região
  const aceita = (id: string | null) => (ativa ? id === ativa.id : !digital || !id || digitais.has(id) === (visao === 'digital'));
  const daVisao = casos.filter((c) => aceita(acharRegiao(c.regiao, unidades)));
  const { primeiro } = organizarCasos(daVisao);

  const areas = useMemo(
    () => organico.map((o) => ({ ...o, alerta: casos.some((c) => diasAtePrazo(c.prazo) <= 7 && acharRegiao(c.regiao, unidades) === o.id) })),
    [organico, casos, unidades],
  );

  const perto = !!ativa && areas.some((x) => x.id === ativa.id);
  const doPainel = filasDe(modulos, aceita, unidades);
  const afastar = () => {
    definirEscolhida(null);
    definirComPainel(false);
  };
  useEffect(() => {
    if (!perto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('[role="dialog"]') && afastar();
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perto]);

  const abrir = (c: CasoDoModulo) => {
    guardarRolagem();
    if (c.servico) abrirNaFicha(c.moduloId, c.servico.id, c.servico.clienteId, 'Início');
    else if (c.caminho) irPara(c.caminho);
  };

  return (
    <div className="space-y-3.5">
      <CabecalhoPagina titulo={primeiroNome ? `${saudacao(new Date().getHours())}, ${primeiroNome}` : 'Início'} />

      {falhas.length > 0 && (
        <Mensagem
          tom="alerta"
          role="status"
          acao={
            <Botao variante="secundaria" tamanho="sm" onClick={recarregar}>
              Tentar novamente
            </Botao>
          }
        >
          Não carregou: {falhas.join(', ')}
        </Mensagem>
      )}

      {carregando ? (
        <EstadoCarregando variante="cartoes" quantidade={3} />
      ) : (
        <>
          <section className="nova-palco" aria-label={config.escritorio.rotulos.unidades} data-sem-mapa={!areas.length || undefined} data-perto={perto || undefined} data-com-painel={comPainel || undefined}>
            {areas.length > 0 && (
              <MapaVivo
                key={visao}
                {...(visao === 'digital' && digital ? digital : { terra, areas, ativa: ativa?.id ?? null, aoEscolher: definirEscolhida, interior: interior && interior.regiaoId === escolhida ? interior : SEM_INTERIOR })}
                margens={[110, 420, 170, 80]}
                rotulo={config.escritorio.rotulos.unidades}
              />
            )}
            {digital && (
              <Chaves
                rotulo="Clientes no mapa"
                valor={visao}
                aoMudar={(v) => {
                  definirVisao(v);
                  definirEscolhida(null);
                }}
                opcoes={[
                  { id: 'organico', rotulo: 'Orgânico' },
                  { id: 'digital', rotulo: 'Digital' },
                ]}
              />
            )}
            {perto && (
              <div className="nova-vidro nova-perto">
                <button type="button" className="nova-seta" aria-label="Voltar ao mapa inteiro" title="Voltar ao mapa inteiro" onClick={afastar}>
                  <Icone nome="arrow-left" tamanho={16} />
                </button>
                <h2>{ativa.nome}</h2>
                <button type="button" className="abrir" aria-pressed={comPainel} onClick={() => definirComPainel(!comPainel)}>
                  A tratar <b>{n(totalDasFilas(doPainel))}</b>
                </button>
              </div>
            )}
            <VencePrimeiro caso={primeiro} aoAbrir={abrir} />
            <ATratar modulos={doPainel} onde={ativa?.nome ?? (visao === 'digital' ? 'Digital' : 'Todas as regiões')} aoFechar={ativa && !perto ? afastar : undefined} />
          </section>

          <Prazos casos={daVisao} onde={ativa?.nome} aoAbrir={abrir} />
        </>
      )}
    </div>
  );
}

/** o cartão que flutua sobre o mapa: o prazo que vem antes de todos */
function VencePrimeiro({ caso: c, aoAbrir }: { caso: CasoDoModulo | null; aoAbrir: (c: CasoDoModulo) => void }) {
  if (!c)
    return (
      <div className="nova-vidro nova-flutua">
        <div>
          <p className="rotulo">Vence primeiro</p>
          <h2>Nenhum prazo aberto</h2>
        </div>
      </div>
    );
  return (
    <div className="nova-vidro nova-flutua">
      <div>
        <p className="rotulo">Vence primeiro</p>
        <h2>{c.clienteNome}</h2>
        <p className="rotulo line-clamp-2">{[c.modulo, c.etapa, c.falta, c.responsavel].filter(Boolean).join(' · ')}</p>
      </div>
      <div>
        <span>
          <strong data-alerta={diasAtePrazo(c.prazo) <= c.proximo || undefined}>{textoPrazo(diasAtePrazo(c.prazo))}</strong>
          <small>
            {formatarDataBr(c.prazo)}
            {c.hora ? ` · ${c.hora}` : ''}
          </small>
        </span>
        <BotaoPilula tom="papel" onClick={() => aoAbrir(c)}>
          {c.acao}
        </BotaoPilula>
      </div>
    </div>
  );
}

function Prazos({ casos, onde, aoAbrir }: { casos: CasoDoModulo[]; onde?: string; aoAbrir: (c: CasoDoModulo) => void }) {
  const [faixa, definirFaixa] = useEstadoGuardado<FaixaPrazo | ''>('inicio.faixa', '');
  const { primeiro, proximos } = organizarCasos(casos);
  const todos = primeiro ? [primeiro, ...proximos] : [];
  const da = (f: FaixaPrazo) => todos.filter((c) => faixaDoPrazo(c.prazo) === f);
  const visiveis = faixa ? da(faixa) : todos;
  return (
    <Painel titulo={onde ? `Prazos em ${onde}` : 'Prazos'}>
      <div className="mt-3">
        <NumerosRecorte
          rotulo="Prazos"
          ativo={faixa}
          aoEscolher={(id) => definirFaixa(id as FaixaPrazo | '')}
          itens={[{ id: '', rotulo: 'Todos', valor: todos.length }, ...FAIXAS_PRAZO.map((f) => ({ id: f.id, rotulo: f.rotulo, valor: da(f.id).length }))]}
        />
      </div>
      {visiveis.length ? (
        <div className="nova-rolagem">
          {visiveis.map((c) => {
            const dias = diasAtePrazo(c.prazo);
            return (
              <LinhaItem
                key={`${c.moduloId}:${c.id}`}
                marca={<DiaMarcado data={c.prazo} alerta={dias <= 7} />}
                titulo={c.clienteNome}
                apoio={[c.modulo, c.etapa, c.falta, c.responsavel].filter(Boolean).join(' · ')}
                valor={textoPrazo(dias)}
                valorApoio={c.hora ? `${formatarDataBr(c.prazo)} · ${c.hora}` : formatarDataBr(c.prazo)}
                aoClicar={() => aoAbrir(c)}
              />
            );
          })}
        </div>
      ) : (
        <p className="nova-vazio">Nenhum prazo</p>
      )}
    </Painel>
  );
}

/** quanto há a tratar em cada módulo, por etapa */
function ATratar({ modulos, onde, aoFechar }: { modulos: FilasDoModulo[]; onde: string; aoFechar?: () => void }) {
  const { irPara } = useNavegacao();
  return (
    <section className="nova-vidro lateral">
      <header>
        <div>
          <p className="rotulo">A tratar</p>
          <h2>{onde}</h2>
        </div>
        {aoFechar && (
          <button type="button" className="nova-seta" aria-label="Mostrar todas" title="Mostrar todas" onClick={aoFechar}>
            <Icone nome="x" tamanho={15} />
          </button>
        )}
      </header>
      <Numero valor={totalDasFilas(modulos)} tamanho="xl" />
      {modulos.length ? (
        <div className="nova-rolagem nova-tratar">
          {modulos.map((m) => (
            <section key={m.moduloId}>
              <h3>
                {m.modulo}
                <span>{n(m.total)}</span>
              </h3>
              {m.filas.map((f) => (
                <button key={f.rotulo} type="button" onClick={() => irPara(f.caminho)}>
                  <span>{f.rotulo}</span>
                  <b>{n(f.total)}</b>
                  <Icone nome="chevron-right" tamanho={14} />
                </button>
              ))}
            </section>
          ))}
        </div>
      ) : (
        <p className="nova-vazio">Nada a tratar</p>
      )}
    </section>
  );
}
