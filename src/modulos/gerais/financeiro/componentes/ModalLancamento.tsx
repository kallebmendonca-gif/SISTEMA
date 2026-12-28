import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  Campo,
  CampoBuscaRemota,
  CampoLeitura,
  converterMoedaBrl,
  formatarDataBr,
  formatarMoedaBrl,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  CLASSIFICACOES,
  formatarCompetencia,
  formatarNumeroProcesso,
  ondeDoLancamento,
  opcoesCategorias,
  opcoesMeses,
  ORIGENS_LANCAMENTO,
  ROTULO_BENEFICIARIO,
  ROTULO_CATEGORIA,
  SITUACOES_LANCAMENTO,
  TIPOS_LANCAMENTO,
} from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type {
  ConfiguracaoFinanceiro,
  Lancamento,
  PayloadLancamento,
  TipoLancamento,
} from '../tipos';

type Modo = 'ver' | 'editar' | 'pagar' | 'excluir';

interface Rascunho {
  tipo: TipoLancamento;
  descricao: string;
  beneficiario: string;
  valor: string;
  vencimento: string;
  pagoEm: string;
  contaId: string;
  categoriaId: string;
  centroId: string;
  regiaoId: string;
  modulo: string;
  observacao: string;
  competencia: string;
  processoId: string;
  processoRotulo: string;
}

const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const paraRascunho = (l: Lancamento | null, tipo: TipoLancamento): Rascunho => ({
  tipo: l?.tipo ?? tipo,
  descricao: l?.descricao ?? '',
  beneficiario: l?.beneficiario ?? '',
  valor: l ? formatarMoedaBrl(l.valor) : '',
  vencimento: l?.vencimento ?? hojeIso(),
  pagoEm: l?.pagoEm ?? hojeIso(),
  contaId: l?.contaId ?? '',
  categoriaId: l?.categoriaId ?? '',
  centroId: l?.centroId ?? '',
  regiaoId: l?.regiaoId ?? '',
  modulo: l?.modulo ?? '',
  observacao: l?.observacao ?? '',
  competencia: l?.competencia ?? hojeIso().slice(0, 7),
  processoId: l?.processoId ?? '',
  processoRotulo: l?.processoNumero ? formatarNumeroProcesso(l.processoNumero) : '',
});

const buscarProcessos = async (termo: string) =>
  (await servicoFinanceiroApi.buscarProcessos(termo)).map((p) => ({
    valor: p.id,
    rotulo: formatarNumeroProcesso(p.numero),
    detalhe: p.cliente,
  }));

export interface PropriedadesModalLancamento {
  aberto: boolean;
  /** null: lançamento novo */
  lancamento: Lancamento | null;
  tipoNovo?: TipoLancamento;
  configuracao: ConfiguracaoFinanceiro;
  podeEditar: boolean;
  aoFechar: () => void;
  aoMudar: () => void;
}

