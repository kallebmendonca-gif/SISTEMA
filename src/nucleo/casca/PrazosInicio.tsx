import {
  Botao,
  DiaMarcado,
  EstadoCarregando,
  Icone,
  LinhaItem,
  Mensagem,
  NumerosRecorte,
  Painel,
  diasAtePrazo,
  formatarDataBr,
  textoPrazo,
} from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../navegacao/estadoGuardado';
import { useServicoAberto } from '../servico';
import { FAIXAS_PRAZO, faixaDoPrazo, ordenarCasos } from './organizarInicio';
import type { CasoDoModulo, FaixaPrazo } from './organizarInicio';
import { acharRegiao, nomeCurto } from './regioesInicio';
import { useInicio } from './useInicio';
import type { FilasDoModulo } from './useInicio';

/** o que surge ao subir a tela do Início: o que vence e o que espera alguém, nos módulos que a pessoa alcança */
export function PrazosInicio() {
  const { irPara } = useNavegacao();
  const { abrirNaFicha } = useServicoAberto();
  const { casos, modulos, falhas, carregando, recarregar } = useInicio();
  const guardarRolagem = useRolagemGuardada('inicio', !carregando);

  const abrir = (c: CasoDoModulo) => {
    guardarRolagem();
    if (c.servico) abrirNaFicha(c.moduloId, c.servico.id, c.servico.clienteId, 'Início');
    else if (c.caminho) irPara(c.caminho);
  };

  return (
    <>
      <h2>Prazos e pendências</h2>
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
        <EstadoCarregando variante="cartoes" quantidade={2} />
      ) : (
        <div className="nova-colunas duas nova-prazos">
          <Prazos casos={casos} aoAbrir={abrir} />
          <Pendencias modulos={modulos} />
        </div>
      )}
    </>
  );
}

function Prazos({ casos, aoAbrir }: { casos: CasoDoModulo[]; aoAbrir: (c: CasoDoModulo) => void }) {
  const { config } = useConfiguracao();
  const [faixa, definirFaixa] = useEstadoGuardado<FaixaPrazo | ''>('inicio.faixa', '');
  const todos = ordenarCasos(casos);
  const da = (f: FaixaPrazo) => todos.filter((c) => faixaDoPrazo(c.prazo) === f);
  const visiveis = faixa ? da(faixa) : todos;
  const regiao = (c: CasoDoModulo) => {
    const u = acharRegiao(c.regiao, config.unidades);
    return u && nomeCurto(u.nome);
  };
  return (
    <Painel titulo="Prazos">
      <div className="mt-3">
        <NumerosRecorte
          rotulo="Prazos"
          ativo={faixa}
          aoEscolher={(id) => definirFaixa(id as FaixaPrazo | '')}
          itens={[{ id: '', rotulo: 'Todos', valor: todos.length }, ...FAIXAS_PRAZO.map((f) => ({ id: f.id, rotulo: f.rotulo, valor: da(f.id).length }))]}
        />
      </div>
      {visiveis.length ? (
        <div className="lista">
          {visiveis.map((c) => {
            const dias = diasAtePrazo(c.prazo);
            return (
              <LinhaItem
                key={`${c.moduloId}:${c.id}`}
                marca={<DiaMarcado data={c.prazo} alerta={dias <= 7} />}
                titulo={c.clienteNome}
                apoio={[c.modulo, c.etapa, regiao(c), c.responsavel, c.falta].filter(Boolean).join(' · ')}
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

/** quanto há a tratar em cada módulo, por etapa; a linha abre a fila */
function Pendencias({ modulos }: { modulos: FilasDoModulo[] }) {
  const { irPara } = useNavegacao();
  return (
    <Painel titulo="Pendências">
      {modulos.length ? (
        <div className="lista">
          {modulos.map((m) => (
            <section key={m.moduloId}>
              <h3>{m.modulo}</h3>
              {m.filas.map((f) => (
                <button key={f.rotulo} type="button" onClick={() => irPara(f.caminho)}>
                  <span>{f.rotulo}</span>
                  <b>{f.total.toLocaleString('pt-BR')}</b>
                  <Icone nome="chevron-right" tamanho={14} />
                </button>
              ))}
            </section>
          ))}
        </div>
      ) : (
        <p className="nova-vazio">Nenhuma pendência</p>
      )}
    </Painel>
  );
}
