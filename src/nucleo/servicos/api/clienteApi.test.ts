import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ErroApi,
  calcularExpiracaoMs,
  configurarAmbienteClienteApi,
  limparSessaoArmazenada,
  obterSessaoArmazenada,
  requisitarApi,
  resetarAmbienteClienteApi,
  resolverUrlBaseApi,
  salvarSessaoArmazenada,
} from './clienteApi';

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
  if (status === 204) {
    return new Response(null, { status: 204 });
  }
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('resolverUrlBaseApi usa VITE_API_URL ou deriva de VITE_SUPABASE_URL', () => {
  assert.equal(
    resolverUrlBaseApi('https://api.exemplo.com/v1/', 'https://ignorar.supabase.co'),
    'https://api.exemplo.com/v1',
  );
  assert.equal(
    resolverUrlBaseApi('', 'https://proj.supabase.co/'),
    'https://proj.supabase.co/functions/v1/api/web/v1',
  );
});

test('calcularExpiracaoMs aceita segundos unix, milissegundos e ISO', () => {
  assert.equal(calcularExpiracaoMs(1_700_000_000), 1_700_000_000_000);
  assert.equal(calcularExpiracaoMs(1_700_000_000_000), 1_700_000_000_000);
  assert.equal(
    calcularExpiracaoMs('2026-12-11T20:00:00.000Z'),
    Date.parse('2026-12-11T20:00:00.000Z'),
  );
});

test('requisitarApi envia Bearer e renova uma vez em 401 repetindo a chamada', async () => {
  const storage = criarStorageMemoria();
  const agoraMs = 1_750_000_000_000;
  const chamadas: Array<{ url: string; auth: string | null }> = [];
  let tentativasClientes = 0;

  configurarAmbienteClienteApi({
    urlBase: 'https://api.teste.local/web/v1',
    storage,
    agora: () => agoraMs,
    fetch: async (input, init) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      chamadas.push({ url, auth: headers.Authorization ?? null });

      if (url.endsWith('/sessao/renovar')) {
        return respostaJson(200, {
          access_token: 'tok-novo',
          refresh_token: 'ref-novo',
          expira_em: Math.floor((agoraMs + 3_600_000) / 1000),
        });
      }

      if (url.endsWith('/clientes')) {
        tentativasClientes += 1;
        if (tentativasClientes === 1) {
          return respostaJson(401, {
            erro: { codigo: 'token_expirado', mensagem: 'Token expirado' },
          });
        }
        return respostaJson(200, { clientes: [{ id: 'cli-1' }] });
      }

      return respostaJson(404, {
        erro: { codigo: 'nao_encontrado', mensagem: 'Não encontrado' },
      });
    },
  });

  salvarSessaoArmazenada({
    access_token: 'tok-antigo',
    refresh_token: 'ref-antigo',
    expira_em: Math.floor((agoraMs + 600_000) / 1000),
  });

  const resultado = await requisitarApi<{ clientes: Array<{ id: string }> }>(
    '/clientes',
  );

  assert.equal(resultado.clientes.length, 1);
  assert.equal(chamadas.length, 3);
  assert.equal(chamadas[0].auth, 'Bearer tok-antigo');
  assert.equal(chamadas[1].url, 'https://api.teste.local/web/v1/sessao/renovar');
  assert.equal(chamadas[2].auth, 'Bearer tok-novo');
  assert.equal(obterSessaoArmazenada()?.access_token, 'tok-novo');

  limparSessaoArmazenada();
  resetarAmbienteClienteApi();
});

test('requisitarApi renova proativamente quando token esta perto de vencer', async () => {
  const storage = criarStorageMemoria();
  const agoraMs = 1_750_000_000_000;
  const urls: string[] = [];

  configurarAmbienteClienteApi({
    urlBase: 'https://api.teste.local/web/v1',
    storage,
    agora: () => agoraMs,
    fetch: async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.endsWith('/sessao/renovar')) {
        return respostaJson(200, {
          access_token: 'tok-proativo',
          refresh_token: 'ref-proativo',
          expira_em: Math.floor((agoraMs + 3_600_000) / 1000),
        });
      }
      return respostaJson(200, { ok: true });
    },
  });

  salvarSessaoArmazenada({
    access_token: 'tok-vencendo',
    refresh_token: 'ref-1',
    expira_em: Math.floor((agoraMs + 15_000) / 1000),
  });

  await requisitarApi('/eu');

  assert.deepEqual(urls, [
    'https://api.teste.local/web/v1/sessao/renovar',
    'https://api.teste.local/web/v1/eu',
  ]);
  assert.equal(obterSessaoArmazenada()?.access_token, 'tok-proativo');

  resetarAmbienteClienteApi();
});

test('requisitarApi converte { erro: { codigo, mensagem }, cliente_id } em ErroApi', async () => {
  const storage = criarStorageMemoria();

  configurarAmbienteClienteApi({
    urlBase: 'https://api.teste.local/web/v1',
    storage,
    fetch: async () =>
      respostaJson(409, {
        erro: { codigo: 'cpf_duplicado', mensagem: 'CPF já cadastrado' },
        cliente_id: 'cli-existente-99',
      }),
  });

  await assert.rejects(
    () =>
      requisitarApi('/clientes', {
        metodo: 'POST',
        corpo: { cpf: '12345678901' },
        requerAuth: false,
      }),
    (erro: unknown) => {
      assert.ok(erro instanceof ErroApi);
      assert.equal(erro.status, 409);
      assert.equal(erro.codigo, 'cpf_duplicado');
      assert.equal(erro.message, 'CPF já cadastrado');
      assert.equal(erro.clienteId, 'cli-existente-99');
      return true;
    },
  );

  resetarAmbienteClienteApi();
});

test('requisitarApi extrai erro.campos incluindo chaves aninhadas de senha_gov', async () => {
  const storage = criarStorageMemoria();

  configurarAmbienteClienteApi({
    urlBase: 'https://api.teste.local/web/v1',
    storage,
    fetch: async () =>
      respostaJson(400, {
        erro: {
          codigo: 'dados_invalidos',
          mensagem: 'Verifique os campos informados',
          campos: {
            'senha_gov.senha': 'Informe a senha gov.br',
            localidade_id: 'Selecione uma localidade',
            telefone: 'Telefone inválido',
          },
        },
      }),
  });

  await assert.rejects(
    () =>
      requisitarApi('/clientes', {
        metodo: 'POST',
        corpo: {},
        requerAuth: false,
      }),
    (erro: unknown) => {
      assert.ok(erro instanceof ErroApi);
      assert.equal(erro.status, 400);
      assert.equal(erro.codigo, 'dados_invalidos');
      assert.deepEqual(erro.campos, {
        'senha_gov.senha': 'Informe a senha gov.br',
        localidade_id: 'Selecione uma localidade',
        telefone: 'Telefone inválido',
      });
      return true;
    },
  );

  resetarAmbienteClienteApi();
});
