import assert from 'node:assert/strict';
import test from 'node:test';
import { notificacaoVencida, pendenciasPreparacao } from './codigosDefeso';
import { mapearServicoDefeso, parametrosCiclo } from './servicoDefesoApi';

test('mapeia o cliente do ciclo e esconde o que não veio', () => {
  const s = mapearServicoDefeso({
    id: 's1',
    cliente_id: 'c1',
    nome: 'MARIA',
    cpf: '12345678900',
    regiao_codigo: 8,
    situacao: 'notificado',
    tom: 'alerta',
    tipo_cliente: 'metade',
    notificado_em: '2026-08-01',
    prazo_notificacao: '2026-11-29',
    exigencia: 'CNIS',
    deve: true,
    saldo: '450.00',
  });
  assert.equal(s.situacao, 'notificado');
  assert.equal(s.tipoCliente, 'metade');
  assert.equal(s.saldo, 450);
  assert.equal(mapearServicoDefeso({ id: 'x', cliente_id: 'c', nome: 'A', cpf: '1', situacao: 'outra', saldo: null }).situacao, 'em_preparacao');
});

test('filtros viram parâmetros só quando têm valor', () => {
  assert.equal(parametrosCiclo({ ciclo: '2028' }).toString(), 'ciclo=2028');
  assert.equal(
    parametrosCiclo({ ciclo: '2028', situacao: 'notificado', vencidos: true, busca: ' 123 ', pagina: 2 }).toString(),
    'ciclo=2028&situacao=notificado&vencidos=1&busca=123&pagina=2',
  );
});

test('prazo da notificação e pendências da preparação', () => {
  const hoje = new Date(2026, 11, 12);
  assert.equal(notificacaoVencida('2026-12-11', hoje), true);
  assert.equal(notificacaoVencida('2026-12-12', hoje), false);
  assert.deepEqual(pendenciasPreparacao({ situacao: 'em_preparacao', reap: true, gps: false }), ['GPS']);
  assert.deepEqual(pendenciasPreparacao({ situacao: 'preparado', reap: false, gps: false }), []);
});

test('portaria: fim antes do início atravessa o ano e vira biênio; DD/MM se corrige', async () => {
  const { periodoDoAno, portariaBienio, normalizarDiaMes, rotuloPortaria } = await import('./codigosDefeso');
  assert.equal(portariaBienio({ inicio: '01/11', fim: '28/02' }), true);
  assert.equal(portariaBienio({ inicio: '01/02', fim: '30/06' }), false);
  assert.equal(periodoDoAno({ inicio: '01/11', fim: '28/02' }, 2028), '2028-2029');
  assert.equal(periodoDoAno({ inicio: '01/02', fim: '30/06' }, 2028), '2028');
  assert.equal(normalizarDiaMes('1/2'), '01/02');
  assert.equal(normalizarDiaMes('3102'), null);
  assert.equal(normalizarDiaMes('2902'), '29/02');
  assert.equal(rotuloPortaria({ numero: '048', agua: 'doce' }), '048 - Água Doce');
});

test('RGP: ativo e em rascunho pedem tipo e data; os outros só a situação', async () => {
  const { faltasRgp, corpoRgp } = await import('./codigosDefeso');
  assert.deepEqual(faltasRgp({ situacao: '', tipo: '', data: '' }), { 'rgp.situacao': 'Escolha a situação do RGP.' });
  assert.deepEqual(faltasRgp({ situacao: 'rascunho', tipo: '', data: '' }), {
    'rgp.tipo': 'Escolha o tipo.',
    'rgp.data': 'Informe a data da solicitação.',
  });
  assert.deepEqual(faltasRgp({ situacao: 'cancelado', tipo: '', data: '' }), {});
  assert.deepEqual(corpoRgp({ situacao: 'suspenso', tipo: 'inicial', data: '2020-01-01' }), { situacao: 'suspenso' });
  assert.deepEqual(corpoRgp({ situacao: 'ativo', tipo: 'inicial', data: '2020-01-01' }), { situacao: 'ativo', tipo: 'inicial', data: '2020-01-01' });
});
