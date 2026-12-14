import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularSituacaoPrazo,
  gerarTextoPosicaoMensal,
  mascararCnj,
  validarCnjOpcional,
} from './codigosJudicial';

test('mascararCnj formata 20 dígitos no padrão CNJ e validarCnjOpcional valida', () => {
  assert.equal(mascararCnj('10045123420254013902'), '1004512-34.2025.4.01.3902');
  assert.equal(validarCnjOpcional(''), null);
  assert.equal(validarCnjOpcional('1004512-34.2025.4.01.3902'), null);
  assert.ok(validarCnjOpcional('12345'));
});

test('calcularSituacaoPrazo classifica atrasado, hoje, em 7 dias, agendado e cumprido', () => {
  const hoje = '2026-05-10';
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-09', cumprido: false }, hoje), 'atrasado');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-10', cumprido: false }, hoje), 'hoje');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-17', cumprido: false }, hoje), 'em_7_dias');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-18', cumprido: false }, hoje), 'agendado');
  assert.equal(calcularSituacaoPrazo({ data: '2026-05-01', cumprido: true }, hoje), 'cumprido');
});

test('gerarTextoPosicaoMensal inclui primeiro nome, número, fase, andamentos e próximo passo', () => {
  const texto = gerarTextoPosicaoMensal({
    processoId: 'p1',
    clienteId: 'c1',
    clienteNome: 'MARIA DA CONCEIÇÃO SILVA',
    clienteCpf: '12345678901',
    numero: '1004512-34.2025.4.01.3902',
    tipoAcaoRotulo: 'Aposentadoria por idade rural',
    faseRotulo: 'Audiência agendada',
    andamentosRecentes: [
      { data: '2026-05-01', texto: 'Rol protocolado.' },
    ],
    proximoPasso: 'Audiência em 15/05/2026',
    enviada: false,
    meio: null,
    enviadaEm: null,
  });

  assert.match(texto, /Olá, Maria!/);
  assert.match(texto, /1004512-34\.2025\.4\.01\.3902/);
  assert.match(texto, /Audiência agendada/);
  assert.match(texto, /Rol protocolado/);
  assert.match(texto, /Próximo passo: Audiência em 15\/05\/2026/);
});
