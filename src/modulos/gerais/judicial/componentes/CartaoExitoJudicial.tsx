import { useEffect, useState } from 'react';
import {
  AreaTexto,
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
  converterMoedaParaNumero,
  hojeIsoLocal,
  MEIOS_CONTATO,
  numeroParaCampoMoeda,
  SITUACOES_EXITO,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  ExitoJudicial,
  MeioContatoJudicial,
  ProcessoJudicialDetalhe,
} from '../tipos';

export interface PropriedadesCartaoExitoJudicial {
  processoId: string;
  exito: ExitoJudicial;
  podeEditar: boolean;
  aoAtualizar: (processo: ProcessoJudicialDetalhe) => void;
}

export function CartaoExitoJudicial({
  processoId,
  exito,
  podeEditar,
  aoAtualizar,
}: PropriedadesCartaoExitoJudicial) {
  const { notificar } = useAviso();
  const [previsto, definirPrevisto] = useState(
    numeroParaCampoMoeda(exito.previsto),
  );
  const [recebido, definirRecebido] = useState(
    numeroParaCampoMoeda(exito.recebido),
  );
  const [recebidoEm, definirRecebidoEm] = useState(exito.recebidoEm ?? '');
  const [observacao, definirObservacao] = useState(exito.observacao);
  const [salvando, definirSalvando] = useState(false);

  const [modalContato, definirModalContato] = useState(false);
  const [contatoData, definirContatoData] = useState(hojeIsoLocal());
  const [contatoMeio, definirContatoMeio] =
    useState<MeioContatoJudicial>('whatsapp');
  const [contatoResumo, definirContatoResumo] = useState('');
  const [erroContato, definirErroContato] = useState('');
  const [salvandoContato, definirSalvandoContato] = useState(false);

  useEffect(() => {
    definirPrevisto(numeroParaCampoMoeda(exito.previsto));
    definirRecebido(numeroParaCampoMoeda(exito.recebido));
    definirRecebidoEm(exito.recebidoEm ?? '');
    definirObservacao(exito.observacao);
  }, [exito]);

  const sit = SITUACOES_EXITO[exito.situacao];

  async function salvarExito() {
    definirSalvando(true);
    try {
      const atualizado = await servicoJudicialApi.atualizarExito(processoId, {
        previsto: converterMoedaParaNumero(previsto),
        recebido: converterMoedaParaNumero(recebido),
        recebidoEm: recebidoEm || null,
        observacao: observacao.trim(),
      });
      aoAtualizar(atualizado);
      notificar({ tom: 'sucesso', titulo: 'Êxito atualizado' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao atualizar êxito',
      });
    } finally {
      definirSalvando(false);
    }
  }

  function abrirModalContato() {
    definirContatoData(hojeIsoLocal());
    definirContatoMeio('whatsapp');
    definirContatoResumo('');
    definirErroContato('');
    definirModalContato(true);
  }

  async function salvarContato() {
    if (!contatoResumo.trim()) {
      definirErroContato('Informe o resumo do contato.');
      return;
    }
    definirSalvandoContato(true);
    try {
      const atualizado = await servicoJudicialApi.adicionarContatoExito(
        processoId,
        {
          data: contatoData || hojeIsoLocal(),
          meio: contatoMeio,
          resumo: contatoResumo.trim(),
        },
      );
      aoAtualizar(atualizado);
      definirModalContato(false);
      notificar({ tom: 'sucesso', titulo: 'Contato registrado' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao registrar contato',
      });
    } finally {
      definirSalvandoContato(false);
    }
  }

  return (
    <Cartao>
      <CabecalhoCartao
        titulo={
          <span className="inline-flex items-center gap-2">
            <span>Êxito</span>
            <Selo tom={sit.tom} semIcone>
              {sit.rotulo}
            </Selo>
          </span>
        }
        acoes={
          podeEditar ? (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              onClick={abrirModalContato}
            >
              Contato
            </Botao>
          ) : undefined
        }
      />
      <CorpoCartao className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Campo
            rotulo="Previsto"
            tipo="moeda"
            disabled={!podeEditar || salvando}
            valor={previsto}
            aoMudar={definirPrevisto}
          />
          <Campo
            rotulo="Recebido"
            tipo="moeda"
            disabled={!podeEditar || salvando}
            valor={recebido}
            aoMudar={definirRecebido}
          />
          <Campo
            rotulo="Recebido em"
            tipo="data"
            className="sm:col-span-2"
            disabled={!podeEditar || salvando}
            valor={recebidoEm}
            aoMudar={definirRecebidoEm}
          />
        </div>

        <AreaTexto
          rotulo="Observação"
          caixa="livre"
          linhas={2}
          maxCaracteres={600}
          placeholder="Detalhes sobre RPV, precatório ou honorários"
          disabled={!podeEditar || salvando}
          valor={observacao}
          aoMudar={definirObservacao}
        />

        {podeEditar && (
          <div className="flex justify-end">
            <Botao
              variante="primaria"
              tamanho="sm"
              carregando={salvando}
              onClick={() => void salvarExito()}
            >
              Salvar êxito
            </Botao>
          </div>
        )}

        <div className="space-y-2 border-t border-borda pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">
            Contatos
          </p>
          {exito.contatos.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum contato registrado</p>
          ) : (
            <ul className="space-y-2">
              {exito.contatos.map((c) => (
                <li
                  key={c.id}
                  className="rounded-lg border border-borda p-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-texto-suave">
                    <span className="font-medium text-texto">
                      {MEIOS_CONTATO[c.meio]}
                    </span>
                    <span className="tabular-nums">
                      {formatarDataIsoBr(c.data)} · {c.por}
                    </span>
                  </div>
                  <p className="text-sm text-texto-suave">{c.resumo}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CorpoCartao>

      <Modal
        aberto={modalContato}
        aoFechar={() => definirModalContato(false)}
        titulo="Novo contato"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalContato(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvandoContato}
              onClick={() => void salvarContato()}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo
              rotulo="Data"
              tipo="data"
              obrigatorio
              valor={contatoData}
              aoMudar={definirContatoData}
            />
            <Selecao
              rotulo="Meio"
              obrigatorio
              valor={contatoMeio}
              aoMudar={(v) => definirContatoMeio(v as MeioContatoJudicial)}
              opcoes={Object.entries(MEIOS_CONTATO).map(([valor, rotulo]) => ({
                valor,
                rotulo,
              }))}
            />
          </div>
          <AreaTexto
            rotulo="Resumo"
            obrigatorio
            caixa="livre"
            linhas={3}
            maxCaracteres={600}
            placeholder="Resumo do contato com o cliente"
            valor={contatoResumo}
            aoMudar={(v) => {
              definirContatoResumo(v);
              definirErroContato('');
            }}
            erro={erroContato || undefined}
          />
        </div>
      </Modal>
    </Cartao>
  );
}
