import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calcularParcelasHonorario,
  extrairQuantidadesParcelasAtivas,
  formatarLinhaPreviaHonorario,
  formatarValorPreviaHonorario,
} from './codigosDefeso';

describe('calcularParcelasHonorario', () => {
  it('Metade com cobrança dividida entre parcelas repete o valor em cada parcela', () => {
    const parcelas = calcularParcelasHonorario('metade', 690, 'dividir', 4);
    assert.deepEqual(parcelas, [690, 690, 690, 690]);
    assert.equal(formatarLinhaPreviaHonorario(parcelas), '690 · 690 · 690 · 690');
  });

  it('Metade com cobrança na 1ª parcela concentra o total na primeira e zera as demais', () => {
    const parcelas = calcularParcelasHonorario('metade', 690, 'primeira', 4);
    assert.deepEqual(parcelas, [2760, 0, 0, 0]);
    assert.equal(formatarLinhaPreviaHonorario(parcelas), '2.760 · 0 · 0 · 0');
  });

  it('Aditivo/Manutenção na 1ª parcela cobra o valor do ciclo inteiro na primeira parcela', () => {
    const parcelas = calcularParcelasHonorario('manutencao', 600, 'primeira', 4);
    assert.deepEqual(parcelas, [600, 0, 0, 0]);
    assert.equal(formatarLinhaPreviaHonorario(parcelas), '600 · 0 · 0 · 0');
  });

  it('Aditivo/Manutenção dividido igualmente quando o valor é divisível', () => {
    const parcelas = calcularParcelasHonorario('manutencao', 600, 'dividir', 4);
    assert.deepEqual(parcelas, [150, 150, 150, 150]);
    assert.equal(formatarLinhaPreviaHonorario(parcelas), '150 · 150 · 150 · 150');
  });

  it('Aditivo/Manutenção dividido com resto de centavos (600 por 7) joga os centavos que sobram na última parcela', () => {
    const parcelas = calcularParcelasHonorario('manutencao', 600, 'dividir', 7);
    assert.deepEqual(parcelas, [85.71, 85.71, 85.71, 85.71, 85.71, 85.71, 85.74]);
    const somaCentavos = parcelas.reduce((acc, v) => acc + Math.round(v * 100), 0);
    assert.equal(somaCentavos, 60000);
    assert.equal(
      formatarLinhaPreviaHonorario(parcelas),
      '85,71 · 85,71 · 85,71 · 85,71 · 85,71 · 85,71 · 85,74',
    );
  });

  it('retorna lista vazia para valor inválido ou menos de uma parcela', () => {
    assert.deepEqual(calcularParcelasHonorario('metade', 0, 'dividir', 4), []);
    assert.deepEqual(calcularParcelasHonorario('manutencao', -10, 'dividir', 4), []);
    assert.deepEqual(calcularParcelasHonorario('metade', 690, 'dividir', 0), []);
    assert.deepEqual(calcularParcelasHonorario('metade', Number.NaN, 'dividir', 4), []);
  });
});

describe('formatarValorPreviaHonorario', () => {
  it('omite centavos quando o valor é inteiro e exibe duas casas quando fracionário', () => {
    assert.equal(formatarValorPreviaHonorario(0), '0');
    assert.equal(formatarValorPreviaHonorario(690), '690');
    assert.equal(formatarValorPreviaHonorario(2760), '2.760');
    assert.equal(formatarValorPreviaHonorario(85.71), '85,71');
    assert.equal(formatarValorPreviaHonorario(120.5), '120,50');
  });
});

describe('extrairQuantidadesParcelasAtivas', () => {
  it('considera apenas portarias ativas, remove duplicatas e ordena em ordem crescente', () => {
    const resultado = extrairQuantidadesParcelasAtivas([
      { ativa: true, parcelas: 5 },
      { ativa: false, parcelas: 6 },
      { ativa: true, parcelas: '4' },
      { ativa: true, parcelas: '5' },
      { ativa: true, parcelas: '0' },
      { ativa: true, parcelas: '' },
    ]);
    assert.deepEqual(resultado, [4, 5]);
  });
});
