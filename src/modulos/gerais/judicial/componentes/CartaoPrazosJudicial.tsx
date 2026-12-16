import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  Modal,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  calcularSituacaoPrazo,
  hojeIsoLocal,
  SITUACOES_PRAZO,
  TIPOS_PRAZO,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  PrazoJudicial,
  ProcessoJudicialDetalhe,
  TipoPrazoJudicial,
} from '../tipos';

export interface PropriedadesCartaoPrazosJudicial {
  processoId: string;
  prazos: PrazoJudicial[];
  /** dias úteis sugeridos (Configuração do Judicial) */
  prazoDias: number;
  podeEditar: boolean;
  aoAtualizar: (processo: ProcessoJudicialDetalhe) => void;
}

export function CartaoPrazosJudicial({
  processoId,
  prazos,
  prazoDias,
  podeEditar,
  aoAtualizar,
}: PropriedadesCartaoPrazosJudicial) {
  const { notificar } = useAviso();
  const [intimadoEm, definirIntimadoEm] = useState('');
  const [diasUteis, definirDiasUteis] = useState(String(prazoDias));
  const [modalAberto, definirModalAberto] = useState(false);
  const [tipo, definirTipo] = useState<TipoPrazoJudicial>('prazo');
  const [data, definirData] = useState(hojeIsoLocal());
  const [hora, definirHora] = useState('');
  const [descricao, definirDescricao] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);
  const [ocupadoId, definirOcupadoId] = useState<string | null>(null);
  const [removerAlvo, definirRemoverAlvo] = useState<PrazoJudicial | null>(null);

  function abrirModal() {
    definirTipo('prazo');
    definirData(hojeIsoLocal());
    definirHora('');
    definirDescricao('');
    definirErros({});
    definirIntimadoEm('');
    definirDiasUteis(String(prazoDias));
    definirModalAberto(true);
  }

  // o fim em dias úteis (sem fins de semana, feriados e recesso) vira a data sugerida; a pessoa confere antes de salvar
  useEffect(() => {
    const dias = Number(diasUteis);
    if (!modalAberto || tipo !== 'prazo' || !intimadoEm || !Number.isInteger(dias) || dias < 1) return;
    let ativo = true;
    servicoJudicialApi
      .calcularFimPrazo(intimadoEm, dias)
      .then((r) => {
        if (ativo) definirData(r.fim);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [modalAberto, tipo, intimadoEm, diasUteis]);

  async function salvarPrazo() {
    const e: Record<string, string> = {};
    if (!data) e.data = 'Informe a data.';
    if (!descricao.trim()) e.descricao = 'Informe a descrição.';
    if (Object.keys(e).length > 0) {
      definirErros(e);
      return;
    }
    definirSalvando(true);
    try {
      const atualizado = await servicoJudicialApi.adicionarPrazo(processoId, {
        tipo,
        data,
        hora: hora.trim() || null,
        descricao: descricao.trim(),
      });
      aoAtualizar(atualizado);
      definirModalAberto(false);
      notificar({ tom: 'sucesso', titulo: 'Prazo registrado' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao registrar prazo',
      });
    } finally {
      definirSalvando(false);
    }
  }

  async function alternarCumprido(prazo: PrazoJudicial) {
    definirOcupadoId(prazo.id);
    try {
      const atualizado = await servicoJudicialApi.alternarPrazoCumprido(
        processoId,
        prazo.id,
        !prazo.cumprido,
      );
      aoAtualizar(atualizado);
      notificar({
        tom: 'sucesso',
        titulo: prazo.cumprido ? 'Prazo reaberto' : 'Prazo cumprido',
      });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao atualizar prazo',
      });
    } finally {
      definirOcupadoId(null);
    }
  }

  async function confirmarRemover() {
    if (!removerAlvo) return;
    definirOcupadoId(removerAlvo.id);
    try {
      const atualizado = await servicoJudicialApi.removerPrazo(
        processoId,
        removerAlvo.id,
      );
      aoAtualizar(atualizado);
      definirRemoverAlvo(null);
      notificar({ tom: 'sucesso', titulo: 'Prazo removido' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao remover prazo',
      });
    } finally {
      definirOcupadoId(null);
    }
  }

  const hoje = hojeIsoLocal();

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Prazos e audiências"
        acoes={
          podeEditar ? (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              onClick={abrirModal}
            >
              Prazo
            </Botao>
          ) : undefined
        }
      />
      <CorpoCartao>
        {prazos.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhum prazo cadastrado</p>
        ) : (
          <ul className="space-y-3">
            {prazos.map((pr) => {
              const sit = calcularSituacaoPrazo(pr, hoje);
              const estilo = SITUACOES_PRAZO[sit];
              const ocup = ocupadoId === pr.id;
              return (
                <li
                  key={pr.id}
                  className="rounded-lg border border-borda p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-texto-suave">
                          {TIPOS_PRAZO[pr.tipo]}
                        </span>
                        <span className="text-xs tabular-nums text-texto">
                          {formatarDataIsoBr(pr.data)}
                          {pr.hora ? ` · ${pr.hora}` : ''}
                        </span>
                      </div>
                      <p
                        className={`text-sm ${
                          pr.cumprido
                            ? 'line-through text-texto-suave'
                            : 'text-texto'
                        }`}
                      >
                        {pr.descricao}
                      </p>
                    </div>
                    <Selo tom={estilo.tom} semIcone className="shrink-0">
                      {estilo.rotulo}
                    </Selo>
                  </div>

                  {podeEditar && (
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone={pr.cumprido ? 'rotate-ccw' : 'check'}
                        disabled={ocup}
                        onClick={() => void alternarCumprido(pr)}
                      >
                        {pr.cumprido ? 'Reabrir' : 'Cumprido'}
                      </Botao>
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label={`Remover prazo ${pr.descricao}`}
                        disabled={ocup}
                        onClick={() => definirRemoverAlvo(pr)}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CorpoCartao>

      <Modal
        aberto={modalAberto}
        aoFechar={() => definirModalAberto(false)}
        titulo="Novo prazo ou audiência"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalAberto(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvando}
              onClick={() => void salvarPrazo()}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <Selecao
            rotulo="Tipo"
            obrigatorio
            valor={tipo}
            aoMudar={(v) => definirTipo(v as TipoPrazoJudicial)}
            opcoes={Object.entries(TIPOS_PRAZO).map(([valor, rotulo]) => ({
              valor,
              rotulo,
            }))}
          />
          {tipo === 'prazo' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Campo
                rotulo="Intimado em"
                tipo="data"
                valor={intimadoEm}
                aoMudar={definirIntimadoEm}
              />
              <Campo
                rotulo="Dias úteis"
                tipo="numero"
                valor={diasUteis}
                aoMudar={definirDiasUteis}
              />
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo
              rotulo="Data"
              tipo="data"
              obrigatorio
              valor={data}
              aoMudar={(v) => {
                definirData(v);
                definirErros((e) => ({ ...e, data: '' }));
              }}
              erro={erros.data || undefined}
            />
            <Campo
              rotulo="Hora"
              caixa="livre"
              placeholder="HH:MM"
              maxCaracteres={5}
              valor={hora}
              aoMudar={(v) => {
                const d = v.replace(/\D/g, '').slice(0, 4);
                definirHora(d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d);
              }}
            />
          </div>
          <Campo
            rotulo="Descrição"
            obrigatorio
            caixa="livre"
            maxCaracteres={240}
            placeholder="Descrição do prazo ou audiência"
            valor={descricao}
            aoMudar={(v) => {
              definirDescricao(v);
              definirErros((e) => ({ ...e, descricao: '' }));
            }}
            erro={erros.descricao || undefined}
          />
        </div>
      </Modal>

      <Modal
        aberto={Boolean(removerAlvo)}
        aoFechar={() => definirRemoverAlvo(null)}
        titulo="Remover prazo"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirRemoverAlvo(null)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              carregando={Boolean(ocupadoId)}
              onClick={() => void confirmarRemover()}
            >
              Remover
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">
          {removerAlvo?.descricao}
        </p>
      </Modal>
    </Cartao>
  );
}
