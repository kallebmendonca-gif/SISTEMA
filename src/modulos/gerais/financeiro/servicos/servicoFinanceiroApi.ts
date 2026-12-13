import { demonstracaoGuardada } from '../../../../demonstracao/ativacao';
import {
  ErroApi,
  requisitarApi,
} from '../../../../nucleo/servicos/api/clienteApi';
import { hojeIsoLocal, mesAtualIso } from '../../judicial/servicos/codigosJudicial';
import type {
  AbaRepasse,
  BlocoRelatorioUnidade,
  CategoriaLancamento,
  ComparativoRegional,
  ConfiguracaoFinanceiro,
  FiltrosLancamentos,
  LancamentoFinanceiro,
  LinhaDre,
  LinhaRelatorioMensal,
  PayloadLancamentoFinanceiro,
  PeriodoResultado,
  PontoEvolucaoMensal,
  RespostaRelatorioAnual,
  RespostaRepassesFinanceiro,
  RespostaResultadoFinanceiro,
  ResumoCopiaFixos,
} from '../tipos';
import {
  calcularIndicadores,
  formatarCompetenciaCurta,
  mesAnteriorIso,
  ultimos12Meses,
} from './codigosFinanceiro';
import {
  criarConfiguracaoFinanceiroSeed,
  criarLancamentosSeed,
  criarRepassesSeed,
  obterBaseMensalUnidade,
  UNIDADES_FINANCEIRO_SEED,
} from './dadosExemploFinanceiro';

export interface ServicoFinanceiro {
  obterResultado(params: {
    periodo: PeriodoResultado;
    referencia: string;
    visao: string;
  }): Promise<RespostaResultadoFinanceiro>;
  listarLancamentos(filtros: FiltrosLancamentos): Promise<LancamentoFinanceiro[]>;
  criarLancamento(
    payload: PayloadLancamentoFinanceiro,
  ): Promise<LancamentoFinanceiro>;
  atualizarLancamento(
    id: string,
    payload: PayloadLancamentoFinanceiro,
  ): Promise<LancamentoFinanceiro>;
  removerLancamento(id: string): Promise<void>;
  simularCopiaFixos(mesDestino: string): Promise<ResumoCopiaFixos>;
  copiarFixosMesAnterior(mesDestino: string): Promise<ResumoCopiaFixos>;
  importarLancamentos(
    itens: PayloadLancamentoFinanceiro[],
  ): Promise<{ importados: number }>;
  obterRelatorioAnual(ano: string): Promise<RespostaRelatorioAnual>;
  listarRepasses(aba: AbaRepasse): Promise<RespostaRepassesFinanceiro>;
  receberRepasse(id: string, observacaoFinanceiro: string): Promise<void>;
  obterConfiguracao(): Promise<ConfiguracaoFinanceiro>;
  salvarConfiguracao(
    cfg: ConfiguracaoFinanceiro,
  ): Promise<ConfiguracaoFinanceiro>;
}

/**
 * Implementação HTTP pronta para ser ligada à API real do Financeiro
 * (basta trocar a exportação `servicoFinanceiroApi` no fim do arquivo).
 */
