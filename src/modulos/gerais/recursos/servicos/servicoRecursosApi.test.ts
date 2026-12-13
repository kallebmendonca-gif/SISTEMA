import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITE_OBSERVACAO_RECURSO,
  descreverEventoRecurso,
  filtrarCriteriosExibicao,
  filtrarMotivosExibicao,
  gerarCsvExcelRecursos,
  montarPayloadConfiguracaoRecurso,
  ordenarRecursosMaisAntigo,
  parametrosListaRecursos,
  particionarMotivosVisiveis,
  resolverVerticaisRecursosAtivos,
  rotuloDiasAberto,
  validarConfiguracaoRecurso,
  validarEncaminhamentoRecurso,
  validarPendenciasRecurso,
  validarQuebraRecurso,
} from './codigosRecursos';
import { CONFIGURACAO_INICIAL_RECURSOS } from './dadosExemploRecursos';
import {
  criarServicoRecursosMock,
  mapearConfiguracaoRecurso,
  mapearDetalheRecurso,
  mapearItemListaRecurso,
} from './servicoRecursosApi';

test('parametrosListaRecursos monta query esperada e omite ciclo fora do defeso', () => {
  const pDefeso = parametrosListaRecursos({
    modulo: 'defeso',
    situacao: 'andamento',
    busca: '  Maria  ',
    grupo: 'cliente',
    motivo: 'def_cli_1',
    regiao: 'reg-1',
    ciclo: '2025/2026',
    pagina: 2,
  });
  assert.equal(pDefeso.get('modulo'), 'defeso');
  assert.equal(pDefeso.get('situacao'), 'andamento');
  assert.equal(pDefeso.get('busca'), 'Maria');
  assert.equal(pDefeso.get('grupo'), 'cliente');
  assert.equal(pDefeso.get('motivo'), 'def_cli_1');
  assert.equal(pDefeso.get('regiao'), 'reg-1');
  assert.equal(pDefeso.get('ciclo'), '2025/2026');
  assert.equal(pDefeso.get('pagina'), '2');

  const pPrev = parametrosListaRecursos({
    modulo: 'previdenciario',
    situacao: 'quebra',
    ciclo: '2025/2026',
  });
  assert.equal(pPrev.get('modulo'), 'previdenciario');
  assert.equal(pPrev.get('ciclo'), null);
  assert.equal(pPrev.get('pagina'), '1');
});

test('ordenarRecursosMaisAntigo ordena do mais antigo para o mais novo', () => {
  const ordenados = ordenarRecursosMaisAntigo([
    { id: 'b', abertoEm: '2026-03-10T10:00:00Z' },
    { id: 'a', abertoEm: '2026-01-05T10:00:00Z' },
    { id: 'c', abertoEm: '2026-02-01T10:00:00Z' },
  ]);
  assert.deepEqual(
    ordenados.map((x) => x.id),
    ['a', 'c', 'b'],
  );
});

test('particionarMotivosVisiveis limita a 2 selos e devolve o restante para +n', () => {
  const lista = [
    { id: '1', grupo: 'cliente' as const, rotulo: 'Sem CadÚnico' },
    { id: '2', grupo: 'sistema' as const, rotulo: 'Sem REAP' },
    { id: '3', grupo: 'sistema' as const, rotulo: 'GPS não paga' },
  ];
  const { visiveis, restantes } = particionarMotivosVisiveis(lista, 2);
  assert.equal(visiveis.length, 2);
  assert.equal(restantes.length, 1);
  assert.equal(restantes[0].id, '3');
});

