import assert from 'node:assert/strict';
import test from 'node:test';
import { diasAtePrazo, notificacaoVencida, pendenciasPreparacao } from './codigosDefeso';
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
  });
  assert.equal(s.situacao, 'notificado');
  assert.equal(s.tipoCliente, 'metade');
  assert.equal(mapearServicoDefeso({ id: 'x', cliente_id: 'c', nome: 'A', cpf: '1', situacao: 'outra' }).situacao, 'em_preparacao');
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
  assert.equal(diasAtePrazo('2026-12-12', hoje), 0);
  assert.equal(diasAtePrazo('2026-12-11', hoje), -1);
  assert.equal(diasAtePrazo('2027-01-01', new Date(2026, 11, 12, 23, 59)), 20);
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

test('RGP: toda situação com registro pede tipo e data de 1º registro; sem registro, só a situação', async () => {
  const { faltasRgp, corpoRgp } = await import('./codigosDefeso');
  assert.deepEqual(faltasRgp({ situacao: '', tipo: '', data: '' }), { 'rgp.situacao': 'Escolha a situação do RGP.' });
  assert.deepEqual(faltasRgp({ situacao: 'rascunho', tipo: '', data: '' }), {
    'rgp.tipo': 'Escolha o tipo.',
    'rgp.data': 'Informe a data de 1º registro.',
  });
  assert.deepEqual(faltasRgp({ situacao: 'cancelado', tipo: '', data: '' }), {
    'rgp.tipo': 'Escolha o tipo.',
    'rgp.data': 'Informe a data de 1º registro.',
  });
  assert.deepEqual(faltasRgp({ situacao: 'sem_registro', tipo: '', data: '' }), {});
  assert.deepEqual(corpoRgp({ situacao: 'sem_registro', tipo: 'inicial', data: '2020-01-01' }), { situacao: 'sem_registro' });
  assert.deepEqual(corpoRgp({ situacao: 'ativo', tipo: 'inicial', data: '2020-01-01' }), { situacao: 'ativo', tipo: 'inicial', data: '2020-01-01' });
});

test('tratamento: parâmetros de filtro, mapeamento de item e ordenação do mais antigo ao mais novo', async () => {
  const { parametrosTratamento, mapearItemTratamento, mapearRequerimento } = await import('./servicoDefesoApi');
  const { ordenarTratamentoMaisAntigo, calcularDiasDesde, formatarDiasTratamento } = await import('./codigosDefeso');

  assert.equal(parametrosTratamento({ ciclo: '2026' }).toString(), 'ciclo=2026');
  assert.equal(
    parametrosTratamento({
      ciclo: '2026',
      busca: ' Maria ',
      setor: 'judicial',
      rgp: 'cancelado',
      regiaoId: 'reg-1',
      pagina: 2,
    }).toString(),
    'ciclo=2026&busca=Maria&setor=judicial&rgp=cancelado&regiao=reg-1&pagina=2',
  );

  const itemA = mapearItemTratamento({
    servico_id: 'srv-1',
    cliente_id: 'cli-1',
    nome: 'MARIA SILVA',
    cpf: '12345678901',
    regiao: { id: 'reg-1', nome: 'Região 1' },
    localidade: 'VILA NOVA',
    ciclo: '2026',
    rgp: { situacao: 'rascunho', tipo: 'inicial', data: '2026-01-15' },
    setor: 'sucesso_cliente',
    desde: '2026-02-10',
    dias: 35,
  });
  const itemB = mapearItemTratamento({
    servico_id: 'srv-2',
    cliente_id: 'cli-2',
    nome: 'JOSE SANTOS',
    cpf: '98765432100',
    regiao: { id: 'reg-2', nome: 'Região 2' },
    localidade: null,
    ciclo: '2026',
    rgp: { situacao: 'cancelado', tipo: null, data: null },
    setor: 'judicial',
    desde: '2026-01-20',
    dias: 55,
  });

  assert.equal(itemA.servicoId, 'srv-1');
  assert.equal(itemA.rgp.situacao, 'rascunho');
  assert.equal(itemA.setor, 'sucesso_cliente');
  assert.equal(itemA.dias, 35);

  const ordenados = ordenarTratamentoMaisAntigo([itemA, itemB]);
  assert.deepEqual(
    ordenados.map((i) => i.servicoId),
    ['srv-2', 'srv-1'],
  );

  assert.equal(calcularDiasDesde('2026-03-01', new Date(2026, 2, 31)), 30);
  assert.equal(formatarDiasTratamento(1), '1 dia');
  assert.equal(formatarDiasTratamento(32), '32 dias');

  const req = mapearRequerimento({
    id: 'srv-1',
    cliente_id: 'cli-1',
    nome: 'MARIA SILVA',
    cpf: '12345678901',
    ciclo: '2026',
    situacao: 'em_preparacao',
    rgp_situacao: 'rascunho',
    rgp_tipo: 'inicial',
    rgp_data: '2026-01-15',
    rgp_numero: 'PA001234',
    tratamento: {
      setor: 'sucesso_cliente',
      desde: '2026-02-10',
      observacao: 'AGUARDANDO PROTOCOLO',
    },
    pode_editar: true,
  });
  assert.equal(req.rgpNumero, 'PA001234');
  assert.deepEqual(req.tratamento, {
    setor: 'sucesso_cliente',
    desde: '2026-02-10',
    observacao: 'AGUARDANDO PROTOCOLO',
  });
  assert.equal(req.podeEditarServidor, true);
});

