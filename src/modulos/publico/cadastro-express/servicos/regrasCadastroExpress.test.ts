import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MENSAGENS_ERRO_EXPRESS,
  montarPayloadExpress,
  normalizarNomeMaiusculo,
  validarCpfExpress,
  validarFormularioExpress,
  validarNomeCompleto,
  validarObservacoesExpress,
  validarSenhaGovExpress,
  validarTelefoneExpress,
} from './regrasCadastroExpress';
import {
  configurarAmbienteApiPublica,
  consultarCadastroExpress,
  enviarCadastroExpress,
  resetarAmbienteApiPublica,
  resolverUrlBaseApiPublica,
} from './servicoCadastroExpress';

test('normalizarNomeMaiusculo converte para maiusculas preservando acentos e limite de 200 caracteres', () => {
  assert.equal(
    normalizarNomeMaiusculo('josé da conceição ávila'),
    'JOSÉ DA CONCEIÇÃO ÁVILA',
  );
  const longo = 'a'.repeat(250);
  assert.equal(normalizarNomeMaiusculo(longo).length, 200);
});

test('validarNomeCompleto exige pelo menos 2 partes com 2 ou mais letras (com suporte a acentos)', () => {
  assert.equal(validarNomeCompleto(''), MENSAGENS_ERRO_EXPRESS.nome);
  assert.equal(validarNomeCompleto('MARIA'), MENSAGENS_ERRO_EXPRESS.nome);
  assert.equal(validarNomeCompleto('J. SILVA'), MENSAGENS_ERRO_EXPRESS.nome);
  assert.equal(validarNomeCompleto('ANA S'), MENSAGENS_ERRO_EXPRESS.nome);
  assert.equal(validarNomeCompleto('123 456'), MENSAGENS_ERRO_EXPRESS.nome);
  assert.equal(validarNomeCompleto('ANA SÁ'), undefined);
  assert.equal(validarNomeCompleto('JOSÉ ÉDSON DA SILVA'), undefined);
});

test('validarCpfExpress valida digitos verificadores e rejeita sequencias repetidas', () => {
  assert.equal(validarCpfExpress(''), MENSAGENS_ERRO_EXPRESS.cpf);
  assert.equal(validarCpfExpress('111.111.111-11'), MENSAGENS_ERRO_EXPRESS.cpf);
  assert.equal(validarCpfExpress('529.982.247-20'), MENSAGENS_ERRO_EXPRESS.cpf);
  assert.equal(validarCpfExpress('529.982.247-25'), undefined);
  assert.equal(validarCpfExpress('39053344705'), undefined);
});

test('validarSenhaGovExpress exige preenchimento sem aplicar trim', () => {
  assert.equal(validarSenhaGovExpress(''), MENSAGENS_ERRO_EXPRESS.senha_gov);
  assert.equal(validarSenhaGovExpress(' '), undefined);
  assert.equal(validarSenhaGovExpress('  MinhaSenha@123  '), undefined);
});

test('validarTelefoneExpress aceita vazio ou 10/11 digitos e rejeita parciais', () => {
  assert.equal(validarTelefoneExpress(''), undefined);
  assert.equal(validarTelefoneExpress('(91) 3214-5678'), undefined);
  assert.equal(validarTelefoneExpress('(91) 98765-4321'), undefined);
  assert.equal(
    validarTelefoneExpress('(91) 9876-543'),
    MENSAGENS_ERRO_EXPRESS.telefone,
  );
});

test('validarObservacoesExpress rejeita acima de 500 caracteres', () => {
  assert.equal(validarObservacoesExpress('a'.repeat(500)), undefined);
  assert.equal(
    validarObservacoesExpress('a'.repeat(501)),
    MENSAGENS_ERRO_EXPRESS.obs,
  );
});

test('validarFormularioExpress marca exatamente os 3 obrigatorios invalidos e aponta primeiro campo', () => {
  const { erros, primeiroCampoErro } = validarFormularioExpress({
    nome: '',
    cpf: '111.111.111-11',
    senha_gov: '',
    telefone: '',
    obs: '',
  });

  assert.deepEqual(erros, {
    nome: MENSAGENS_ERRO_EXPRESS.nome,
    cpf: MENSAGENS_ERRO_EXPRESS.cpf,
    senha_gov: MENSAGENS_ERRO_EXPRESS.senha_gov,
  });
  assert.equal(primeiroCampoErro, 'nome');
});

test('montarPayloadExpress preserva senha_gov sem trim e envia telefone/obs vazios como null', () => {
  const payload = montarPayloadExpress({
    nome: '  josé da silva  ',
    cpf: '52998224725',
    senha_gov: '  Senha Gov 2026  ',
    telefone: '',
    obs: '   ',
  });

  assert.deepEqual(payload, {
    nome: 'JOSÉ DA SILVA',
    cpf: '529.982.247-25',
    senha_gov: '  Senha Gov 2026  ',
    telefone: null,
    obs: null,
  });

  const payloadCompleto = montarPayloadExpress({
    nome: 'MARIA CONCEIÇÃO',
    cpf: '529.982.247-25',
    senha_gov: 'abc',
    telefone: '91987654321',
    obs: 'Moro perto do porto',
  });

  assert.equal(payloadCompleto.telefone, '(91) 98765-4321');
  assert.equal(payloadCompleto.obs, 'Moro perto do porto');
});

