import assert from 'node:assert/strict';
import test from 'node:test';
import { consultarAplicativoPublicado, linkBaixarApp } from './servicoBaixarApp';

function responder(status: number, corpo: unknown): typeof fetch {
  return async () => new Response(JSON.stringify(corpo), { status });
}

test('link fixo da página de download', () => {
  assert.equal(linkBaixarApp('https://sistema.test/'), 'https://sistema.test/baixar-app');
});

test('versão publicada vem pronta para a página', async () => {
  const r = await consultarAplicativoPublicado(
    undefined,
    responder(200, {
      escritorio: { nome: 'KM Advocacia' },
      versao_nome: '1.0.1',
      versao_atual: 2,
      apk_url: 'https://x.test/app.apk',
      apk_url_32: 'https://x.test/app-32.apk',
      novidades: 'Avisos',
    }),
  );
  assert.deepEqual(r, {
    tipo: 'sucesso',
    dados: {
      escritorio: 'KM Advocacia',
      versaoNome: '1.0.1',
      versaoAtual: 2,
      apkUrl: 'https://x.test/app.apk',
      apkUrl32: 'https://x.test/app-32.apk',
      novidades: 'Avisos',
    },
  });
});

test('link sem https não vira botão; erro do servidor vira erro', async () => {
  const semHttps = await consultarAplicativoPublicado(
    undefined,
    responder(200, { apk_url: 'javascript:alert(1)' }),
  );
  assert.equal(semHttps.tipo === 'sucesso' && semHttps.dados.apkUrl, '');
  assert.deepEqual(await consultarAplicativoPublicado(undefined, responder(404, {})), { tipo: 'erro' });
});
