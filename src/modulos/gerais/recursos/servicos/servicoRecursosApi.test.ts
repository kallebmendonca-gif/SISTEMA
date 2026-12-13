import assert from 'node:assert/strict';
import test from 'node:test';
import {
  configurarAmbienteClienteApi,
  resetarAmbienteClienteApi,
  salvarSessaoArmazenada,
} from '../../../../nucleo/servicos/api/clienteApi';
import {
  LIMITE_OBSERVACAO_RECURSO,
  LIMITE_ROTULO_NOTIFICACAO,
  caminhoOrigemRecurso,
  descreverEventoRecurso,
  filtrarCriteriosExibicao,
  filtrarNotificacoesExibicao,
  formatarNotificacoesExportacao,
  gerarCsvExcelRecursos,
  montarPayloadConfiguracaoRecurso,
  parametrosListaRecursos,
  particionarNotificacoesVisiveis,
  resolverVerticaisRecursosAtivos,
  rotuloDiasAberto,
  validarConfiguracaoRecurso,
  validarDeferimentoRecurso,
  validarEncaminhamentoRecurso,
  validarEncerramentoRecurso,
  validarNotificacoesCaso,
  validarQuebraRecurso,
} from './codigosRecursos';
import {
  mapearConfiguracaoRecurso,
  mapearDetalheRecurso,
  mapearItemListaRecurso,
  mapearPagamentoRecurso,
  servicoRecursosApi,
} from './servicoRecursosApi';

function criarStorageMemoria() {
  const dados = new Map<string, string>();
  return {
    getItem(chave: string) {
      return dados.get(chave) ?? null;
    },
    setItem(chave: string, valor: string) {
      dados.set(chave, valor);
    },
    removeItem(chave: string) {
      dados.delete(chave);
    },
  };
}

