import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularIdade,
  checklistCompleto,
  consultarCepMock,
  formatarPastaCliente,
  gerarCpfValido,
  obterPendenciasCliente,
  validarCpf,
  validarDadosCliente,
} from './regrasClientes';

test('validarCpf valida digitos verificadores e rejeita sequencias repetidas', () => {
  const gerado = gerarCpfValido(1);
  assert.equal(validarCpf(gerado), true);
  assert.equal(validarCpf(gerado.replace(/\D/g, '')), true);
  assert.equal(validarCpf('111.111.111-11'), false);
  assert.equal(validarCpf('123.456.789-00'), false);
  assert.equal(validarCpf('12345'), false);
});

test('validarDadosCliente bloqueia conta gov.br Bronze e CPF duplicado', () => {
  const cpfValido = gerarCpfValido(7);
  const errosBronze = validarDadosCliente({
    cpf: cpfValido,
    nome: 'Maria das Dores',
    telefone: '(91) 98888-7766',
    regiaoId: 'regiao-8',
    senhaGovNivel: 'bronze',
  });
  assert.ok(errosBronze.senhaGovNivel);
  assert.equal(errosBronze.cpf, undefined);

  const errosDuplicado = validarDadosCliente(
    {
      cpf: cpfValido,
      nome: 'Maria das Dores',
      telefone: '(91) 98888-7766',
      regiaoId: 'regiao-8',
      senhaGovNivel: 'ouro',
    },
    { cpfDuplicado: true },
  );
  assert.ok(errosDuplicado.cpf);
});

test('checklistCompleto exige todos os itens marcados', () => {
  assert.equal(checklistCompleto([]), false);
  assert.equal(
    checklistCompleto([
      { id: '1', rotulo: 'RG', marcado: true },
      { id: '2', rotulo: 'Contrato', marcado: false },
    ]),
    false,
  );
  assert.equal(
    checklistCompleto([
      { id: '1', rotulo: 'RG', marcado: true },
      { id: '2', rotulo: 'Contrato', marcado: true },
    ]),
    true,
  );
});

test('formatarPastaCliente normaliza acentos e usa apenas digitos do CPF', () => {
  const pasta = formatarPastaCliente('José Antônio da Conceição', '123.456.789-01');
  assert.equal(pasta, 'CLIENTES\\JOSE ANTONIO DA CONCEICAO - 12345678901');
});

test('obterPendenciasCliente identifica sem senha gov, conta bronze e saldo devedor', () => {
  assert.deepEqual(obterPendenciasCliente({ senhaGov: undefined }, 0), [
    'sem_senha_gov',
  ]);
  assert.deepEqual(
    obterPendenciasCliente(
      { senhaGov: { definida: true, nivel: 'bronze', situacao: 'conta_bronze' } },
      450,
    ),
    ['conta_bronze', 'saldo_devedor'],
  );
  assert.deepEqual(
    obterPendenciasCliente(
      { senhaGov: { definida: true, nivel: 'ouro', situacao: 'aprovado' } },
      0,
    ),
    [],
  );
});

test('calcularIdade e consultarCepMock retornam valores coerentes', () => {
  assert.equal(calcularIdade('1980-05-15', new Date('2026-12-11T12:00:00')), 46);
  assert.equal(calcularIdade('1980-12-20', new Date('2026-12-11T12:00:00')), 45);
  const cep = consultarCepMock('68600-000');
  assert.equal(cep?.cidade, 'Bragança');
  assert.equal(cep?.uf, 'PA');
});