test('motivos e critérios inativos só aparecem quando já estão marcados', () => {
  const motivos = filtrarMotivosExibicao(
    [
      { id: 'm1', grupo: 'cliente', rotulo: 'Ativo', ativo: true },
      { id: 'm2', grupo: 'cliente', rotulo: 'Inativo marcado', ativo: false },
      { id: 'm3', grupo: 'sistema', rotulo: 'Inativo desmarcado', ativo: false },
    ],
    ['m2'],
  );
  assert.deepEqual(
    motivos.cliente.map((m) => m.id),
    ['m1', 'm2'],
  );
  assert.deepEqual(motivos.sistema, []);

  const criterios = filtrarCriteriosExibicao(
    [
      { id: 'c1', rotulo: 'Ativo', ativo: true },
      { id: 'c2', rotulo: 'Inativo marcado', ativo: false },
      { id: 'c3', rotulo: 'Inativo desmarcado', ativo: false },
    ],
    ['c2'],
  );
  assert.deepEqual(
    criterios.map((c) => c.id),
    ['c1', 'c2'],
  );
});

test('validações de pendências, quebra, encaminhamento e configuração', () => {
  assert.deepEqual(validarPendenciasRecurso({ observacao: 'Ok' }), {});
  assert.ok(
    validarPendenciasRecurso({ observacao: 'a'.repeat(LIMITE_OBSERVACAO_RECURSO + 1) }).observacao,
  );

  const errosQuebra = validarQuebraRecurso({ criterios: [], observacao: '   ' });
  assert.ok(errosQuebra.criterios);
  assert.ok(errosQuebra['quebra.observacao']);
  assert.deepEqual(validarQuebraRecurso({ criterios: ['c1'], observacao: 'Motivo detalhado' }), {});

  assert.ok(validarEncaminhamentoRecurso('').destino);
  assert.deepEqual(validarEncaminhamentoRecurso('judicial'), {});

  const errosCfg = validarConfiguracaoRecurso({
    motivos: [
      { id: '1', grupo: 'cliente', rotulo: 'Sem CadÚnico', ativo: true },
      { id: '2', grupo: 'cliente', rotulo: 'sem cadúnico', ativo: true },
    ],
    criterios: [{ id: 'c1', rotulo: '   ', ativo: true }],
  });
  assert.ok(errosCfg['motivos.1.rotulo']);
  assert.ok(errosCfg['criterios.0.rotulo']);
});

test('montarPayloadConfiguracaoRecurso omite em_uso e ids temporários', () => {
  const payload = montarPayloadConfiguracaoRecurso({
    motivos: [
      { id: 'def_cli_1', grupo: 'cliente', rotulo: ' Sem CadÚnico ', ativo: true, emUso: true },
      { id: 'novo_1', grupo: 'sistema', rotulo: ' Novo motivo ', ativo: false, emUso: false },
    ],
    criterios: [
      { id: 'def_crit_1', rotulo: ' CNPJ ativo ', ativo: true, emUso: true },
      { id: 'novo_2', rotulo: ' Outro critério ', ativo: true, emUso: false },
    ],
  });

  assert.deepEqual(payload.motivos, [
    { id: 'def_cli_1', grupo: 'cliente', rotulo: 'Sem CadÚnico', ativo: true },
    { grupo: 'sistema', rotulo: 'Novo motivo', ativo: false },
  ]);
  assert.deepEqual(payload.criterios, [
    { id: 'def_crit_1', rotulo: 'CNPJ ativo', ativo: true },
    { rotulo: 'Outro critério', ativo: true },
  ]);
});

test('sementes do Defeso contêm exatamente os motivos e critérios especificados', () => {
  const def = CONFIGURACAO_INICIAL_RECURSOS.defeso;
  assert.deepEqual(
    def.motivos.filter((m) => m.grupo === 'cliente').map((m) => m.rotulo),
    [
      'Sem CadÚnico',
      'Divergência no nome da mãe',
      'Data de nascimento',
      'Dados desatualizados na Receita Federal',
      'Sem biometria',
      'Divergência no nome do cliente',
      'Vínculo em aberto',
    ],
  );
  assert.deepEqual(
    def.motivos.filter((m) => m.grupo === 'sistema').map((m) => m.rotulo),
    [
      'Menos de 1 ano de RGP',
      'GPS não paga',
      'Sem REAP',
      'RGP cancelado',
      'Explorando produto não previsto',
      'Portaria divergente do pescador',
      'Recebendo benefício',
    ],
  );
  assert.deepEqual(
    def.criterios.map((c) => c.rotulo),
    [
      'Cliente com vínculo em aberto',
      'CNPJ ativo',
      'Sem CadÚnico',
      'Renda própria',
      'Inadimplente com o escritório',
      'Sem retorno do cliente',
      'Outros',
    ],
  );
});