export function ModalLancamento({
  aberto,
  lancamento,
  tipoNovo = 'despesa',
  configuracao: cfg,
  podeEditar,
  aoFechar,
  aoMudar,
}: PropriedadesModalLancamento) {
  const { notificar } = useAviso();
  const [modo, definirModo] = useState<Modo>('ver');
  const [r, definirR] = useState<Rascunho>(() => paraRascunho(lancamento, tipoNovo));
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirModo(lancamento ? 'ver' : 'editar');
    definirR(paraRascunho(lancamento, tipoNovo));
    definirErros({});
  }, [aberto, lancamento, tipoNovo]);

  const origem = lancamento?.origem ?? 'manual';
  const livre = origem === 'manual';
  const mudar = (k: keyof Rascunho, v: string) => {
    definirR((x) => ({ ...x, [k]: v }));
    definirErros((e) => ({ ...e, [k]: '' }));
  };

  // a lista mostra as ativas e a que já está no lançamento
  const opcoes = (lista: Array<{ id?: string; rotulo: string; ativo: boolean }>, atual: string | null | undefined) => [
    { valor: '', rotulo: '—' },
    ...lista
      .filter((x) => x.id && (x.ativo || x.id === atual))
      .map((x) => ({ valor: x.id!, rotulo: x.rotulo })),
  ];
  const temCentro = r.tipo === 'despesa' && !lancamento?.rateado;
  const classificacao = cfg.categorias.find((c) => c.id && c.id === r.categoriaId)?.classificacao;

  async function enviar(payload: PayloadLancamento, mensagem: string) {
    definirSalvando(true);
    definirErros({});
    try {
      if (lancamento) await servicoFinanceiroApi.atualizarLancamento(lancamento.id, payload);
      else await servicoFinanceiroApi.criarLancamento(payload);
      notificar({ tom: 'sucesso', titulo: mensagem });
      aoMudar();
      aoFechar();
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  function salvar() {
    const comum = {
      contaId: r.contaId || null,
      categoriaId: r.categoriaId || null,
      observacao: r.observacao.trim(),
      competencia: r.competencia,
      processoId: r.processoId || null,
      ...(temCentro ? { centroId: r.centroId || null } : {}),
    };
    if (!livre) {
      void enviar(origem === 'comissao' ? { ...comum, vencimento: r.vencimento } : comum, 'Lançamento salvo');
      return;
    }
    void enviar(
      {
        ...comum,
        tipo: r.tipo,
        descricao: r.descricao.trim(),
        beneficiario: r.beneficiario.trim() || null,
        valor: converterMoedaBrl(r.valor),
        vencimento: r.vencimento,
        ...(r.tipo === 'receita' ? { regiaoId: r.regiaoId || null } : {}),
        modulo: r.modulo || null,
      },
      lancamento ? 'Lançamento salvo' : 'Lançamento criado',
    );
  }

  async function excluir() {
    if (!lancamento) return;
    definirSalvando(true);
    try {
      await servicoFinanceiroApi.excluirLancamento(lancamento.id);
      notificar({ tom: 'sucesso', titulo: 'Lançamento excluído' });
      aoMudar();
      aoFechar();
    } catch (err) {
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao excluir' });
    } finally {
      definirSalvando(false);
    }
  }

  const titulo = !lancamento
    ? 'Novo lançamento'
    : modo === 'pagar'
      ? lancamento.tipo === 'receita' ? 'Registrar recebimento' : 'Registrar pagamento'
      : modo === 'excluir'
        ? 'Excluir lançamento'
        : lancamento.descricao;

  const cancelar = () => (lancamento ? definirModo('ver') : aoFechar());

  const rodape =
    modo === 'ver' && lancamento && podeEditar ? (
      <>
        {livre && (
          <Botao variante="perigo" icone="trash" onClick={() => definirModo('excluir')}>
            Excluir
          </Botao>
        )}
        {lancamento.pagoEm && origem !== 'recebimento' && (
          <Botao
            variante="secundaria"
            carregando={salvando}
            onClick={() => void enviar({ pagoEm: null }, 'Pagamento desfeito')}
          >
            Desfazer pagamento
          </Botao>
        )}
        <Botao variante="secundaria" icone="pencil" onClick={() => definirModo('editar')}>
          Editar
        </Botao>
        {!lancamento.pagoEm && origem !== 'recebimento' && (
          <Botao icone="check" onClick={() => definirModo('pagar')}>
            {lancamento.tipo === 'receita' ? 'Receber' : 'Pagar'}
          </Botao>
        )}
      </>
    ) : modo === 'editar' ? (
      <>
        <Botao variante="secundaria" onClick={cancelar}>
          Cancelar
        </Botao>
        <Botao carregando={salvando} onClick={salvar}>
          Salvar
        </Botao>
      </>
    ) : modo === 'pagar' ? (
      <>
        <Botao variante="secundaria" onClick={cancelar}>
          Cancelar
        </Botao>
        <Botao
          carregando={salvando}
          onClick={() =>
            void enviar(
              { pagoEm: r.pagoEm, contaId: r.contaId || null },
              lancamento?.tipo === 'receita' ? 'Recebimento registrado' : 'Pagamento registrado',
            )
          }
        >
          Confirmar
        </Botao>
      </>
    ) : modo === 'excluir' ? (
      <>
        <Botao variante="secundaria" onClick={cancelar}>
          Cancelar
        </Botao>
        <Botao variante="perigo" carregando={salvando} onClick={() => void excluir()}>
          Excluir
        </Botao>
      </>
    ) : undefined;

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={titulo} tamanho="md" rodape={rodape}>
      {modo === 'ver' && lancamento && (
        <ListaCamposLeitura colunas={2}>
          <CampoLeitura rotulo="Tipo" valor={TIPOS_LANCAMENTO[lancamento.tipo]} />
          <CampoLeitura
            rotulo="Situação"
            valor={
              <Selo tom={SITUACOES_LANCAMENTO[lancamento.situacao].tom}>
                {SITUACOES_LANCAMENTO[lancamento.situacao].rotulo}
              </Selo>
            }
          />
          <CampoLeitura rotulo="Valor" valor={formatarMoedaBrl(lancamento.valor)} tabular />
          <CampoLeitura rotulo={ROTULO_BENEFICIARIO[lancamento.tipo]} valor={lancamento.beneficiario} />
          <CampoLeitura rotulo="Vencimento" valor={formatarDataBr(lancamento.vencimento)} tabular />
          <CampoLeitura rotulo="Pago em" valor={lancamento.pagoEm ? formatarDataBr(lancamento.pagoEm) : null} tabular />
          <CampoLeitura rotulo="Conta" valor={lancamento.contaRotulo} />
          <CampoLeitura rotulo={ROTULO_CATEGORIA[lancamento.tipo]} valor={lancamento.categoriaRotulo} />
          {lancamento.tipo === 'despesa' && <CampoLeitura rotulo="Classificação contábil" valor={lancamento.classificacao} />}
          <CampoLeitura rotulo={lancamento.tipo === 'receita' ? 'Região' : 'Centro de custo'} valor={ondeDoLancamento(lancamento)} />
          <CampoLeitura rotulo="Módulo" valor={lancamento.moduloNome} />
          <CampoLeitura rotulo="Competência" valor={formatarCompetencia(lancamento.competencia)} tabular />
          <CampoLeitura
            rotulo="Processo"
            valor={lancamento.processoNumero ? formatarNumeroProcesso(lancamento.processoNumero) : null}
            tabular
          />
          <CampoLeitura rotulo="Origem" valor={ORIGENS_LANCAMENTO[lancamento.origem]} />
          <CampoLeitura rotulo="Observação" valor={lancamento.observacao} preLinha className="sm:col-span-2" />
        </ListaCamposLeitura>
      )}

      {modo === 'excluir' && lancamento && (
        <p className="text-sm text-texto">
          {lancamento.descricao} · {formatarMoedaBrl(lancamento.valor)}
        </p>
      )}

      {modo === 'pagar' && lancamento && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            rotulo={lancamento.tipo === 'receita' ? 'Recebido em' : 'Pago em'}
            tipo="data"
            obrigatorio
            valor={r.pagoEm}
            aoMudar={(v) => mudar('pagoEm', v)}
            erro={erros.pagoEm}
          />
          <Selecao
            rotulo="Conta"
            obrigatorio
            valor={r.contaId}
            aoMudar={(v) => mudar('contaId', v)}
            opcoes={opcoes(cfg.contas, lancamento.contaId)}
            erro={erros.contaId}
          />
        </div>
      )}

      {modo === 'editar' && (
        <div className="space-y-4">
          {livre && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Selecao
                  rotulo="Tipo"
                  obrigatorio
                  valor={r.tipo}
                  aoMudar={(v) => {
                    mudar('tipo', v);
                    mudar('categoriaId', '');
                  }}
                  opcoes={Object.entries(TIPOS_LANCAMENTO).map(([valor, rotulo]) => ({ valor, rotulo }))}
                />
                <Campo
                  rotulo="Valor"
                  tipo="moeda"
                  obrigatorio
                  valor={r.valor}
                  aoMudar={(v) => mudar('valor', v)}
                  erro={erros.valor}
                />
              </div>
              <Campo
                rotulo="Descrição"
                obrigatorio
                caixa="livre"
                maxCaracteres={200}
                valor={r.descricao}
                aoMudar={(v) => mudar('descricao', v)}
                erro={erros.descricao}
              />
              <Campo
                rotulo={ROTULO_BENEFICIARIO[r.tipo]}
                maxCaracteres={200}
                valor={r.beneficiario}
                aoMudar={(v) => mudar('beneficiario', v)}
                erro={erros.beneficiario}
              />
            </>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {origem !== 'recebimento' && (
              <Campo
                rotulo="Vencimento"
                tipo="data"
                obrigatorio
                valor={r.vencimento}
                aoMudar={(v) => mudar('vencimento', v)}
                erro={erros.vencimento}
              />
            )}
            <Selecao
              rotulo="Competência"
              obrigatorio
              valor={r.competencia}
              aoMudar={(v) => mudar('competencia', v)}
              opcoes={(() => {
                const meses = opcoesMeses();
                return meses.some((m) => m.valor === r.competencia)
                  ? meses
                  : [{ valor: r.competencia, rotulo: formatarCompetencia(r.competencia) }, ...meses];
              })()}
              erro={erros.competencia}
            />
            <Selecao
              rotulo="Conta"
              valor={r.contaId}
              aoMudar={(v) => mudar('contaId', v)}
              opcoes={opcoes(cfg.contas, lancamento?.contaId)}
              erro={erros.contaId}
            />
            <Selecao
              rotulo={ROTULO_CATEGORIA[r.tipo]}
              valor={r.categoriaId}
              aoMudar={(v) => mudar('categoriaId', v)}
              opcoes={[{ valor: '', rotulo: '—' }, ...opcoesCategorias(cfg, r.tipo, lancamento?.categoriaId)]}
              erro={erros.categoriaId}
            />
            {classificacao && <CampoLeitura rotulo="Classificação contábil" valor={CLASSIFICACOES[classificacao]} />}
            {temCentro && (
              <Selecao
                rotulo="Centro de custo"
                obrigatorio
                valor={r.centroId}
                aoMudar={(v) => mudar('centroId', v)}
                opcoes={opcoes(cfg.centros, lancamento?.centroId)}
                erro={erros.centroId}
              />
            )}
            {livre && (
              <>
                {r.tipo === 'receita' && (
                  <Selecao
                    rotulo="Região"
                    valor={r.regiaoId}
                    aoMudar={(v) => mudar('regiaoId', v)}
                    opcoes={[{ valor: '', rotulo: '—' }, ...cfg.regioes.map((x) => ({ valor: x.id, rotulo: x.nome }))]}
                    erro={erros.regiaoId}
                  />
                )}
                <Selecao
                  rotulo="Módulo"
                  valor={r.modulo}
                  aoMudar={(v) => mudar('modulo', v)}
                  opcoes={[{ valor: '', rotulo: '—' }, ...cfg.modulos.map((x) => ({ valor: x.id, rotulo: x.nome }))]}
                  erro={erros.modulo}
                />
              </>
            )}
          </div>
          <CampoBuscaRemota
            rotulo="Processo"
            placeholder="Número ou cliente"
            escolhido={r.processoRotulo}
            buscar={buscarProcessos}
            aoEscolher={(o) => {
              definirR((x) => ({ ...x, processoId: o?.valor ?? '', processoRotulo: o?.rotulo ?? '' }));
              definirErros((e) => ({ ...e, processoId: '' }));
            }}
            erro={erros.processoId}
          />
          <AreaTexto
            rotulo="Observação"
            caixa="livre"
            linhas={2}
            maxCaracteres={1000}
            valor={r.observacao}
            aoMudar={(v) => mudar('observacao', v)}
            erro={erros.observacao}
          />
        </div>
      )}
    </Modal>
  );
}
