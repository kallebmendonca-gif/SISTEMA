import { useEffect, useMemo, useState } from 'react';
import {
  Alternador,
  AreaTexto,
  Botao,
  Campo,
  Modal,
  Selecao,
  useAviso,
} from '../../../../design-system';
import {
  converterMoedaParaNumero,
  mesAtualIso,
  numeroParaCampoMoeda,
} from '../../judicial/servicos/codigosJudicial';
import {
  CATEGORIAS_LANCAMENTO,
  formatarCompetenciaLonga,
  ORDEM_CATEGORIAS,
  ultimos12Meses,
} from '../servicos/codigosFinanceiro';
import { UNIDADES_FINANCEIRO_SEED } from '../servicos/dadosExemploFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type {
  CategoriaLancamento,
  ConfiguracaoFinanceiro,
  LancamentoFinanceiro,
} from '../tipos';

export interface PropriedadesModalLancamento {
  aberto: boolean;
  lancamento: LancamentoFinanceiro | null;
  mesPadrao: string;
  config: ConfiguracaoFinanceiro;
  aoFechar: () => void;
  aoSalvar: () => void;
}

export function ModalLancamentoFinanceiro({
  aberto,
  lancamento,
  mesPadrao,
  config,
  aoFechar,
  aoSalvar,
}: PropriedadesModalLancamento) {
  const { notificar } = useAviso();

  const opcoesMes = useMemo(() => {
    const base = ultimos12Meses(mesAtualIso()).reverse();
    if (mesPadrao && !base.includes(mesPadrao)) base.unshift(mesPadrao);
    if (lancamento?.competencia && !base.includes(lancamento.competencia)) {
      base.unshift(lancamento.competencia);
    }
    return base.map((m) => ({ valor: m, rotulo: formatarCompetenciaLonga(m) }));
  }, [mesPadrao, lancamento]);

  const [competencia, definirCompetencia] = useState(mesPadrao || mesAtualIso());
  const [unidadeId, definirUnidadeId] = useState('sede');
  const [categoria, definirCategoria] =
    useState<CategoriaLancamento>('custo_fixo');
  const [subcategoriaId, definirSubcategoriaId] = useState('');
  const [descricao, definirDescricao] = useState('');
  const [valor, definirValor] = useState('');
  const [recorrente, definirRecorrente] = useState(false);
  const [observacao, definirObservacao] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  const subcategoriasCategoria = useMemo(
    () =>
      config.subcategorias.filter(
        (s) =>
          s.categoria === categoria &&
          s.id &&
          (s.ativo || s.id === subcategoriaId),
      ),
    [config.subcategorias, categoria, subcategoriaId],
  );

  useEffect(() => {
    if (!aberto) return;
    if (lancamento) {
      definirCompetencia(lancamento.competencia);
      definirUnidadeId(lancamento.unidadeId);
      definirCategoria(lancamento.categoria);
      definirSubcategoriaId(lancamento.subcategoriaId);
      definirDescricao(lancamento.descricao);
      definirValor(numeroParaCampoMoeda(lancamento.valor));
      definirRecorrente(lancamento.recorrente);
      definirObservacao(lancamento.observacao);
    } else {
      definirCompetencia(mesPadrao || mesAtualIso());
      definirUnidadeId('sede');
      definirCategoria('custo_fixo');
      const primeira = config.subcategorias.find(
        (s) => s.categoria === 'custo_fixo' && s.ativo && s.id,
      );
      definirSubcategoriaId(primeira?.id ?? '');
      definirDescricao('');
      definirValor('');
      definirRecorrente(false);
      definirObservacao('');
    }
    definirErros({});
  }, [aberto, lancamento, mesPadrao, config.subcategorias]);

  function mudarCategoria(nova: CategoriaLancamento) {
    definirCategoria(nova);
    const primeira = config.subcategorias.find(
      (s) => s.categoria === nova && s.ativo && s.id,
    );
    definirSubcategoriaId(primeira?.id ?? '');
  }

  async function salvar() {
    const e: Record<string, string> = {};
    if (!competencia) e.competencia = 'Escolha o mês.';
    if (!subcategoriaId) e.subcategoriaId = 'Escolha a subcategoria.';
    if (!descricao.trim()) e.descricao = 'Informe a descrição.';
    const valorNum = converterMoedaParaNumero(valor);
    if (!valorNum || valorNum <= 0) e.valor = 'Informe um valor válido.';
    if (Object.keys(e).length > 0) {
      definirErros(e);
      return;
    }

    definirSalvando(true);
    try {
      const payload = {
        competencia,
        unidadeId,
        categoria,
        subcategoriaId,
        descricao: descricao.trim(),
        valor: valorNum!,
        recorrente,
        observacao: observacao.trim(),
      };
      if (lancamento) {
        await servicoFinanceiroApi.atualizarLancamento(lancamento.id, payload);
        notificar({ tom: 'sucesso', titulo: 'Lançamento atualizado' });
      } else {
        await servicoFinanceiroApi.criarLancamento(payload);
        notificar({ tom: 'sucesso', titulo: 'Lançamento criado' });
      }
      aoSalvar();
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo:
          err instanceof Error ? err.message : 'Erro ao salvar lançamento',
      });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={lancamento ? 'Editar lançamento' : 'Novo lançamento'}
      tamanho="md"
      rodape={
        <>
          <Botao variante="secundaria" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primaria"
            carregando={salvando}
            onClick={() => void salvar()}
          >
            Salvar
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Selecao
            rotulo="Competência"
            obrigatorio
            valor={competencia}
            aoMudar={definirCompetencia}
            opcoes={opcoesMes}
            erro={erros.competencia}
          />
          <Selecao
            rotulo="Região ou Sede"
            obrigatorio
            valor={unidadeId}
            aoMudar={definirUnidadeId}
            opcoes={UNIDADES_FINANCEIRO_SEED.map((u) => ({
              valor: u.id,
              rotulo: u.nome,
            }))}
          />
          <Selecao
            rotulo="Categoria"
            obrigatorio
            valor={categoria}
            aoMudar={(v) => mudarCategoria(v as CategoriaLancamento)}
            opcoes={ORDEM_CATEGORIAS.map((c) => ({
              valor: c,
              rotulo: CATEGORIAS_LANCAMENTO[c].rotulo,
            }))}
          />
          <Selecao
            rotulo="Subcategoria"
            obrigatorio
            placeholder="Escolha"
            valor={subcategoriaId}
            aoMudar={(v) => {
              definirSubcategoriaId(v);
              definirErros((e) => ({ ...e, subcategoriaId: '' }));
            }}
            opcoes={subcategoriasCategoria.map((s) => ({
              valor: s.id!,
              rotulo: s.rotulo,
            }))}
            erro={erros.subcategoriaId || undefined}
          />
        </div>

        <Campo
          rotulo="Descrição"
          obrigatorio
          caixa="livre"
          maxCaracteres={160}
          placeholder="Descrição do custo ou despesa"
          valor={descricao}
          aoMudar={(v) => {
            definirDescricao(v);
            definirErros((e) => ({ ...e, descricao: '' }));
          }}
          erro={erros.descricao || undefined}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
          <Campo
            rotulo="Valor"
            tipo="moeda"
            obrigatorio
            valor={valor}
            aoMudar={(v) => {
              definirValor(v);
              definirErros((e) => ({ ...e, valor: '' }));
            }}
            erro={erros.valor || undefined}
          />
          <div className="pb-1.5">
            <Alternador
              rotulo="Recorrente"
              ligado={recorrente}
              aoMudar={definirRecorrente}
            />
          </div>
        </div>

        <AreaTexto
          rotulo="Observação"
          caixa="livre"
          linhas={2}
          maxCaracteres={500}
          placeholder="Observação opcional"
          valor={observacao}
          aoMudar={definirObservacao}
        />
      </div>
    </Modal>
  );
}
