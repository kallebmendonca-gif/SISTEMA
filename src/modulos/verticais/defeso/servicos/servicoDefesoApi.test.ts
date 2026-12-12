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