export const servicoFinanceiroHttp: ServicoFinanceiro = {
  obterResultado(params) {
    const qs = new URLSearchParams(params);
    return requisitarApi<RespostaResultadoFinanceiro>(
      `/financeiro/resultado?${qs}`,
    );
  },
  listarLancamentos(filtros) {
    const qs = new URLSearchParams();
    if (filtros.busca) qs.set('busca', filtros.busca);
    if (filtros.mes) qs.set('mes', filtros.mes);
    if (filtros.regiao) qs.set('regiao', filtros.regiao);
    if (filtros.categoria) qs.set('categoria', filtros.categoria);
    return requisitarApi<LancamentoFinanceiro[]>(
      `/financeiro/lancamentos?${qs}`,
    );
  },
  criarLancamento(payload) {
    return requisitarApi<LancamentoFinanceiro>('/financeiro/lancamentos', {
      metodo: 'POST',
      corpo: payload,
    });
  },
  atualizarLancamento(id, payload) {
    return requisitarApi<LancamentoFinanceiro>(`/financeiro/lancamentos/${id}`, {
      metodo: 'PATCH',
      corpo: payload,
    });
  },
  async removerLancamento(id) {
    await requisitarApi(`/financeiro/lancamentos/${id}`, { metodo: 'DELETE' });
  },
  simularCopiaFixos(mesDestino) {
    return requisitarApi<ResumoCopiaFixos>(
      `/financeiro/lancamentos/copiar-fixos?mes=${mesDestino}`,
    );
  },
  copiarFixosMesAnterior(mesDestino) {
    return requisitarApi<ResumoCopiaFixos>(
      '/financeiro/lancamentos/copiar-fixos',
      { metodo: 'POST', corpo: { mes: mesDestino } },
    );
  },
  importarLancamentos(itens) {
    return requisitarApi<{ importados: number }>(
      '/financeiro/lancamentos/importar',
      { metodo: 'POST', corpo: { itens } },
    );
  },
  obterRelatorioAnual(ano) {
    return requisitarApi<RespostaRelatorioAnual>(
      `/financeiro/relatorio?ano=${ano}`,
    );
  },
  listarRepasses(aba) {
    return requisitarApi<RespostaRepassesFinanceiro>(
      `/financeiro/repasses?aba=${aba}`,
    );
  },
  async receberRepasse(id, observacaoFinanceiro) {
    await requisitarApi(`/financeiro/repasses/${id}/receber`, {
      metodo: 'POST',
      corpo: { observacao: observacaoFinanceiro },
    });
  },
  obterConfiguracao() {
    return requisitarApi<ConfiguracaoFinanceiro>('/financeiro/configuracao');
  },
  salvarConfiguracao(cfg) {
    return requisitarApi<ConfiguracaoFinanceiro>('/financeiro/configuracao', {
      metodo: 'PUT',
      corpo: cfg,
    });
  },
};

