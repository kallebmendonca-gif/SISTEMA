import { useMemo } from 'react';
import {
  Abas,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Cartao,
  ClienteFila,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  EstadoCarregando,
  EstadoVazio,
  Icone,
  Mensagem,
  PrazoFila,
  Tabela,
  corPrazo,
  diasAtePrazo,
  formatarDataBr,
  textoPrazo,
} from '../../design-system';
import type { ColunaTabela } from '../../design-system';
import { useUsuarioAtual } from '../acessos';
import { useNavegacao } from '../navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../navegacao/estadoGuardado';
import { useServicoAberto } from '../servico';
import { FAIXAS_PRAZO, faixaDoPrazo, organizarCasos } from './organizarInicio';
import type { CasoDoModulo, FaixaPrazo } from './organizarInicio';
import { useInicio } from './useInicio';
import type { FilasDoModulo } from './useInicio';

function saudacao(hora: number) {
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function TelaInicio() {
  const usuario = useUsuarioAtual();
  const { irPara } = useNavegacao();
  const { abrirNaFicha } = useServicoAberto();
  const { casos, modulos, falhas, carregando, recarregar } = useInicio();
  const guardarRolagem = useRolagemGuardada('inicio', !carregando);
  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';
  const { primeiro, proximos } = useMemo(() => organizarCasos(casos), [casos]);

  const abrir = (c: CasoDoModulo) => {
    guardarRolagem();
    if (c.servico) abrirNaFicha(c.moduloId, c.servico.id, c.servico.clienteId, 'Início');
    else if (c.caminho) irPara(c.caminho);
  };

  return (
    <div className="space-y-4">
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
          {primeiro ? <VencePrimeiro caso={primeiro} aoAbrir={() => abrir(primeiro)} /> : <EstadoVazio icone="check-circle" titulo="Nenhum prazo aberto" />}
          {proximos.length > 0 && <Proximos casos={proximos} aoAbrir={abrir} />}
          {modulos.length > 0 && <ATratar modulos={modulos} />}
        </>
      )}
    </div>
  );
}

function VencePrimeiro({ caso: c, aoAbrir }: { caso: CasoDoModulo; aoAbrir: () => void }) {
  const dias = diasAtePrazo(c.prazo);
  return (
    <Cartao className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 p-6">
      <div className="min-w-0 flex-[1_1_20rem] space-y-1.5">
        <p className="text-sm text-texto-suave">Vence primeiro</p>
        <h2 className="font-titulo text-2xl font-semibold tracking-tight text-texto">{c.clienteNome}</h2>
        <p className="text-sm text-texto-suave">{[c.modulo, c.etapa, c.responsavel].filter(Boolean).join(' · ')}</p>
        {c.falta && <p className="line-clamp-3 pt-1.5 text-base text-texto">{c.falta}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div>
          <p className={`font-titulo text-3xl font-semibold tracking-tight tabular-nums ${corPrazo(dias, c.proximo)}`}>{textoPrazo(dias)}</p>
          <p className="text-sm text-texto-suave tabular-nums">
            {formatarDataBr(c.prazo)}
            {c.hora ? ` · ${c.hora}` : ''}
          </p>
        </div>
        <Botao variante="primaria" iconeDireita="arrow-right" onClick={aoAbrir}>
          {c.acao}
        </Botao>
      </div>
    </Cartao>
  );
}

const COLUNAS: ColunaTabela<CasoDoModulo>[] = [
  {
    id: 'cliente',
    cabecalho: 'Cliente',
    classeCelula: COLUNA_CLIENTE_FILA,
    renderizar: (c) => (
      <ClienteFila nome={c.clienteNome} apoio={`${c.modulo} · ${c.etapa}`} noCelular={<PrazoFila data={c.prazo} hora={c.hora} proximo={c.proximo} curto />} />
    ),
  },
  {
    id: 'prazo',
    cabecalho: 'Prazo',
    classeCabecalho: COLUNA_FILA,
    classeCelula: COLUNA_FILA,
    renderizar: (c) => <PrazoFila data={c.prazo} hora={c.hora} proximo={c.proximo} />,
  },
  {
    id: 'falta',
    cabecalho: 'O que falta',
    classeCabecalho: 'hidden lg:table-cell',
    classeCelula: 'hidden lg:table-cell w-2/5',
    renderizar: (c) => (
      <div className="space-y-0.5">
        <p className="line-clamp-2">{c.falta ?? '—'}</p>
        {c.responsavel && <p className="text-xs text-texto-suave">{c.responsavel}</p>}
      </div>
    ),
  },
];

function Proximos({ casos, aoAbrir }: { casos: CasoDoModulo[]; aoAbrir: (c: CasoDoModulo) => void }) {
  const [faixa, definirFaixa] = useEstadoGuardado<FaixaPrazo | ''>('inicio.faixa', '');
  const da = (f: FaixaPrazo) => casos.filter((c) => faixaDoPrazo(c.prazo) === f);
  const visiveis = faixa ? da(faixa) : casos;
  return (
    <section aria-label="Próximos prazos" className="space-y-4">
      <Abas
        variante="etapas"
        ativa={faixa}
        aoSelecionar={(id) => definirFaixa(id as FaixaPrazo | '')}
        itens={[
          { id: '', rotulo: 'Próximos', contador: casos.length },
          ...FAIXAS_PRAZO.map((f) => ({ id: f.id, rotulo: f.rotulo, contador: da(f.id).length, alerta: f.id === 'vencidos' && da(f.id).length > 0 })),
        ]}
      />
      <Tabela
        key={faixa}
        contagem={false}
        dados={visiveis}
        colunas={COLUNAS}
        obterChave={(c) => `${c.moduloId}:${c.id}`}
        itensPorPagina={8}
        aoClicarLinha={aoAbrir}
        vazioTitulo="Nenhum prazo"
      />
    </section>
  );
}

/** quanto há a tratar em cada módulo, por etapa */
function ATratar({ modulos }: { modulos: FilasDoModulo[] }) {
  const { irPara } = useNavegacao();
  // a última linha nunca fica com um cartão sozinho, esticado
  const largura = modulos.length === 4 ? '*:flex-[1_1_22rem]' : modulos.length === 7 ? '*:flex-[1_1_15rem]' : '*:flex-[1_1_17rem]';
  return (
    <section aria-label="A tratar" className={`flex flex-wrap gap-4 *:min-w-0 ${largura}`}>
      {modulos.map((m) => (
        <Cartao key={m.moduloId}>
          <CabecalhoCartao titulo={m.modulo} acoes={<span className="font-titulo text-2xl font-semibold text-texto tabular-nums">{m.total.toLocaleString('pt-BR')}</span>} />
          <ul className="px-2 pb-2">
            {m.filas.map((f) => (
              <li key={f.rotulo}>
                <button
                  type="button"
                  onClick={() => irPara(f.caminho)}
                  className="flex w-full items-center gap-3 rounded-padrao px-3 py-2.5 text-left text-sm text-texto-suave transition-colors duration-150 hover:bg-superficie-elevada hover:text-texto cursor-pointer"
                >
                  <span className="min-w-0 flex-1 truncate">{f.rotulo}</span>
                  <span className="font-medium text-texto tabular-nums">{f.total.toLocaleString('pt-BR')}</span>
                  <Icone nome="chevron-right" tamanho={14} />
                </button>
              </li>
            ))}
          </ul>
        </Cartao>
      ))}
    </section>
  );
}
