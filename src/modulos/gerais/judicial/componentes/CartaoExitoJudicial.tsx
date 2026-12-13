import { useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  converterMoedaParaNumero,
  formatarMoedaBr,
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

interface RascunhoExito {
  previsto: string;
  recebido: string;
  recebidoEm: string;
  observacao: string;
}

export function CartaoExitoJudicial({
  processoId,
  exito,
  podeEditar,
  aoAtualizar,
}: PropriedadesCartaoExitoJudicial) {
  const { notificar } = useAviso();

  const valorSalvo = useMemo<RascunhoExito>(
    () => ({
      previsto: numeroParaCampoMoeda(exito.previsto),
      recebido: numeroParaCampoMoeda(exito.recebido),
      recebidoEm: exito.recebidoEm ?? '',
      observacao: exito.observacao,
    }),
    [exito],
  );

  const edicao = useModoEdicao(valorSalvo);
  const r = edicao.rascunho;

  const [modalContato, definirModalContato] = useState(false);
  const [contatoData, definirContatoData] = useState(hojeIsoLocal());
  const [contatoMeio, definirContatoMeio] =
    useState<MeioContatoJudicial>('whatsapp');
  const [contatoResumo, definirContatoResumo] = useState('');
  const [erroContato, definirErroContato] = useState('');
  const [salvandoContato, definirSalvandoContato] = useState(false);

  const sit = SITUACOES_EXITO[exito.situacao];

  async function salvarExito() {
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      const atualizado = await servicoJudicialApi.atualizarExito(processoId, {
        previsto: converterMoedaParaNumero(r.previsto),
        recebido: converterMoedaParaNumero(r.recebido),
        recebidoEm: r.recebidoEm || null,
        observacao: r.observacao.trim(),
      });
      edicao.concluir({
        previsto: numeroParaCampoMoeda(atualizado.exito?.previsto ?? null),
        recebido: numeroParaCampoMoeda(atualizado.exito?.recebido ?? null),
        recebidoEm: atualizado.exito?.recebidoEm ?? '',
        observacao: atualizado.exito?.observacao ?? '',
      });
      aoAtualizar(atualizado);
      notificar({ tom: 'sucesso', titulo: 'Êxito atualizado' });
    } catch (err) {
      if (err instanceof ErroApi && err.campos) {
        edicao.definirErros(err.campos);
      }
      const msg =
        err instanceof Error ? err.message : 'Erro ao atualizar êxito';
      edicao.definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      edicao.definirSalvando(false);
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
        titulo:
          err instanceof Error ? err.message : 'Erro ao registrar contato',
      });
    } finally {
      definirSalvandoContato(false);
    }
  }

  return (
    <>
      <CartaoEditavel
        titulo={
          <span className="inline-flex items-center gap-2">
            <span>Êxito</span>
            <Selo tom={sit.tom} semIcone>
              {sit.rotulo}
            </Selo>
          </span>
        }
        acoesCabecalho={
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
        podeEditar={podeEditar}
        editando={edicao.editando}
        outroEmEdicao={edicao.outroEmEdicao}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvarExito}
        leitura={
          <ListaCamposLeitura colunas={2}>
            <CampoLeitura
              rotulo="Previsto"
              valor={
                exito.previsto !== null ? formatarMoedaBr(exito.previsto) : null
              }
              tabular
            />
            <CampoLeitura
              rotulo="Recebido"
              valor={
                exito.recebido !== null ? formatarMoedaBr(exito.recebido) : null
              }
              tabular
            />
            <CampoLeitura
              rotulo="Recebido em"
              valor={
                exito.recebidoEm ? formatarDataIsoBr(exito.recebidoEm) : null
              }
              tabular
              className="sm:col-span-2"
            />
            <CampoLeitura
              rotulo="Observação"
              valor={exito.observacao}
              preLinha
              className="sm:col-span-2"
            />
          </ListaCamposLeitura>
        }
        edicao={
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Campo
                rotulo="Previsto"
                tipo="moeda"
                disabled={edicao.salvando}
                valor={r.previsto}
                aoMudar={(v) => edicao.atualizarCampo('previsto', v)}
                erro={edicao.erros.previsto}
              />
              <Campo
                rotulo="Recebido"
                tipo="moeda"
                disabled={edicao.salvando}
                valor={r.recebido}
                aoMudar={(v) => edicao.atualizarCampo('recebido', v)}
                erro={edicao.erros.recebido}
              />
              <Campo
                rotulo="Recebido em"
                tipo="data"
                className="sm:col-span-2"
                disabled={edicao.salvando}
                valor={r.recebidoEm}
                aoMudar={(v) => edicao.atualizarCampo('recebidoEm', v)}
                erro={edicao.erros.recebido_em}
              />
            </div>

            <AreaTexto
              rotulo="Observação"
              caixa="livre"
              linhas={2}
              maxCaracteres={600}
              placeholder="Detalhes sobre RPV, precatório ou honorários"
              disabled={edicao.salvando}
              valor={r.observacao}
              aoMudar={(v) => edicao.atualizarCampo('observacao', v)}
              erro={edicao.erros.observacao}
            />
          </div>
        }
        rodapeExtra={
          <div className="space-y-2 border-t border-borda pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">
              Contatos
            </p>
            {exito.contatos.length === 0 ? (
              <p className="text-sm text-texto-suave">
                Nenhum contato registrado
              </p>
            ) : (
              <ul className="space-y-2">
                {exito.contatos.map((c) => (
                  <li
                    key={c.id}
                    className="space-y-1 rounded-lg border border-borda p-2.5"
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
        }
      />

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
    </>
  );
}