function slugify(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

const TICKET_MEDIO_CLIENTE = 420;

export function criarServicoFinanceiroMock(
  hojeIso: string = hojeIsoLocal(),
): ServicoFinanceiro {
  const mesAtual = hojeIso.slice(0, 7) || mesAtualIso();
  let config = criarConfiguracaoFinanceiroSeed();
  let lancamentos = criarLancamentosSeed(mesAtual);
  let repasses = criarRepassesSeed(hojeIso);
  let seq = 500;

  function nomeUnidade(id: string): string {
    return (
      UNIDADES_FINANCEIRO_SEED.find((u) => u.id === id)?.nome ?? 'Sede'
    );
  }

  function rotuloSubcategoria(id: string): string {
    return (
      config.subcategorias.find((s) => s.id === id)?.rotulo ?? id
    );
  }

  function sincronizarEmUso() {
    const usadas = new Set(lancamentos.map((l) => l.subcategoriaId));
    config.subcategorias = config.subcategorias.map((s) => ({
      ...s,
      emUso: Boolean(s.id && usadas.has(s.id)),
    }));
  }

  function somarLancamentosMesUnidade(
    mes: string,
    unidadeId: string,
  ): Record<CategoriaLancamento, number> {
    const soma: Record<CategoriaLancamento, number> = {
      custo_fixo: 0,
      custo_variavel: 0,
      despesa_fixa: 0,
      despesa_variavel: 0,
    };

    const doMes = lancamentos.filter(
      (l) => l.competencia === mes && l.unidadeId === unidadeId,
    );
    if (doMes.length > 0) {
      for (const l of doMes) soma[l.categoria] += l.valor;
      return soma;
    }

    // Para meses anteriores fora do recorte detalhado de 3 meses, usa base sintética estável
    if (unidadeId === 'sede') {
      return {
        custo_fixo: 5300,
        custo_variavel: 0,
        despesa_fixa: 4450,
        despesa_variavel: 4800,
      };
    }
    if (unidadeId === 'reg-1') {
      return {
        custo_fixo: 2540,
        custo_variavel: 1400,
        despesa_fixa: 0,
        despesa_variavel: 650,
      };
    }
    if (unidadeId === 'reg-2') {
      return {
        custo_fixo: 1800,
        custo_variavel: 1550,
        despesa_fixa: 0,
        despesa_variavel: 420,
      };
    }
    return {
      custo_fixo: 1650,
      custo_variavel: 850,
      despesa_fixa: 0,
      despesa_variavel: 1180,
    };
  }

  function calcularLinhaMesUnidade(
    mes: string,
    unidadeId: string,
  ): LinhaRelatorioMensal {
    const base = obterBaseMensalUnidade(mes, unidadeId, mesAtual);
    const lan = somarLancamentosMesUnidade(mes, unidadeId);
    const entradasTotal = base.defeso + base.closer + base.exito;
    const saidasTotal =
      lan.custo_fixo +
      lan.custo_variavel +
      lan.despesa_fixa +
      lan.despesa_variavel +
      base.folha +
      base.comissoes;
    return {
      mes,
      rotuloMes: formatarCompetenciaCurta(mes),
      entradasDefeso: base.defeso,
      entradasCloser: base.closer,
      entradasExito: base.exito,
      entradasTotal,
      saidasCustosFixos: lan.custo_fixo,
      saidasCustosVariaveis: lan.custo_variavel,
      saidasDespesasFixas: lan.despesa_fixa,
      saidasDespesasVariaveis: lan.despesa_variavel,
      saidasFolha: base.folha,
      saidasComissoes: base.comissoes,
      saidasTotal,
      resultado: entradasTotal - saidasTotal,
    };
  }

  function somarLinhasRelatorio(
    linhas: LinhaRelatorioMensal[],
    rotulo: string,
  ): LinhaRelatorioMensal {
    const total: LinhaRelatorioMensal = {
      mes: 'total',
      rotuloMes: rotulo,
      entradasDefeso: 0,
      entradasCloser: 0,
      entradasExito: 0,
      entradasTotal: 0,
      saidasCustosFixos: 0,
      saidasCustosVariaveis: 0,
      saidasDespesasFixas: 0,
      saidasDespesasVariaveis: 0,
      saidasFolha: 0,
      saidasComissoes: 0,
      saidasTotal: 0,
      resultado: 0,
    };
    for (const l of linhas) {
      total.entradasDefeso += l.entradasDefeso;
      total.entradasCloser += l.entradasCloser;
      total.entradasExito += l.entradasExito;
      total.entradasTotal += l.entradasTotal;
      total.saidasCustosFixos += l.saidasCustosFixos;
      total.saidasCustosVariaveis += l.saidasCustosVariaveis;
      total.saidasDespesasFixas += l.saidasDespesasFixas;
      total.saidasDespesasVariaveis += l.saidasDespesasVariaveis;
      total.saidasFolha += l.saidasFolha;
      total.saidasComissoes += l.saidasComissoes;
      total.saidasTotal += l.saidasTotal;
      total.resultado += l.resultado;
    }
    return total;
  }

  function mesesDoPeriodo(
    periodo: PeriodoResultado,
    referencia: string,
  ): string[] {
    if (periodo === 'mes') return [referencia.slice(0, 7)];
    if (periodo === 'ano') {
      const ano = referencia.slice(0, 4);
      return Array.from(
        { length: 12 },
        (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`,
      );
    }
    return ultimos12Meses(mesAtual);
  }

  return {
    async obterResultado({ periodo, referencia, visao }) {
      const meses = mesesDoPeriodo(periodo, referencia);
      const unidades = UNIDADES_FINANCEIRO_SEED;

      const acumuladoPorUnidade: Record<string, LinhaRelatorioMensal> = {};
      for (const u of unidades) {
        const linhasU = meses.map((m) => calcularLinhaMesUnidade(m, u.id));
        acumuladoPorUnidade[u.id] = somarLinhasRelatorio(linhasU, u.nome);
      }

      const consolidado = somarLinhasRelatorio(
        Object.values(acumuladoPorUnidade),
        'Consolidado',
      );

      const alvo =
        visao === 'consolidado'
          ? consolidado
          : acumuladoPorUnidade[visao] ?? consolidado;

      const indicadores = calcularIndicadores({
        receita: alvo.entradasTotal,
        custosVariaveis: alvo.saidasCustosVariaveis,
        despesasVariaveis: alvo.saidasDespesasVariaveis,
        comissoes: alvo.saidasComissoes,
        custosFixos: alvo.saidasCustosFixos,
        despesasFixas: alvo.saidasDespesasFixas,
        folha: alvo.saidasFolha,
        ticketMedioCliente: TICKET_MEDIO_CLIENTE,
      });

      const ultimosMeses = ultimos12Meses(
        periodo === 'mes' ? referencia.slice(0, 7) : mesAtual,
      );
      const evolucao12Meses: PontoEvolucaoMensal[] = ultimosMeses.map((m) => {
        const unidadesFiltro =
          visao === 'consolidado'
            ? unidades
            : unidades.filter((u) => u.id === visao);
        const totalMes = somarLinhasRelatorio(
          unidadesFiltro.map((u) => calcularLinhaMesUnidade(m, u.id)),
          m,
        );
        return {
          mes: m,
          rotuloMes: formatarCompetenciaCurta(m),
          receita: totalMes.entradasTotal,
          saidas: totalMes.saidasTotal,
          resultado: totalMes.resultado,
        };
      });

      const comparativoRegioes: ComparativoRegional[] = unidades
        .filter((u) => !u.ehSede)
        .map((u) => {
          const d = acumuladoPorUnidade[u.id];
          const ind = calcularIndicadores({
            receita: d.entradasTotal,
            custosVariaveis: d.saidasCustosVariaveis,
            despesasVariaveis: d.saidasDespesasVariaveis,
            comissoes: d.saidasComissoes,
            custosFixos: d.saidasCustosFixos,
            despesasFixas: d.saidasDespesasFixas,
            folha: d.saidasFolha,
            ticketMedioCliente: TICKET_MEDIO_CLIENTE,
          });
          return {
            unidadeId: u.id,
            nome: u.nome.replace(/^Região \d+ · /, ''),
            receita: d.entradasTotal,
            saidas: d.saidasTotal,
            resultado: d.resultado,
            pontoEquilibrio: Math.round(ind.pontoEquilibrioReais),
          };
        });

      const montarLinhaDre = (
        id: string,
        rotulo: string,
        nivel: 0 | 1 | 2,
        extrator: (d: LinhaRelatorioMensal) => number,
        opcoes?: {
          destaque?: boolean;
          ehPercentual?: boolean;
          categoriaDrilldown?: CategoriaLancamento;
        },
      ): LinhaDre => {
        const valoresPorUnidade: Record<string, number> = {};
        for (const u of unidades) {
          valoresPorUnidade[u.id] = extrator(acumuladoPorUnidade[u.id]);
        }
        return {
          id,
          rotulo,
          nivel,
          destaque: opcoes?.destaque,
          ehPercentual: opcoes?.ehPercentual,
          categoriaDrilldown: opcoes?.categoriaDrilldown,
          valoresPorUnidade,
          consolidado: extrator(consolidado),
        };
      };

      const dre: LinhaDre[] = [
        montarLinhaDre('receita_bruta', 'Receita bruta', 0, (d) => d.entradasTotal, {
          destaque: true,
        }),
        montarLinhaDre('rec_defeso', 'Defeso (Cobrança)', 1, (d) => d.entradasDefeso),
        montarLinhaDre('rec_closer', 'Closer', 1, (d) => d.entradasCloser),
        montarLinhaDre('rec_exito', 'Êxito judicial / previdenciário', 1, (d) => d.entradasExito),
        montarLinhaDre(
          'custos_variaveis_tot',
          '(-) Custos e despesas variáveis',
          0,
          (d) =>
            -(
              d.saidasCustosVariaveis +
              d.saidasDespesasVariaveis +
              d.saidasComissoes
            ),
          { destaque: true },
        ),
        montarLinhaDre(
          'custo_variavel',
          'Custos variáveis',
          1,
          (d) => -d.saidasCustosVariaveis,
          { categoriaDrilldown: 'custo_variavel' },
        ),
        montarLinhaDre(
          'despesa_variavel',
          'Despesas variáveis',
          1,
          (d) => -d.saidasDespesasVariaveis,
          { categoriaDrilldown: 'despesa_variavel' },
        ),
        montarLinhaDre('comissoes', 'Comissões', 1, (d) => -d.saidasComissoes),
        montarLinhaDre(
          'margem_contribuicao',
          '(=) Margem de contribuição',
          0,
          (d) =>
            d.entradasTotal -
            (d.saidasCustosVariaveis +
              d.saidasDespesasVariaveis +
              d.saidasComissoes),
          { destaque: true },
        ),
        montarLinhaDre(
          'custos_fixos_tot',
          '(-) Custos e despesas fixas',
          0,
          (d) => -(d.saidasCustosFixos + d.saidasDespesasFixas + d.saidasFolha),
          { destaque: true },
        ),
        montarLinhaDre(
          'custo_fixo',
          'Custos fixos',
          1,
          (d) => -d.saidasCustosFixos,
          { categoriaDrilldown: 'custo_fixo' },
        ),
        montarLinhaDre(
          'despesa_fixa',
          'Despesas fixas',
          1,
          (d) => -d.saidasDespesasFixas,
          { categoriaDrilldown: 'despesa_fixa' },
        ),
        montarLinhaDre('folha', 'Folha de pagamento', 1, (d) => -d.saidasFolha),
        montarLinhaDre('resultado', '(=) Resultado líquido', 0, (d) => d.resultado, {
          destaque: true,
        }),
        montarLinhaDre(
          'margem_liquida',
          'Margem líquida (%)',
          0,
          (d) => (d.entradasTotal > 0 ? (d.resultado / d.entradasTotal) * 100 : 0),
          { ehPercentual: true },
        ),
      ];

      return {
        periodo,
        referencia,
        visao,
        unidades,
        indicadores,
        evolucao12Meses,
        comparativoRegioes,
        dre,
      };
    },

    async listarLancamentos(filtros) {
      let lista = [...lancamentos];
      if (filtros.mes) {
        lista = lista.filter((l) => l.competencia === filtros.mes);
      }
      if (filtros.regiao) {
        lista = lista.filter((l) => l.unidadeId === filtros.regiao);
      }
      if (filtros.categoria) {
        lista = lista.filter((l) => l.categoria === filtros.categoria);
      }
      const q = (filtros.busca ?? '').trim().toLocaleLowerCase('pt-BR');
      if (q) {
        lista = lista.filter(
          (l) =>
            l.descricao.toLocaleLowerCase('pt-BR').includes(q) ||
            l.subcategoriaRotulo.toLocaleLowerCase('pt-BR').includes(q) ||
            l.unidadeNome.toLocaleLowerCase('pt-BR').includes(q),
        );
      }
      return lista.sort((a, b) =>
        b.competencia !== a.competencia
          ? b.competencia.localeCompare(a.competencia)
          : a.descricao.localeCompare(b.descricao, 'pt-BR'),
      );
    },

    async criarLancamento(payload) {
      seq += 1;
      const novo: LancamentoFinanceiro = {
        id: `lan-${seq}`,
        competencia: payload.competencia,
        unidadeId: payload.unidadeId,
        unidadeNome: nomeUnidade(payload.unidadeId),
        categoria: payload.categoria,
        subcategoriaId: payload.subcategoriaId,
        subcategoriaRotulo: rotuloSubcategoria(payload.subcategoriaId),
        descricao: payload.descricao.trim(),
        valor: payload.valor,
        recorrente: payload.recorrente,
        observacao: payload.observacao.trim(),
      };
      lancamentos.unshift(novo);
      sincronizarEmUso();
      return structuredClone(novo);
    },

    async atualizarLancamento(id, payload) {
      const idx = lancamentos.findIndex((l) => l.id === id);
      if (idx === -1) {
        throw new ErroApi(404, 'NAO_ENCONTRADO', 'Lançamento não encontrado.');
      }
      const atualizado: LancamentoFinanceiro = {
        id,
        competencia: payload.competencia,
        unidadeId: payload.unidadeId,
        unidadeNome: nomeUnidade(payload.unidadeId),
        categoria: payload.categoria,
        subcategoriaId: payload.subcategoriaId,
        subcategoriaRotulo: rotuloSubcategoria(payload.subcategoriaId),
        descricao: payload.descricao.trim(),
        valor: payload.valor,
        recorrente: payload.recorrente,
        observacao: payload.observacao.trim(),
      };
      lancamentos[idx] = atualizado;
      sincronizarEmUso();
      return structuredClone(atualizado);
    },

    async removerLancamento(id) {
      lancamentos = lancamentos.filter((l) => l.id !== id);
      sincronizarEmUso();
    },

    async simularCopiaFixos(mesDestino) {
      const mesOrigem = mesAnteriorIso(mesDestino);
      const candidatos = lancamentos.filter(
        (l) => l.competencia === mesOrigem && l.recorrente,
      );
      const total = candidatos.reduce((s, l) => s + l.valor, 0);
      return {
        mesOrigem,
        mesDestino,
        quantidade: candidatos.length,
        total,
      };
    },

    async copiarFixosMesAnterior(mesDestino) {
      const mesOrigem = mesAnteriorIso(mesDestino);
      const candidatos = lancamentos.filter(
        (l) => l.competencia === mesOrigem && l.recorrente,
      );
      let total = 0;
      for (const c of candidatos) {
        seq += 1;
        total += c.valor;
        lancamentos.unshift({
          ...c,
          id: `lan-${seq}`,
          competencia: mesDestino,
        });
      }
      sincronizarEmUso();
      return {
        mesOrigem,
        mesDestino,
        quantidade: candidatos.length,
        total,
      };
    },

    async importarLancamentos(itens) {
      for (const payload of itens) {
        seq += 1;
        lancamentos.unshift({
          id: `lan-${seq}`,
          competencia: payload.competencia,
          unidadeId: payload.unidadeId,
          unidadeNome: nomeUnidade(payload.unidadeId),
          categoria: payload.categoria,
          subcategoriaId: payload.subcategoriaId,
          subcategoriaRotulo: rotuloSubcategoria(payload.subcategoriaId),
          descricao: payload.descricao.trim(),
          valor: payload.valor,
          recorrente: payload.recorrente,
          observacao: payload.observacao.trim(),
        });
      }
      sincronizarEmUso();
      return { importados: itens.length };
    },

    async obterRelatorioAnual(ano) {
      const meses = Array.from(
        { length: 12 },
        (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`,
      );

      const blocosUnidades: BlocoRelatorioUnidade[] =
        UNIDADES_FINANCEIRO_SEED.map((u) => {
          const linhas = meses.map((m) => calcularLinhaMesUnidade(m, u.id));
          return {
            id: u.id,
            nome: u.nome,
            linhas,
            totalAnual: somarLinhasRelatorio(linhas, 'Total do ano'),
          };
        });

      const linhasConsolidado = meses.map((m, idx) => ({
        ...somarLinhasRelatorio(
          blocosUnidades.map((b) => b.linhas[idx]),
          formatarCompetenciaCurta(m),
        ),
        mes: m,
      }));
      const blocoConsolidado: BlocoRelatorioUnidade = {
        id: 'consolidado',
        nome: 'Consolidado',
        linhas: linhasConsolidado,
        totalAnual: somarLinhasRelatorio(linhasConsolidado, 'Total do ano'),
      };

      const sede = blocosUnidades.find((b) => b.id === 'sede')!;
      const regioes = blocosUnidades.filter((b) => b.id !== 'sede');

      return {
        ano,
        blocos: [blocoConsolidado, sede, ...regioes],
      };
    },

    async listarRepasses(aba) {
      const aguardando = repasses.filter((r) => !r.recebido);
      const recebidos = repasses.filter((r) => r.recebido);
      return {
        contagem: {
          aguardando: aguardando.length,
          recebidos: recebidos.length,
        },
        itens: structuredClone(aba === 'aguardando' ? aguardando : recebidos),
      };
    },

    async receberRepasse(id, observacaoFinanceiro) {
      const item = repasses.find((r) => r.id === id);
      if (!item) {
        throw new ErroApi(404, 'NAO_ENCONTRADO', 'Repasse não encontrado.');
      }
      item.recebido = true;
      item.recebidoEm = hojeIso;
      item.observacaoFinanceiro = observacaoFinanceiro.trim();
    },

    async obterConfiguracao() {
      sincronizarEmUso();
      return structuredClone(config);
    },

    async salvarConfiguracao(novaCfg) {
      const erros: Record<string, string> = {};
      novaCfg.subcategorias.forEach((s, i) => {
        if (!s.rotulo.trim()) {
          erros[`subcategorias.${i}.rotulo`] = 'Informe o nome.';
        }
      });
      if (Object.keys(erros).length > 0) {
        throw new ErroApi(422, 'VALIDACAO', 'Verifique os campos destacados.', {
          erro: { campos: erros },
        });
      }
      config = {
        subcategorias: novaCfg.subcategorias.map((s) => {
          seq += 1;
          return {
            ...s,
            id: s.id || slugify(s.rotulo) || `sub_${seq}`,
            rotulo: s.rotulo.trim(),
          };
        }),
      };
      const mapa = new Map(config.subcategorias.map((s) => [s.id, s.rotulo]));
      lancamentos = lancamentos.map((l) => ({
        ...l,
        subcategoriaRotulo: mapa.get(l.subcategoriaId) ?? l.subcategoriaRotulo,
      }));
      sincronizarEmUso();
      return structuredClone(config);
    },
  };
}

/**
 * Troque para `servicoFinanceiroHttp` quando os endpoints do Financeiro forem publicados.
 * No modo demonstração já usa a API (respondida pelo servidor de demonstração).
 */
export const servicoFinanceiroApi: ServicoFinanceiro = demonstracaoGuardada()
  ? servicoFinanceiroHttp
  : criarServicoFinanceiroMock();