test('resolverUrlBaseApiPublica resolve corretamente todos os formatos de VITE_API_URL e VITE_SUPABASE_URL', () => {
  assert.equal(
    resolverUrlBaseApiPublica('https://api.exemplo.com'),
    'https://api.exemplo.com/api/publico/v1',
  );
  assert.equal(
    resolverUrlBaseApiPublica('https://proj.supabase.co/functions/v1/api/web/v1'),
    'https://proj.supabase.co/functions/v1/api/publico/v1',
  );
  assert.equal(
    resolverUrlBaseApiPublica('https://proj.supabase.co/functions/v1/api/publico/v1/'),
    'https://proj.supabase.co/functions/v1/api/publico/v1',
  );
  assert.equal(
    resolverUrlBaseApiPublica('', 'https://proj.supabase.co/'),
    'https://proj.supabase.co/functions/v1/api/publico/v1',
  );
  assert.equal(
    resolverUrlBaseApiPublica('', ''),
    '/functions/v1/api/publico/v1',
  );
});

test('servicoCadastroExpress nao envia Authorization e trata 200, 400, 404, 409, 410 e erro de rede', async () => {
  const chamadas: Array<{ url: string; headers: HeadersInit | undefined; body?: unknown }> = [];

  try {
    configurarAmbienteApiPublica({
      urlBase: 'https://api.teste.local',
      fetch: async (input, init) => {
        const url = String(input);
        chamadas.push({ url, headers: init?.headers, body: init?.body });

        if (url.endsWith('/express/valido') && init?.method === 'GET') {
          return new Response(
            JSON.stringify({
              escritorio: { nome: 'Escritório Teste' },
              situacao: 'aguardando',
              expira_em: '2026-12-31T23:59:59Z',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/express/invalido')) {
          return new Response(JSON.stringify({ erro: { codigo: 'nao_encontrado' } }), {
            status: 404,
          });
        }
        if (url.endsWith('/express/campos') && init?.method === 'POST') {
          return new Response(
            JSON.stringify({
              erro: {
                campos: { cpf: 'CPF já utilizado', senha_gov: 'Senha muito curta' },
              },
            }),
            { status: 400 },
          );
        }
        if (url.endsWith('/express/respondido') && init?.method === 'POST') {
          return new Response(null, { status: 409 });
        }
        if (url.endsWith('/express/vencido') && init?.method === 'POST') {
          return new Response(null, { status: 410 });
        }
        if (url.endsWith('/express/erro500') && init?.method === 'POST') {
          return new Response(null, { status: 500 });
        }
        if (url.endsWith('/express/ok') && init?.method === 'POST') {
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        throw new Error('Falha de rede simulada');
      },
    });

    const consultaOk = await consultarCadastroExpress('valido');
    assert.equal(consultaOk.tipo, 'sucesso');
    if (consultaOk.tipo === 'sucesso') {
      assert.equal(consultaOk.dados.escritorio.nome, 'Escritório Teste');
      assert.equal(consultaOk.dados.situacao, 'aguardando');
    }

    const consulta404 = await consultarCadastroExpress('invalido');
    assert.equal(consulta404.tipo, 'invalido');

    const payloadBase = {
      nome: 'MARIA SILVA',
      cpf: '529.982.247-25',
      senha_gov: '  segredo  ',
      telefone: null,
      obs: null,
    };

    const res400 = await enviarCadastroExpress('campos', payloadBase);
    assert.equal(res400.tipo, 'erro_campos');
    if (res400.tipo === 'erro_campos') {
      assert.deepEqual(res400.campos, {
        cpf: 'CPF já utilizado',
        senha_gov: 'Senha muito curta',
      });
    }

    assert.equal((await enviarCadastroExpress('respondido', payloadBase)).tipo, 'respondido');
    assert.equal((await enviarCadastroExpress('vencido', payloadBase)).tipo, 'vencido');
    assert.equal((await enviarCadastroExpress('erro500', payloadBase)).tipo, 'erro_temporario');
    assert.equal((await enviarCadastroExpress('rede', payloadBase)).tipo, 'erro_temporario');
    assert.equal((await enviarCadastroExpress('ok', payloadBase)).tipo, 'sucesso');

    for (const c of chamadas) {
      const headers = new Headers(c.headers);
      assert.equal(headers.has('Authorization'), false);
    }

    const chamadaOk = chamadas.find((c) => c.url.endsWith('/express/ok'));
    assert.ok(chamadaOk);
    const corpoEnviado = JSON.parse(String(chamadaOk.body)) as Record<string, unknown>;
    assert.equal(corpoEnviado.senha_gov, '  segredo  ');
    assert.equal(corpoEnviado.telefone, null);
    assert.equal(corpoEnviado.obs, null);
  } finally {
    resetarAmbienteApiPublica();
  }
});
