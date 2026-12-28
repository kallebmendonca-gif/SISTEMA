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
  MapaBases,
  Mensagem,
  Numero,
  NumerosRecorte,
  Painel,
  Progresso,
  diasAtePrazo,
  formatarDataBr,
  textoPrazo,
} from '../../design-system';
import type { BaseNoMapa } from '../../design-system';
import { municipiosDaRegiao } from '../../design-system/utilitarios/mapa';
import type { Municipio } from '../../design-system/utilitarios/mapa';
import { useUsuarioAtual } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../navegacao/estadoGuardado';
import { useServicoAberto } from '../servico';
import { FAIXAS_PRAZO, faixaDoPrazo, organizarCasos } from './organizarInicio';
import type { CasoDoModulo, FaixaPrazo } from './organizarInicio';
import { acharRegiao, filasDaRegiao, metaDaRegiao, nomeCurto, totalDasFilas } from './regioesInicio';
import { useInicio } from './useInicio';
import type { FilasDoModulo } from './useInicio';

type Visao = 'tratar' | 'metas';

const n = (v: number) => v.toLocaleString('pt-BR');

function saudacao(hora: number) {
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** os contornos do estado do escritório (public/mapas); sem eles, fica a lista das regiões */
function useMunicipios(mapa?: string) {
  const [municipios, definir] = useState<Municipio[]>([]);
  useEffect(() => {
    if (!mapa) return;
    let cancelado = false;
    fetch(`/mapas/${mapa}.json`)
      .then((r) => (r.ok ? r.json() : []))
      .then((m) => !cancelado && definir(m))
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [mapa]);
  return municipios;
}

export function TelaInicio() {
  const usuario = useUsuarioAtual();
  const { config, tema } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { abrirNaFicha } = useServicoAberto();
  const { casos, modulos, metas, falhas, carregando, recarregar } = useInicio();
  const guardarRolagem = useRolagemGuardada('inicio', !carregando);
  const municipios = useMunicipios(tema.mapa);
  const [visaoGuardada, definirVisao] = useEstadoGuardado<Visao>('inicio.visao', 'tratar');
  const [escolhida, definirEscolhida] = useEstadoGuardado<string | null>('inicio.regiao', null);
  const unidades = config.unidades;
  const visao: Visao = metas ? visaoGuardada : 'tratar';
  const ativa = unidades.find((u) => u.id === escolhida) ?? null;
  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';

  // quem trabalha só em algumas regiões vê o mapa inteiro, com os números das suas
  const veTodas = !usuario?.unidades.length || usuario.permissoes.some((p) => p.escopo === 'todas');

  const regioes = useMemo(
    () =>
      unidades.map((u) => {
        const doCaso = casos.filter((c) => acharRegiao(c.regiao, unidades) === u.id);
        return {
          ...u,
          municipios: municipiosDaRegiao(u.nome, municipios),
          visivel: veTodas || Boolean(usuario?.unidades.includes(u.id)),
          tratar: totalDasFilas(filasDaRegiao(modulos, u.id, unidades)),
          meta: metaDaRegiao(metas, u.id, unidades),
          alerta: doCaso.some((c) => diasAtePrazo(c.prazo) <= 7),
        };
      }),
    [unidades, casos, modulos, metas, municipios, veTodas, usuario],
  );
  const noMapa = regioes.filter((r) => r.municipios.length);
  const foraDoMapa = regioes.filter((r) => !r.municipios.length && (r.tratar > 0 || r.meta));

  const bases = noMapa.map((r): BaseNoMapa => ({
    id: r.id,
    nome: nomeCurto(r.nome),
    municipios: r.municipios,
    valor: !r.visivel ? null : visao === 'tratar' ? n(r.tratar) : r.meta ? `${n(r.meta.feito)}/${n(r.meta.meta)}` : null,
    parte: visao === 'metas' ? (r.meta ? Math.min(1, r.meta.feito / r.meta.meta) : 0) : undefined,
    alerta: visao === 'tratar' && r.alerta,
  }));

  const daRegiao = useMemo(() => (ativa ? casos.filter((c) => acharRegiao(c.regiao, unidades) === ativa.id) : casos), [ativa, casos, unidades]);
  const { primeiro } = useMemo(() => organizarCasos(daRegiao), [daRegiao]);
  const filas = filasDaRegiao(modulos, ativa?.id ?? null, unidades);

  const abrir = (c: CasoDoModulo) => {
    guardarRolagem();
    if (c.servico) abrirNaFicha(c.moduloId, c.servico.id, c.servico.clienteId, 'Início');
    else if (c.caminho) irPara(c.caminho);
  };

  const linhaRegiao = (r: (typeof regioes)[number]) => (
    <li key={r.id}>
      <button type="button" aria-pressed={r.id === ativa?.id} onClick={() => definirEscolhida(r.id === ativa?.id ? null : r.id)}>
        <span>{r.nome}</span>
        <b>
          {!r.visivel ? '—' : visao === 'tratar' ? n(r.tratar) : r.meta ? n(r.meta.feito) : '—'}
          {visao === 'metas' && r.visivel && r.meta && <small> / {n(r.meta.meta)}</small>}
        </b>
        {visao === 'metas' && r.visivel && r.meta && (
          <Progresso parte={r.meta.feito / r.meta.meta} rotulo={`${r.nome}: na meta`} />
        )}
      </button>
    </li>
  );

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
          <div className="nova-inicio" data-sem-mapa={!bases.length || undefined}>
            <Painel className="nova-palco">
              {bases.length > 0 && <MapaBases municipios={municipios} bases={bases} ativa={ativa?.id ?? null} aoEscolher={definirEscolhida} rotulo={config.escritorio.rotulos.unidades} />}
              {metas && (
                <Chaves
                  rotulo="O que o mapa mostra"
                  valor={visao}
                  aoMudar={definirVisao}
                  opcoes={[
                    { id: 'tratar', rotulo: 'A tratar' },
                    { id: 'metas', rotulo: 'Metas' },
                  ]}
                />
              )}
              <VencePrimeiro caso={primeiro} aoAbrir={abrir} />
            </Painel>

            <div className="nova-coluna">
              <Painel
                titulo={config.escritorio.rotulos.unidades}
                acoes={
                  ativa ? (
                    <button type="button" className="nova-seta" aria-label="Mostrar todas" title="Mostrar todas" onClick={() => definirEscolhida(null)}>
                      <Icone nome="x" tamanho={15} />
                    </button>
                  ) : undefined
                }
              >
                <ul className="nova-bases">{(noMapa.length ? noMapa : regioes).map(linhaRegiao)}</ul>
              </Painel>
              {noMapa.length > 0 && foraDoMapa.length > 0 && (
                <Painel titulo="Fora do mapa" className="grow-0!">
                  <ul className="nova-bases">{foraDoMapa.map(linhaRegiao)}</ul>
                </Painel>
              )}
            </div>
          </div>

          <div className="nova-colunas duas">
            <Prazos key={ativa?.id ?? ''} casos={daRegiao} onde={ativa?.nome} aoAbrir={abrir} />
            <ATratar modulos={filas} onde={ativa?.nome} />
          </div>
        </>
      )}
    </div>
  );
}

/** o cartão que flutua sobre o mapa: o prazo que vem antes de todos */
function VencePrimeiro({ caso: c, aoAbrir }: { caso: CasoDoModulo | null; aoAbrir: (c: CasoDoModulo) => void }) {
  if (!c)
    return (
      <div className="nova-flutua">
        <div>
          <p className="rotulo">Vence primeiro</p>
          <h2>Nenhum prazo aberto</h2>
        </div>
      </div>
    );
  return (
    <div className="nova-flutua">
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
        <BotaoPilula tom="escura" onClick={() => aoAbrir(c)}>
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
function ATratar({ modulos, onde }: { modulos: FilasDoModulo[]; onde?: string }) {
  const { irPara } = useNavegacao();
  return (
    <Painel titulo={onde ? `A tratar em ${onde}` : 'A tratar'} acoes={<Numero valor={totalDasFilas(modulos)} />}>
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
    </Painel>
  );
}
