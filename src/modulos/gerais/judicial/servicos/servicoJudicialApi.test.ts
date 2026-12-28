import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularSituacaoPrazo,
  gerarTextoPosicaoMensal,
  limparTextoNotificacao,
  previaNotificacao,
  mascararCnj,
  validarCnjOpcional,
} from './codigosJudicial';

test('mascararCnj formata 20 dígitos no padrão CNJ e validarCnjOpcional valida', () => {
  assert.equal(mascararCnj('10045129820254013902'), '1004512-98.2025.4.01.3902');
  assert.equal(validarCnjOpcional(''), null);
  assert.equal(validarCnjOpcional('1004512-98.2025.4.01.3902'), null);
  assert.ok(validarCnjOpcional('12345'));
  assert.equal(validarCnjOpcional('1004512-97.2025.4.01.3902'), 'Número CNJ inválido.');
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
    numero: '1004512-98.2025.4.01.3902',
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
  assert.match(texto, /1004512-98\.2025\.4\.01\.3902/);
  assert.match(texto, /Audiência agendada/);
  assert.match(texto, /Rol protocolado/);
  assert.match(texto, /Próximo passo: Audiência em 15\/05\/2026/);
});

test('feriado: DD/MM todo ano e DD/MM/AAAA uma vez, ida e volta', async () => {
  const { feriadoDaTela, feriadoParaTela, mascararFeriado } = await import('./codigosJudicial');
  assert.equal(feriadoDaTela('10/03'), '03-10');
  assert.equal(feriadoDaTela('10/03/2027'), '2027-03-10');
  assert.equal(feriadoParaTela('03-10'), '10/03');
  assert.equal(feriadoParaTela('2027-03-10'), '10/03/2027');
  assert.equal(mascararFeriado('10032027'), '10/03/2027');
});

test('limparTextoNotificacao tira o nome do campo que veio no lugar do valor e preserva o resto', () => {
  assert.equal(limparTextoNotificacao('Certidão: tipo_de_documento'), 'Certidão');
  assert.equal(limparTextoNotificacao('Petição (outras): tipo_de_peticao'), 'Petição (outras)');
  assert.equal(limparTextoNotificacao('PROCESSO: 1001755 CLASSE: cumprimento'), 'PROCESSO: 1001755 CLASSE: cumprimento');
});

test('previaNotificacao corta só o que tem link para ler inteiro', () => {
  const texto = 'palavra '.repeat(200).trim();
  const previa = previaNotificacao({ texto, link: 'https://tribunal' });
  assert.ok(previa.length <= 501 && previa.endsWith('palavra…'));
  assert.equal(previaNotificacao({ texto, link: null }), texto);
});
