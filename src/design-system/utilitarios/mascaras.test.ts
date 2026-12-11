import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatarDataBr,
  mascararCpf,
  mascararMoedaBrl,
  mascararTelefone,
} from './mascaras';

test('mascararCpf aplica pontuacao corretamente e limita a 11 digitos', () => {
  assert.equal(mascararCpf('12345678901'), '123.456.789-01');
  assert.equal(mascararCpf('12345678901999'), '123.456.789-01');
  assert.equal(mascararCpf('12345'), '123.45');
});

test('mascararTelefone formata fixo (10) e celular (11)', () => {
  assert.equal(mascararTelefone('9132245566'), '(91) 3224-5566');
  assert.equal(mascararTelefone('91988776655'), '(91) 98877-6655');
  assert.equal(mascararTelefone(''), '');
});

test('mascararMoedaBrl formata centavos em BRL', () => {
  const resultado = mascararMoedaBrl('152500');
  assert.match(resultado, /R\$\s?1\.525,00/);
  assert.equal(mascararMoedaBrl(''), '');
});

test('formatarDataBr converte ISO para DD/MM/AAAA', () => {
  assert.equal(formatarDataBr('2026-03-15'), '15/03/2026');
  assert.equal(formatarDataBr(''), '—');
});
