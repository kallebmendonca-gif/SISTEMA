import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ErroApi,
  configurarAmbienteClienteApi,
  resetarAmbienteClienteApi,
  salvarSessaoArmazenada,
} from '../../../../../nucleo/servicos/api/clienteApi';
import type { Cliente, DadosFormularioCliente } from '../../tipos';
import {
  montarPayloadAlteracoesCliente,
  montarPayloadCriacaoCliente,
  servicoClientesApi,
} from './servicoClientesApi';

function criarStorageMemoria() {
  const mapa = new Map<string, string>();
  return {
    getItem: (k: string) => mapa.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mapa.set(k, v);
    },
    removeItem: (k: string) => {
      mapa.delete(k);
    },
  };
}

function jsonResp(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const END_VAZIO = {
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};

test('montarPayloadCriacaoCliente envia campos planos sem forcar maiusculas e com senha_gov e localidade_nova', () => {
  const payload = montarPayloadCriacaoCliente({
    nome: 'jose da silva',
    cpf: '529.982.247-25',
    telefone: '(91) 98765-4321',
    alfabetizado: false,
    escolaridade: 'fund1_incompleto',
    sexo: 'masculino',
    endereco: { ...END_VAZIO, cep: '68780-000', uf: 'PA' },
    regiaoId: 'reg-1',
    localidadeNova: 'Vila Nova do Pescador',
    situacao: 'ativo',
    senhaGovTexto: 'Segredo@123',
    senhaGovNivel: 'nao_identificado',
    senhaGovSituacao: 'aguardando',
  });

  assert.equal(payload.nome, 'jose da silva');
  assert.equal(payload.cpf, '52998224725');
  assert.equal(payload.alfabetizado, false);
  assert.equal(payload.localidade_nova, 'Vila Nova do Pescador');
  assert.equal('localidade_id' in payload, false);
  assert.equal(payload.cep, '68780-000');
  assert.equal(payload.uf, 'PA');
  assert.deepEqual(payload.senha_gov, {
    senha: 'Segredo@123',
    nivel: 'nao_identificado',
    situacao: 'aguardando',
  });
});

test('montarPayloadAlteracoesCliente envia apenas o campo alterado e nunca envia cpf nem senha_gov', () => {
  const anterior: Cliente = {
    id: 'cli-1',
    escritorioId: 'esc-1',
    nome: 'MARIA SILVA',
    cpf: '529.982.247-25',
    telefone: '',
    regiaoId: 'reg-1',
    localidadeId: 'loc-1',
    localidadeNome: 'SEDE',
    alfabetizado: false,
    situacao: 'ativo',
    pendencias: [],
    criadoEm: '2026-01-01',
    senhaGov: {
      definida: true,
      nivel: 'ouro',
      situacao: 'aprovado',
    },
  };

  const dados: DadosFormularioCliente = {
    nome: 'MARIA SILVA',
    cpf: '529.982.247-25',
    telefone: '(91) 99999-0000',
    alfabetizado: false,
    endereco: { ...END_VAZIO },
    regiaoId: 'reg-1',
    localidadeId: 'loc-1',
    situacao: 'ativo',
  };

  const diff = montarPayloadAlteracoesCliente(dados, anterior);
  assert.deepEqual(diff, { telefone: '(91) 99999-0000' });
  assert.equal('cpf' in diff, false);
  assert.equal('senha_gov' in diff, false);
});

test('servicoClientesApi executa lista paginada, busca CPF, checklist, aprovacao lote, localidades e configuracao', async () => {
  const requisicoes: Array<{ url: string; method: string; body?: unknown }> =
    [];
  const storage = criarStorageMemoria();

  configurarAmbienteClienteApi({
    urlBase: 'https://api.teste.local/web/v1',
    storage,
    fetch: async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requisicoes.push({ url, method, body });

      if (method === 'GET' && url.includes('/clientes?busca=jose')) {
        return jsonResp(200, {
          clientes: [
            {
              id: 'cli-10',
              cpf: '52998224725',
              nome: 'JOSE DA SILVA',
              telefone: '91987654321',
              regiao_id: 'reg-1',
              regiao_nome: 'PARÁ',
              localidade_id: 'loc-1',
              localidade_nome: 'VIGIA',
              ativo: true,
              criado_em: '2026-05-01T10:00:00Z',
              gov_nivel: 'ouro',
              gov_situacao: 'aprovado',
              pendencias: ['saldo_devedor'],
              servicos: [
                {
                  id: 'srv-1',
                  modulo: 'defeso',
                  titulo: 'Defeso 2027',
                  situacao: 'ativo',
                },
              ],
            },
          ],
          total: 312,
          pagina: 1,
          por_pagina: 50,
        });
      }

      if (method === 'GET' && url.endsWith('/clientes/cpf/52998224725')) {
        return jsonResp(200, {
          cliente: { id: 'cli-10', nome: 'JOSE DA SILVA', visivel: true },
        });
      }

      if (method === 'POST' && url.endsWith('/clientes')) {
        return jsonResp(400, {
          erro: {
            codigo: 'dados_invalidos',
            mensagem: 'Corrija os campos',
            campos: {
              'senha_gov.senha': 'Informe a senha',
              localidade_id: 'Selecione uma localidade',
            },
          },
        });
      }

      if (method === 'GET' && url.includes('/localidades?regiao_id=reg-1&todas=1')) {
        return jsonResp(200, {
          localidades: [
            { id: 'loc-1', nome: 'VIGIA', ativa: true, clientes: 14 },
          ],
        });
      }

      if (method === 'GET' && url.endsWith('/cadastros-app/contagem')) {
        return jsonResp(200, { em_analise: 4, devolvido: 2 });
      }

      if (method === 'PATCH' && url.endsWith('/cadastros-app/cad-1/checklist')) {
        return jsonResp(200, { ok: true });
      }

      if (method === 'POST' && url.endsWith('/cadastros-app/cad-1/aprovar')) {
        return jsonResp(200, { cliente_id: 'cli-10', atualizado: false });
      }

      if (method === 'POST' && url.endsWith('/cadastros-app/aprovar-lote')) {
        return jsonResp(200, {
          aprovados: [{ id: 'cad-1', cliente_id: 'cli-10' }],
          recusados: [
            {
              id: 'cad-2',
              codigo: 'checklist_incompleto',
              mensagem: 'Marque todos os itens',
            },
          ],
        });
      }

      if (method === 'GET' && url.endsWith('/configuracao/clientes')) {
        return jsonResp(200, { checklist_app: ['CPF confere', 'RG legível'] });
      }

      if (method === 'PUT' && url.endsWith('/configuracao/clientes')) {
        return jsonResp(200, { checklist_app: ['CPF confere', 'RG legível', 'Gov OK'] });
      }

      return jsonResp(404, { erro: { codigo: '404', mensagem: 'Not found' } });
    },
  });

  salvarSessaoArmazenada({
    access_token: 'tok-ok',
    refresh_token: 'ref-ok',
    expira_em: Math.floor((Date.now() + 3_600_000) / 1000),
  });

  const pagina = await servicoClientesApi.listar('esc-1', {
    busca: 'jose',
    situacao: 'ativo',
    pagina: 1,
    porPagina: 50,
  });
  assert.equal(pagina.total, 312);
  assert.equal(pagina.clientes.length, 1);
  assert.equal(pagina.clientes[0].cpf, '529.982.247-25');
  assert.equal(pagina.clientes[0].localidadeNome, 'VIGIA');
  assert.deepEqual(pagina.clientes[0].pendencias, ['saldo_devedor']);

  const checkCpf = await servicoClientesApi.verificarCpf(
    'esc-1',
    '529.982.247-25',
  );
  assert.equal(checkCpf.cliente?.id, 'cli-10');

  await assert.rejects(
    () =>
      servicoClientesApi.criar('esc-1', {
        nome: 'Teste',
        cpf: '529.982.247-25',
        telefone: '',
        alfabetizado: false,
        endereco: { ...END_VAZIO },
        regiaoId: 'reg-1',
        situacao: 'ativo',
      }),
    (erro: unknown) => {
      assert.ok(erro instanceof ErroApi);
      assert.equal(erro.campos?.['senha_gov.senha'], 'Informe a senha');
      assert.equal(erro.campos?.localidade_id, 'Selecione uma localidade');
      return true;
    },
  );

  const locs = await servicoClientesApi.listarLocalidades('esc-1', 'reg-1', {
    todas: true,
  });
  assert.equal(locs.length, 1);
  assert.equal(locs[0].clientes, 14);

  const contagem = await servicoClientesApi.contarCadastrosApp('esc-1');
  assert.deepEqual(contagem, { emAnalise: 4, devolvido: 2 });

  await servicoClientesApi.salvarChecklistApp('esc-1', 'cad-1', [
    { item: 'CPF confere', ok: true },
  ]);

  const aprovado = await servicoClientesApi.aprovar('esc-1', 'cad-1', {
    localidadeNova: 'Vila Nova',
  });
  assert.equal(aprovado.clienteId, 'cli-10');
  assert.deepEqual(
    requisicoes.find((r) => r.url.endsWith('/aprovar'))?.body,
    { localidade_nova: 'Vila Nova' },
  );

  const lote = await servicoClientesApi.aprovarLote('esc-1', [
    'cad-1',
    'cad-2',
  ]);
  assert.equal(lote.aprovados.length, 1);
  assert.equal(lote.recusados[0].codigo, 'checklist_incompleto');

  const cfg = await servicoClientesApi.obterConfiguracao('esc-1');
  assert.deepEqual(cfg.checklistApp, ['CPF confere', 'RG legível']);

  const cfgSalva = await servicoClientesApi.salvarConfiguracao('esc-1', [
    'CPF confere',
    'RG legível',
    'Gov OK',
  ]);
  assert.equal(cfgSalva.checklistApp.length, 3);

  resetarAmbienteClienteApi();
});
