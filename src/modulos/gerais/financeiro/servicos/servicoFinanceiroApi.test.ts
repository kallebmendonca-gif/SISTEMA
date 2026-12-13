import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularIndicadores,
  formatarReais,
  gerarCsvDre,
  gerarCsvLancamentos,
  gerarModeloCsvLancamentos,
  mesAnteriorIso,
  parsearCsvLancamentos,
} from './codigosFinanceiro';
import { criarServicoFinanceiroMock } from './servicoFinanceiroApi';

test('calcularIndicadores calcula resultado, margens e ponto de equilíbrio corretamente', () => {
  const ind = calcularIndicadores({
    receita: 100000,
    custosVariaveis: 10000,
    despesasVariaveis: 5000,
    comissoes: 5000,
    custosFixos: 15000,
    despesasFixas: 10000,
    folha: 25000,
    ticketMedioCliente: 500,
  });

  assert.equal(ind.saidas, 70000);
  assert.equal(ind.resultado, 30000);
  assert.equal(ind.margemLiquidaPct, 30);
  assert.equal(ind.margemContribuicao, 80000);
  assert.equal(ind.pontoEquilibrioReais, 62500);
  assert.equal(ind.pontoEquilibrioClientes, 125);
  assert.equal(ind.margemSegurancaPct, 37.5);
});

test('mesAnteriorIso volta corretamente inclusive na virada de ano', () => {
  assert.equal(mesAnteriorIso('2026-01'), '2025-12');
  assert.equal(mesAnteriorIso('2026-05'), '2026-04');
});

test('parsearCsvLancamentos lê modelo CSV gerado e rejeita linhas inválidas', () => {
  const modelo = gerarModeloCsvLancamentos();
  const res = parsearCsvLancamentos(modelo, {
    custo_fixo: 'aluguel',
    custo_variavel: 'combustivel',
    despesa_fixa: 'contabilidade',
    despesa_variavel: 'impostos',
  });
  assert.equal(res.erros.length, 0);
  assert.equal(res.validos.length, 1);
  assert.equal(res.validos[0].valor, 3200);
  assert.equal(res.validos[0].recorrente, true);

  const invalido = parsearCsvLancamentos(
    'competencia;unidade;categoria;subcategoria;descricao;valor;recorrente;observacao\n2026;sede;errada;x;;-5;nao;',
    {
      custo_fixo: 'aluguel',
      custo_variavel: 'combustivel',
      despesa_fixa: 'contabilidade',
      despesa_variavel: 'impostos',
    },
  );
  assert.equal(invalido.validos.length, 0);
  assert.ok(invalido.erros.length > 0);
});

test('mock Financeiro entrega 12 meses com 1 mês negativo, lançamentos, cópia de fixos, relatório e repasses', async () => {
  const svc = criarServicoFinanceiroMock('2026-05-10');

  const res = await svc.obterResultado({
    periodo: 'mes',
    referencia: '2026-05',
    visao: 'consolidado',
  });
  assert.equal(res.evolucao12Meses.length, 12);
  assert.ok(res.evolucao12Meses.some((p) => p.resultado < 0));
  assert.equal(res.comparativoRegioes.length, 3);
  assert.ok(res.dre.some((l) => l.categoriaDrilldown === 'custo_fixo'));

  const csvDre = gerarCsvDre(res.dre, res.unidades);
  assert.ok(csvDre.startsWith('\uFEFF'));

  const todosLanc = await svc.listarLancamentos({});
  assert.ok(todosLanc.length >= 30);
  assert.ok(gerarCsvLancamentos(todosLanc).includes(';'));

  // Copiar fixos do mês anterior para mês futuro
  const sim = await svc.simularCopiaFixos('2026-06');
  assert.ok(sim.quantidade > 0);
  assert.ok(sim.total > 0);
  const copiados = await svc.copiarFixosMesAnterior('2026-06');
  assert.equal(copiados.quantidade, sim.quantidade);
  const junho = await svc.listarLancamentos({ mes: '2026-06' });
  assert.equal(junho.length, sim.quantidade);

  // Relatório anual tem Consolidado + Sede + 3 regiões com 12 meses únicos
  const rel = await svc.obterRelatorioAnual('2026');
  assert.equal(rel.blocos.length, 5);
  assert.equal(rel.blocos[0].id, 'consolidado');
  assert.equal(rel.blocos[0].linhas.length, 12);
  assert.equal(new Set(rel.blocos[0].linhas.map((l) => l.mes)).size, 12);
  assert.ok(!formatarReais(-0).includes('-'));

  // Repasses: receber move de aguardando para recebidos
  const repAntes = await svc.listarRepasses('aguardando');
  const primeiro = repAntes.itens[0];
  await svc.receberRepasse(primeiro.id, 'Conciliado.');
  const repDepois = await svc.listarRepasses('aguardando');
  assert.equal(repDepois.contagem.aguardando, repAntes.contagem.aguardando - 1);
  assert.equal(repDepois.contagem.recebidos, repAntes.contagem.recebidos + 1);
});