test('Pesqbrasil: validação, corpo de salvar RGP, normalização de erros e histórico filtrado', async () => {
  const {
    validarFormularioRgpTratamento,
    montarCorpoSalvarRgp,
    normalizarErrosSalvarRgp,
    filtrarHistoricoTratamento,
    descreverEventoTratamento,
  } = await import('./codigosDefeso');

  assert.deepEqual(
    validarFormularioRgpTratamento({
      rgp: { situacao: 'ativo', tipo: 'recadastramento', data: '2025-05-01' },
      numero: 'PA999',
      observacao: 'x'.repeat(501),
    }),
    { observacao: 'Máximo de 500 caracteres.' },
  );

  assert.deepEqual(
    montarCorpoSalvarRgp({
      rgp: { situacao: 'cancelado', tipo: 'inicial', data: '2025-01-01' },
      numero: '  ',
      observacao: '  RGP CANCELADO NO SISTEMA  ',
    }),
    {
      situacao: 'cancelado',
      tipo: 'inicial',
      data: '2025-01-01',
      numero: null,
      observacao: 'RGP CANCELADO NO SISTEMA',
    },
  );

  assert.deepEqual(
    montarCorpoSalvarRgp({
      rgp: { situacao: 'ativo', tipo: 'protocolo', data: '2025-04-10' },
      numero: ' PA12345 ',
      observacao: '',
    }),
    {
      situacao: 'ativo',
      tipo: 'protocolo',
      data: '2025-04-10',
      numero: 'PA12345',
      observacao: null,
    },
  );

  assert.deepEqual(
    normalizarErrosSalvarRgp({
      'rgp.situacao': 'Inválido',
      data: 'Data futura',
      numero: 'Muito longo',
      observacao: 'Limite excedido',
    }),
    {
      'rgp.situacao': 'Inválido',
      'rgp.data': 'Data futura',
      numero: 'Muito longo',
      observacao: 'Limite excedido',
    },
  );

  const eventos: import('../tipos').EventoRequerimento[] = [
    { id: '1', acao: 'abrir', dados: null, em: '2026-01-01T10:00:00Z', autor: 'ANA' },
    {
      id: '2',
      acao: 'editar_rgp',
      dados: { rgp_situacao: { de: 'rascunho', para: 'cancelado' } },
      em: '2026-02-01T11:00:00Z',
      autor: 'JOÃO',
    },
    {
      id: '3',
      acao: 'encaminhar',
      dados: { setor: { de: 'sucesso_cliente', para: 'judicial' } },
      em: '2026-02-01T11:00:01Z',
      autor: 'JOÃO',
    },
    { id: '4', acao: 'editar_requerimento', dados: null, em: '2026-02-02T10:00:00Z', autor: 'ANA' },
  ];
  const filtrados = filtrarHistoricoTratamento(eventos);
  assert.deepEqual(
    filtrados.map((e) => e.id),
    ['2', '3'],
  );
  assert.deepEqual(descreverEventoTratamento(filtrados[0]), {
    titulo: 'RGP alterado',
    descricao: 'Situação do RGP: Em rascunho → Cancelado',
  });
  assert.deepEqual(descreverEventoTratamento(filtrados[1]), {
    titulo: 'Encaminhado',
    descricao: 'Setor: Sucesso do Cliente → Judicial',
  });
});