test('mapeadores HTTP convertem lista, detalhe e configuração corretamente', () => {
  const item = mapearItemListaRecurso({
    id: 'r1',
    cliente_id: 'c1',
    nome: 'MARIA',
    cpf: '12345678901',
    regiao: { id: 'reg1', nome: 'Marajó' },
    localidade: 'Breves',
    origem: { modulo: 'defeso', titulo: 'Defeso 2025/2026' },
    situacao: 'quebra',
    motivos: [{ id: 'm1', grupo: 'cliente', rotulo: 'Sem CadÚnico' }],
    encaminhado: { destino: 'financeiro', recebido: true },
    aberto_em: '2026-01-01T00:00:00Z',
    dias: 45,
  });
  assert.equal(item.clienteId, 'c1');
  assert.equal(item.encaminhado?.destino, 'financeiro');
  assert.equal(item.encaminhado?.recebido, true);
  assert.equal(item.dias, 45);

  const det = mapearDetalheRecurso({
    recurso: {
      id: 'r1',
      cliente_id: 'c1',
      modulo: 'defeso',
      origem: { servico_id: 's1', titulo: 'Defeso 2025/2026' },
      situacao: 'andamento',
      motivos: ['m1'],
      observacao: 'Obs',
      finalizado_em: null,
      quebra: null,
      encaminhamento: null,
      pode_editar: false,
    },
    config: {
      motivos: [{ id: 'm1', grupo: 'cliente', rotulo: 'Sem CadÚnico', ativo: true, em_uso: true }],
      criterios: [{ id: 'k1', rotulo: 'CNPJ ativo', ativo: true, em_uso: false }],
    },
    historico: [],
  });
  assert.equal(det.recurso.podeEditar, false);
  assert.equal(det.config.motivos[0].emUso, true);

  const cfg = mapearConfiguracaoRecurso({
    motivos: [{ id: 'm1', grupo: 'sistema', rotulo: 'Sem REAP', ativo: false, em_uso: true }],
    criterios: [{ id: 'k1', rotulo: 'Outros', ativo: true, em_uso: false }],
  });
  assert.equal(cfg.motivos[0].ativo, false);
  assert.equal(cfg.motivos[0].emUso, true);
});

test('gerarCsvExcelRecursos inclui BOM, separador ; e coluna Encaminhado apenas na aba de quebra', () => {
  const item = mapearItemListaRecurso({
    id: 'r1',
    cliente_id: 'c1',
    nome: 'MARIA SILVA',
    cpf: '12345678901',
    regiao: { id: 'reg1', nome: 'Marajó' },
    localidade: 'Breves',
    origem: { modulo: 'defeso', titulo: 'Defeso 2025/2026' },
    situacao: 'quebra',
    motivos: [{ id: 'm1', grupo: 'cliente', rotulo: 'Sem CadÚnico' }],
    encaminhado: { destino: 'closer', recebido: false },
    aberto_em: '2026-01-10T00:00:00Z',
    dias: 1,
  });

  const csvSem = gerarCsvExcelRecursos([item], false);
  assert.ok(csvSem.startsWith('\uFEFFCliente;CPF;'));
  assert.ok(!csvSem.includes(';Encaminhado;'));
  assert.ok(csvSem.includes('123.456.789-01'));
  assert.ok(csvSem.includes('1 dia'));

  const csvCom = gerarCsvExcelRecursos([item], true);
  assert.ok(csvCom.includes(';Encaminhado;Recebimento'));
  assert.ok(csvCom.includes(';Closer;Aguardando'));
});