function respostaJson(status: number, corpo?: unknown): Response {
  if (status === 204) return new Response(null, { status: 204 });
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('parametrosListaRecursos monta query esperada com notificacao, forma, regiao_id e por_pagina', () => {
  const pDefeso = parametrosListaRecursos({
    modulo: 'defeso',
    situacao: 'andamento',
    busca: '  Maria  ',
    grupo: 'cliente',
    notificacao: 'not_1',
    forma: 'recurso',
    regiaoId: 'reg-1',
    ciclo: '2028',
    pagina: 2,
    porPagina: 50,
  });
  assert.equal(pDefeso.get('modulo'), 'defeso');
  assert.equal(pDefeso.get('situacao'), 'andamento');
  assert.equal(pDefeso.get('busca'), 'Maria');
  assert.equal(pDefeso.get('grupo'), 'cliente');
  assert.equal(pDefeso.get('notificacao'), 'not_1');
  assert.equal(pDefeso.get('forma'), 'recurso');
  assert.equal(pDefeso.get('regiao_id'), 'reg-1');
  assert.equal(pDefeso.get('ciclo'), '2028');
  assert.equal(pDefeso.get('pagina'), '2');
  assert.equal(pDefeso.get('por_pagina'), '50');

  const pPrev = parametrosListaRecursos({
    modulo: 'previdenciario',
    situacao: 'encerrado',
    ciclo: '2028',
  });
  assert.equal(pPrev.get('modulo'), 'previdenciario');
  assert.equal(pPrev.get('situacao'), 'encerrado');
  assert.equal(pPrev.get('ciclo'), null);
  assert.equal(pPrev.get('pagina'), '1');
  assert.equal(pPrev.get('por_pagina'), '50');
});

test('particionarNotificacoesVisiveis limita a 2 selos e devolve o restante para +n', () => {
  const lista = [
    { id: '1', grupo: 'cliente' as const, rotulo: 'Sem CadÚnico', forma: 'acerto' as const, situacao: 'pendente' as const },
    { id: '2', grupo: 'sistema' as const, rotulo: 'Sem REAP', forma: 'recurso' as const, situacao: 'em_analise' as const },
    { id: '3', grupo: 'sistema' as const, rotulo: 'GPS não paga', forma: 'recurso' as const, situacao: 'liberada' as const },
  ];
  const { visiveis, restantes } = particionarNotificacoesVisiveis(lista, 2);
  assert.equal(visiveis.length, 2);
  assert.equal(restantes.length, 1);
  assert.equal(restantes[0].id, '3');
});

test('notificações e critérios inativos só aparecem quando já estão no caso', () => {
  const notificacoes = filtrarNotificacoesExibicao(
    [
      { id: 'n1', grupo: 'cliente', rotulo: 'Ativa', ativo: true },
      { id: 'n2', grupo: 'cliente', rotulo: 'Inativa no caso', ativo: false },
      { id: 'n3', grupo: 'sistema', rotulo: 'Inativa fora', ativo: false },
    ],
    ['n2'],
  );
  assert.deepEqual(
    notificacoes.map((n) => n.id),
    ['n1', 'n2'],
  );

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

test('validações de notificações, deferimento, encerramento, quebra, encaminhamento e configuração', () => {
  const errosNotif = validarNotificacoesCaso([
    {
      notificacao: '',
      forma: 'acerto',
      situacao: 'pendente',
      observacao: 'a'.repeat(LIMITE_OBSERVACAO_RECURSO + 1),
    },
  ]);
  assert.ok(errosNotif['notificacoes.0.notificacao']);
  assert.ok(errosNotif['notificacoes.0.observacao']);
  assert.deepEqual(
    validarNotificacoesCaso([
      { notificacao: 'n1', forma: 'recurso', situacao: 'liberada', observacao: 'Ok' },
    ]),
    {},
  );

  assert.ok(validarDeferimentoRecurso('').deferido_em);
  assert.deepEqual(validarDeferimentoRecurso('2026-12-13'), {});

  assert.ok(validarEncerramentoRecurso({ destino: '', observacao: '  ' }).observacao);
  assert.deepEqual(
    validarEncerramentoRecurso({ destino: 'judicial', observacao: 'Sem resposta' }),
    {},
  );

  const errosQuebra = validarQuebraRecurso({ criterios: [], observacao: '   ' });
  assert.ok(errosQuebra.criterios);
  assert.ok(errosQuebra.observacao);
  assert.deepEqual(
    validarQuebraRecurso({ criterios: ['c1'], observacao: 'Motivo detalhado' }),
    {},
  );

  assert.ok(validarEncaminhamentoRecurso('').destino);
  assert.deepEqual(validarEncaminhamentoRecurso('judicial'), {});

  const errosCfg = validarConfiguracaoRecurso({
    notificacoes: [
      { id: '1', grupo: 'cliente', rotulo: 'Sem CadÚnico', ativo: true },
      { id: '2', grupo: 'cliente', rotulo: 'sem cadúnico', ativo: true },
      { id: '3', grupo: 'sistema', rotulo: 'x'.repeat(LIMITE_ROTULO_NOTIFICACAO + 1), ativo: true },
    ],
    criterios: [{ id: 'c1', rotulo: '   ', ativo: true }],
  });
  assert.ok(errosCfg['notificacoes.1.rotulo']);
  assert.ok(errosCfg['notificacoes.2.rotulo']);
  assert.ok(errosCfg['criterios.0.rotulo']);
});

test('montarPayloadConfiguracaoRecurso omite em_uso e ids temporários', () => {
  const payload = montarPayloadConfiguracaoRecurso({
    notificacoes: [
      { id: 'not_1', grupo: 'cliente', rotulo: ' Sem CadÚnico ', ativo: true, emUso: true },
      { id: 'novo_1', grupo: 'sistema', rotulo: ' Nova notificação ', ativo: false, emUso: false },
    ],
    criterios: [
      { id: 'crit_1', rotulo: ' CNPJ ativo ', ativo: true, emUso: true },
      { id: 'novo_2', rotulo: ' Outro critério ', ativo: true, emUso: false },
    ],
  });

  assert.deepEqual(payload.notificacoes, [
    { id: 'not_1', grupo: 'cliente', rotulo: 'Sem CadÚnico', ativo: true },
    { grupo: 'sistema', rotulo: 'Nova notificação', ativo: false },
  ]);
  assert.deepEqual(payload.criterios, [
    { id: 'crit_1', rotulo: 'CNPJ ativo', ativo: true },
    { rotulo: 'Outro critério', ativo: true },
  ]);
});

test('mapeadores HTTP convertem lista, pagamentos, detalhe e configuração corretamente', () => {
  const item = mapearItemListaRecurso({
    id: 'r1',
    cliente_id: 'c1',
    nome: 'MARIA',
    cpf: '12345678901',
    regiao: { id: 'reg1', codigo: '01', nome: 'Marajó' },
    localidade: 'Breves',
    origem: { tipo: 'requerimento', titulo: 'Defeso 2028' },
    situacao: 'encerrado',
    notificacoes: [
      {
        id: 'rn1',
        grupo: 'cliente',
        rotulo: 'Sem CadÚnico',
        forma: 'acerto',
        situacao: 'liberada',
      },
    ],
    encaminhamento: { destino: 'financeiro', recebido: true },
    aberto_em: '2026-01-01T00:00:00Z',
    dias: 45,
  });
  assert.equal(item.clienteId, 'c1');
  assert.equal(item.regiao?.codigo, '01');
  assert.equal(item.origem.tipo, 'requerimento');
  assert.equal(item.notificacoes[0].situacao, 'liberada');
  assert.equal(item.encaminhamento?.destino, 'financeiro');
  assert.equal(item.encaminhamento?.recebido, true);

  const pag = mapearPagamentoRecurso({
    servico_id: 'srv-closer-1',
    cliente_id: 'c2',
    nome: 'JOAO',
    cpf: '99988877766',
    regiao_id: 'reg1',
    regiao_codigo: '01',
    regiao_nome: 'Marajó',
    titulo: 'Recurso',
    aberto_em: '2026-12-01T10:00:00Z',
  });
  assert.equal(pag.servicoId, 'srv-closer-1');
  assert.equal(pag.regiaoNome, 'Marajó');

  const det = mapearDetalheRecurso({
    recurso: {
      id: 'r1',
      cliente_id: 'c1',
      modulo: 'defeso',
      situacao: 'andamento',
      origem: { tipo: 'requerimento', servico_id: 's1', titulo: 'Defeso 2028', situacao: 'notificado' },
      notificacoes: [
        {
          id: 'rn1',
          notificacao: 'not_1',
          grupo: 'cliente',
          rotulo: 'Sem CadÚnico',
          forma: 'recurso',
          situacao: 'indeferida',
          observacao: 'Falta documento',
          atualizado_em: '2026-12-10T12:00:00Z',
        },
      ],
      quebra: null,
      encerramento: null,
      encaminhamento: null,
      aberto_em: '2026-12-01T00:00:00Z',
      concluido_em: null,
      dias: 12,
      pode_deferir: false,
      sugerir_quebra: true,
      pode_editar: true,
    },
    config: {
      notificacoes: [{ id: 'not_1', grupo: 'cliente', rotulo: 'Sem CadÚnico', ativo: true, em_uso: true }],
      criterios: [{ id: 'k1', rotulo: 'CNPJ ativo', ativo: true, em_uso: false }],
    },
    historico: [],
  });
  assert.equal(det.recurso.sugerirQuebra, true);
  assert.equal(det.recurso.podeDeferir, false);
  assert.equal(det.recurso.notificacoes[0].notificacao, 'not_1');
  assert.equal(det.config.notificacoes[0].emUso, true);

  const cfg = mapearConfiguracaoRecurso({
    notificacoes: [{ id: 'n1', grupo: 'sistema', rotulo: 'Sem REAP', ativo: false, em_uso: true }],
    criterios: [{ id: 'k1', rotulo: 'Outros', ativo: true, em_uso: false }],
  });
  assert.equal(cfg.notificacoes[0].ativo, false);
  assert.equal(cfg.notificacoes[0].emUso, true);
});

test('gerarCsvExcelRecursos exporta colunas novas com notificações no formato "rótulo · forma · situação" separadas por "; "', () => {
  const item = mapearItemListaRecurso({
    id: 'r1',
    cliente_id: 'c1',
    nome: 'MARIA SILVA',
    cpf: '12345678901',
    regiao: { id: 'reg1', codigo: '01', nome: 'Marajó' },
    localidade: 'Breves',
    origem: { tipo: 'requerimento', titulo: 'Defeso 2028' },
    situacao: 'encerrado',
    notificacoes: [
      { id: '1', grupo: 'cliente', rotulo: 'Sem CadÚnico', forma: 'acerto', situacao: 'liberada' },
      { id: '2', grupo: 'sistema', rotulo: 'Sem REAP', forma: 'recurso', situacao: 'em_analise' },
    ],
    encaminhamento: { destino: 'closer', recebido: false },
    aberto_em: '2026-01-10T00:00:00Z',
    dias: 1,
  });

  assert.equal(
    formatarNotificacoesExportacao(item.notificacoes),
    'Sem CadÚnico · Acerto · Liberada; Sem REAP · Recurso · Em análise',
  );

  const csvSem = gerarCsvExcelRecursos([item], false);
  assert.ok(csvSem.startsWith('\uFEFFCliente;CPF;Região;Localidade;Origem;Notificações;Aberto há\r\n'));
  assert.ok(!csvSem.includes(';Encaminhado'));
  assert.ok(csvSem.includes('"Sem CadÚnico · Acerto · Liberada; Sem REAP · Recurso · Em análise"'));

  const csvCom = gerarCsvExcelRecursos([item], true);
  assert.ok(csvCom.includes(';Aberto há;Encaminhado\r\n'));
  assert.ok(csvCom.includes(';Closer · Aguardando'));
});

test('descreverEventoRecurso cobre todos os rótulos de ação e diff de editar_notificacoes', () => {
  assert.equal(
    descreverEventoRecurso({ id: '1', acao: 'abrir', dados: null, em: '', autor: null }).titulo,
    'Caso aberto',
  );
  assert.equal(
    descreverEventoRecurso({ id: '2', acao: 'deferir', dados: null, em: '', autor: null }).titulo,
    'Deferido',
  );
  assert.equal(
    descreverEventoRecurso({ id: '3', acao: 'encerrar', dados: null, em: '', autor: null }).titulo,
    'Encerrado',
  );
  assert.equal(
    descreverEventoRecurso({ id: '4', acao: 'registrar_quebra', dados: null, em: '', autor: null }).titulo,
    'Quebra registrada',
  );
  assert.equal(
    descreverEventoRecurso({ id: '5', acao: 'editar_quebra', dados: null, em: '', autor: null }).titulo,
    'Quebra corrigida',
  );
  assert.equal(
    descreverEventoRecurso({ id: '6', acao: 'desfazer_quebra', dados: null, em: '', autor: null }).titulo,
    'Quebra desfeita',
  );
  assert.equal(
    descreverEventoRecurso({ id: '7', acao: 'reabrir', dados: null, em: '', autor: null }).titulo,
    'Reaberto',
  );

  const evNotif = descreverEventoRecurso({
    id: '8',
    acao: 'editar_notificacoes',
    dados: {
      'Sem CadÚnico': { de: 'Pendente', para: 'Liberada' },
    },
    em: '',
    autor: 'Ana',
  });
  assert.equal(evNotif.titulo, 'Notificações');
  assert.equal(evNotif.descricao, 'Sem CadÚnico: Pendente → Liberada');
});

test('caminhoOrigemRecurso, resolverVerticaisRecursosAtivos e rotuloDiasAberto', () => {
  assert.equal(
    caminhoOrigemRecurso('defeso', { tipo: 'requerimento', servicoId: 'srv-1', titulo: 'Defeso 2028' }),
    '/defeso/2028/srv-1',
  );
  assert.equal(
    caminhoOrigemRecurso('previdenciario', { tipo: 'requerimento', servicoId: 'ben-2', titulo: 'Auxílio' }),
    '/previdenciario/ben-2',
  );
  assert.equal(
    caminhoOrigemRecurso('defeso', { tipo: 'closer', servicoId: 'srv-9', titulo: 'Recurso' }),
    null,
  );
  assert.deepEqual(resolverVerticaisRecursosAtivos(['clientes', 'previdenciario']), ['previdenciario']);
  assert.equal(rotuloDiasAberto(1), '1 dia');
  assert.equal(rotuloDiasAberto(30), '30 dias');
});

test('servicoRecursosApi chama todos os endpoints HTTP com método e payload corretos', async () => {
  const chamadas: Array<{ url: string; metodo: string; corpo: unknown }> = [];
  const storage = criarStorageMemoria();
  configurarAmbienteClienteApi({
    urlBase: 'https://api.teste.local/api/web/v1',
    storage,
    agora: () => 1_700_000_000_000,
    fetch: async (input, init) => {
      const url = String(input);
      const metodo = init?.method ?? 'GET';
      const corpo = init?.body ? JSON.parse(String(init.body)) : undefined;
      chamadas.push({ url, metodo, corpo });

      if (url.includes('/recursos/pagamentos/srv-c1')) {
        return respostaJson(201, { recurso_id: 'rec-novo-1' });
      }
      if (url.includes('/recursos/pagamentos')) {
        return respostaJson(200, {
          itens: [
            {
              servico_id: 'srv-c1',
              cliente_id: 'cli-1',
              nome: 'ANA',
              cpf: '11122233344',
              regiao_id: 'reg-1',
              regiao_codigo: '01',
              regiao_nome: 'Marajó',
              titulo: 'Recurso',
              aberto_em: '2026-12-01T10:00:00Z',
            },
          ],
          pode_confirmar: true,
        });
      }
      if (url.includes('/defeso/servicos/srv-1/recurso')) {
        return respostaJson(201, { recurso_id: 'rec-def-9' });
      }
      if (url.includes('/configuracao/recursos/defeso') && metodo === 'GET') {
        return respostaJson(200, { notificacoes: [], criterios: [] });
      }
      if (url.includes('/recursos?')) {
        return respostaJson(200, {
          total: 0,
          pagina: 1,
          por_pagina: 50,
          contagem: { andamento: 1, deferido: 2, encerrado: 3, quebra: 4 },
          itens: [],
        });
      }
      return respostaJson(204);
    },
  });

  try {
    salvarSessaoArmazenada({
      access_token: 'tk',
      refresh_token: 'rt',
      expira_em: 1_700_003_600_000,
    });

    const lista = await servicoRecursosApi.listar({
      modulo: 'defeso',
      situacao: 'andamento',
      forma: 'acerto',
      regiaoId: 'reg-1',
    });
    assert.deepEqual(lista.contagem, { andamento: 1, deferido: 2, encerrado: 3, quebra: 4 });

    const pags = await servicoRecursosApi.listarPagamentos();
    assert.equal(pags.itens.length, 1);
    assert.equal(pags.podeConfirmar, true);

    const confirmado = await servicoRecursosApi.confirmarPagamento('srv-c1', 'previdenciario');
    assert.equal(confirmado.recursoId, 'rec-novo-1');

    await servicoRecursosApi.salvarNotificacoes('rec-1', [
      { notificacao: 'n1', forma: 'acerto', situacao: 'liberada', observacao: '  ok  ' },
    ]);
    await servicoRecursosApi.deferir('rec-1', '2026-12-13');
    await servicoRecursosApi.encerrar('rec-1', { destino: null, observacao: ' Desistência ' });
    await servicoRecursosApi.reabrir('rec-1');
    await servicoRecursosApi.salvarQuebra('rec-1', { criterios: ['c1'], observacao: ' MEI ' });
    await servicoRecursosApi.desfazerQuebra('rec-1');
    await servicoRecursosApi.encaminhar('rec-1', 'judicial');
    await servicoRecursosApi.cancelarEncaminhamento('rec-1');
    await servicoRecursosApi.obterConfiguracao('defeso');
    await servicoRecursosApi.salvarConfiguracao('defeso', { notificacoes: [], criterios: [] });
    const aberto = await servicoRecursosApi.abrirPorServico('defeso', 'srv-1');
    assert.equal(aberto.recursoId, 'rec-def-9');

    assert.deepEqual(
      chamadas.map((c) => `${c.metodo} ${c.url.replace('https://api.teste.local/api/web/v1', '')}`),
      [
        'GET /recursos?modulo=defeso&situacao=andamento&forma=acerto&regiao_id=reg-1&pagina=1&por_pagina=50',
        'GET /recursos/pagamentos',
        'POST /recursos/pagamentos/srv-c1',
        'PUT /recursos/rec-1/notificacoes',
        'POST /recursos/rec-1/deferir',
        'POST /recursos/rec-1/encerrar',
        'POST /recursos/rec-1/reabrir',
        'PUT /recursos/rec-1/quebra',
        'DELETE /recursos/rec-1/quebra',
        'POST /recursos/rec-1/encaminhar',
        'DELETE /recursos/rec-1/encaminhamento',
        'GET /configuracao/recursos/defeso',
        'PUT /configuracao/recursos/defeso',
        'POST /defeso/servicos/srv-1/recurso',
      ],
    );
    assert.deepEqual(chamadas[2].corpo, { modulo: 'previdenciario' });
    assert.deepEqual(chamadas[3].corpo, {
      notificacoes: [
        { notificacao: 'n1', forma: 'acerto', situacao: 'liberada', observacao: 'ok' },
      ],
    });
    assert.deepEqual(chamadas[4].corpo, { deferido_em: '2026-12-13' });
    assert.deepEqual(chamadas[5].corpo, { destino: null, observacao: 'Desistência' });
  } finally {
    resetarAmbienteClienteApi();
  }
});