test('resolverVerticaisRecursosAtivos, rotuloDiasAberto e descreverEventoRecurso', () => {
  assert.deepEqual(resolverVerticaisRecursosAtivos(['clientes', 'previdenciario', 'defeso']), [
    'defeso',
    'previdenciario',
  ]);
  assert.deepEqual(resolverVerticaisRecursosAtivos(['clientes', 'previdenciario']), ['previdenciario']);
  assert.equal(rotuloDiasAberto(1), '1 dia');
  assert.equal(rotuloDiasAberto(30), '30 dias');

  const ev = descreverEventoRecurso(
    { id: 'e1', acao: 'encaminhar', dados: { destino: 'financeiro' }, em: '2026-02-01T12:00:00Z', autor: 'Ana' },
    CONFIGURACAO_INICIAL_RECURSOS.defeso,
  );
  assert.equal(ev.titulo, 'Encaminhado');
  assert.equal(ev.descricao, 'Destino: Financeiro e Cobrança');
});

test('ciclo completo no serviço mock: salvar, finalizar, reabrir, quebra, encaminhar, cancelar, desfazer e abrirPorServico', async () => {
  const srv = criarServicoRecursosMock();

  const listaInicial = await srv.listar({ modulo: 'defeso', situacao: 'andamento' });
  assert.equal(listaInicial.contagem.andamento, 2);
  assert.equal(listaInicial.contagem.finalizado, 1);
  assert.equal(listaInicial.contagem.quebra, 2);
  // Ordenação do mais antigo para o mais novo (rec-def-1 tem 38 dias, rec-def-2 tem 14 dias)
  assert.equal(listaInicial.itens[0].id, 'rec-def-1');

  await srv.salvarPendencias('rec-def-2', {
    motivos: ['def_cli_1', 'def_sis_1'],
    observacao: 'Atualizado na conferência',
  });
  let det = await srv.obter('rec-def-2');
  assert.deepEqual(det.recurso.motivos, ['def_cli_1', 'def_sis_1']);
  assert.equal(det.recurso.observacao, 'Atualizado na conferência');

  await srv.finalizar('rec-def-2');
  det = await srv.obter('rec-def-2');
  assert.equal(det.recurso.situacao, 'finalizado');
  assert.ok(det.recurso.finalizadoEm);

  await srv.reabrir('rec-def-2');
  det = await srv.obter('rec-def-2');
  assert.equal(det.recurso.situacao, 'andamento');
  assert.equal(det.recurso.finalizadoEm, null);

  await srv.salvarQuebra('rec-def-2', {
    criterios: ['def_crit_2'],
    observacao: 'MEI ativo confirmado',
  });
  det = await srv.obter('rec-def-2');
  assert.equal(det.recurso.situacao, 'quebra');
  assert.deepEqual(det.recurso.quebra?.criterios, ['def_crit_2']);

  await srv.encaminhar('rec-def-2', 'judicial');
  det = await srv.obter('rec-def-2');
  assert.equal(det.recurso.encaminhamento?.destino, 'judicial');
  assert.equal(det.recurso.encaminhamento?.recebidoEm, null);

  // Enquanto encaminhado, desfazer quebra deve falhar
  await assert.rejects(() => srv.desfazerQuebra('rec-def-2'));

  await srv.cancelarEncaminhamento('rec-def-2');
  det = await srv.obter('rec-def-2');
  assert.equal(det.recurso.encaminhamento, null);

  await srv.desfazerQuebra('rec-def-2');
  det = await srv.obter('rec-def-2');
  assert.equal(det.recurso.quebra, null);
  assert.equal(det.recurso.situacao, 'andamento');

  // abrirPorServico cria novo e é idempotente
  const aberto1 = await srv.abrirPorServico('defeso', 'srv-novo-999', {
    clienteId: 'cli-999',
    nome: 'PEDRO PESCADOR',
    cpf: '99988877766',
    tituloOrigem: 'Defeso 2025/2026',
  });
  const aberto2 = await srv.abrirPorServico('defeso', 'srv-novo-999');
  assert.equal(aberto1.recursoId, aberto2.recursoId);
});
