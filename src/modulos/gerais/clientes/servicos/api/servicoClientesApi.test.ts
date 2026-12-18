import { extensaoArquivo, sugerirTipoDocumento } from '../acervoRemoto';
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
  formatarEventoHistorico,
  reservaPrestesAVencer,
} from '../codigosClientes';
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
  assert.equal('alfabetizado' in payload, false);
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

test('montarPayloadCriacaoCliente com Express omite senha_gov.senha quando nao alterada e envia quando alterada', () => {
  const semAlterar = montarPayloadCriacaoCliente({
    nome: 'MARIA PESCADORA',
    cpf: '529.982.247-25',
    telefone: '(91) 98888-7777',
    obs: 'Atendimento na comunidade',
    endereco: { ...END_VAZIO },
    regiaoId: 'reg-1',
    localidadeId: 'loc-1',
    situacao: 'ativo',
    expressId: 'exp-1',
    usaSenhaExpress: true,
    senhaExpressAlterada: false,
    senhaGovTexto: '',
    senhaGovNivel: 'ouro',
    senhaGovSituacao: 'aprovado',
  });

  assert.equal(semAlterar.express_id, 'exp-1');
  assert.equal(semAlterar.obs, 'Atendimento na comunidade');
  assert.deepEqual(semAlterar.senha_gov, {
    nivel: 'ouro',
    situacao: 'aprovado',
  });
  assert.equal(
    'senha' in (semAlterar.senha_gov as Record<string, unknown>),
    false,
  );

  const alterada = montarPayloadCriacaoCliente({
    nome: 'MARIA PESCADORA',
    cpf: '529.982.247-25',
    telefone: '(91) 98888-7777',
    endereco: { ...END_VAZIO },
    regiaoId: 'reg-1',
    localidadeId: 'loc-1',
    situacao: 'ativo',
    expressId: 'exp-1',
    usaSenhaExpress: true,
    senhaExpressAlterada: true,
    senhaGovTexto: 'NovaSenha#2026',
    senhaGovNivel: 'prata',
    senhaGovSituacao: 'aguardando',
  });

  assert.equal(alterada.express_id, 'exp-1');
  assert.deepEqual(alterada.senha_gov, {
    senha: 'NovaSenha#2026',
    nivel: 'prata',
    situacao: 'aguardando',
  });
});

test('montarPayloadAlteracoesCliente envia apenas o campo alterado e nunca envia cpf nem senha_gov', () => {
  const anterior: Cliente = {
    id: 'cli-1',
    escritorioId: 'esc-1',
    origem: 'organico_base',
    canal: 'sistema',
    nome: 'MARIA SILVA',
    cpf: '529.982.247-25',
    telefone: '',
    regiaoId: 'reg-1',
    localidadeId: 'loc-1',
    localidadeNome: 'SEDE',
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

test('servicoClientesApi executa lista paginada, busca CPF, checklist, aprovacao, localidades e configuracao', async () => {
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
        return jsonResp(200, {
          checklist: [{ id: 'video', rotulo: 'Vídeo', documentos: ['VIDEO ACEITE'], situacao: 'reprovado', motivo: 'Sem áudio' }],
        });
      }

      if (method === 'POST' && url.endsWith('/cadastros-app/cad-1/aprovar')) {
        return jsonResp(200, { cliente_id: 'cli-10', atualizado: false });
      }

      if (method === 'GET' && url.endsWith('/configuracao/clientes')) {
        return jsonResp(200, {
          reserva_express_dias: 30,
        });
      }

      if (method === 'PUT' && url.endsWith('/configuracao/clientes')) {
        const b = body as {
          reserva_express_dias?: number;
        };
        return jsonResp(200, {
          reserva_express_dias: b.reserva_express_dias ?? 30,
        });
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

  const salvo = await servicoClientesApi.salvarChecklistApp('esc-1', 'cad-1', [
    { id: 'video', situacao: 'reprovado', motivo: 'Sem áudio' },
  ]);
  assert.deepEqual(
    requisicoes.find((r) => r.url.endsWith('/checklist'))?.body,
    { checklist: [{ id: 'video', situacao: 'reprovado', motivo: 'Sem áudio' }] },
  );
  assert.deepEqual(salvo, [
    { id: 'video', rotulo: 'Vídeo', documentos: ['VIDEO ACEITE'], situacao: 'reprovado', motivo: 'Sem áudio' },
  ]);

  const aprovado = await servicoClientesApi.aprovar('esc-1', 'cad-1', {
    localidadeNova: 'Vila Nova',
  });
  assert.equal(aprovado.clienteId, 'cli-10');
  assert.deepEqual(
    requisicoes.find((r) => r.url.endsWith('/aprovar'))?.body,
    { localidade_nova: 'Vila Nova' },
  );


  const cfg = await servicoClientesApi.obterConfiguracao('esc-1');
  assert.equal(cfg.reservaExpressDias, 30);

  const cfgDias = await servicoClientesApi.salvarConfiguracao('esc-1', {
    reservaExpressDias: 45,
  });
  assert.equal(cfgDias.reservaExpressDias, 45);
  assert.deepEqual(
    requisicoes.filter((r) => r.method === 'PUT' && r.url.endsWith('/configuracao/clientes'))[0]?.body,
    { reserva_express_dias: 45 },
  );

  resetarAmbienteClienteApi();
});

test('servicoClientesApi cobre endpoints de Express e reserva automatica na verificacao de CPF', async () => {
  const requisicoes: Array<{ url: string; method: string; body?: unknown }> =
    [];
  const storage = criarStorageMemoria();

  const respostaBase = {
    id: 'exp-10',
    situacao: 'reservado',
    nome: 'ANTONIO RIBEIRO',
    cpf: '52998224725',
    telefone: '91981112222',
    obs: 'Mora perto do porto',
    regiao_id: 'reg-1',
    regiao_nome: 'PARÁ',
    indicado_por: 'usr-9',
    indicado_por_nome: 'CARLOS PROSPECTADOR',
    respondido_em: '2026-06-01T14:30:00Z',
    reserva_ate: '2026-07-01T14:30:00Z',
    tem_senha: true,
    gov_nivel: null,
    gov_situacao: null,
    em_cadastro_no_app: true,
    cliente_id: null,
    sem_reserva: null,
  };

  configurarAmbienteClienteApi({
    urlBase: 'https://api.teste.local/web/v1',
    storage,
    fetch: async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requisicoes.push({ url, method, body });

      if (method === 'GET' && url.endsWith('/express-respostas/contagem')) {
        return jsonResp(200, { reservado: 3 });
      }
      if (method === 'GET' && url.includes('/express-respostas?situacao=reservado&busca=antonio')) {
        return jsonResp(200, { respostas: [respostaBase] });
      }
      if (method === 'GET' && url.endsWith('/express-respostas/exp-10')) {
        return jsonResp(200, { resposta: respostaBase });
      }
      if (method === 'PATCH' && url.endsWith('/express-respostas/exp-10')) {
        return jsonResp(200, {
          resposta: {
            ...respostaBase,
            regiao_id: (body as { regiao_id: string }).regiao_id,
            regiao_nome: 'MARANHÃO',
          },
        });
      }
      if (method === 'POST' && url.endsWith('/express-respostas/exp-10/senha-gov/revelar')) {
        return jsonResp(200, { senha_gov: 'Pescador@2026' });
      }
      if (method === 'GET' && url.endsWith('/clientes/cpf/52998224725')) {
        return jsonResp(200, {
          cliente: null,
          reserva: {
            express_id: 'exp-10',
            nome: 'ANTONIO RIBEIRO',
            telefone: '91981112222',
            obs: 'Mora perto do porto',
            indicado_por_nome: 'CARLOS PROSPECTADOR',
            respondido_em: '2026-06-01T14:30:00Z',
            reserva_ate: '2026-07-01T14:30:00Z',
            em_cadastro_no_app: true,
            tem_senha: true,
            gov_nivel: 'ouro',
            gov_situacao: 'aprovado',
          },
        });
      }
      return jsonResp(404, { erro: { codigo: '404', mensagem: 'Not found' } });
    },
  });

  salvarSessaoArmazenada({
    access_token: 'tok-ok',
    refresh_token: 'ref-ok',
    expira_em: Math.floor((Date.now() + 3_600_000) / 1000),
  });

  const contagem = await servicoClientesApi.contarExpressRespostas('esc-1');
  assert.deepEqual(contagem, { reservado: 3 });

  const lista = await servicoClientesApi.listarExpressRespostas('esc-1', {
    situacao: 'reservado',
    busca: 'antonio',
  });
  assert.equal(lista.length, 1);
  assert.equal(lista[0].cpf, '529.982.247-25');
  assert.equal(lista[0].telefone, '(91) 98111-2222');
  assert.equal(lista[0].emCadastroNoApp, true);
  assert.equal(lista[0].indicadoPorNome, 'CARLOS PROSPECTADOR');

  const detalhe = await servicoClientesApi.obterExpressResposta('esc-1', 'exp-10');
  assert.ok(detalhe);
  assert.equal(detalhe.obs, 'Mora perto do porto');

  const regAtualizada = await servicoClientesApi.atualizarRegiaoExpressResposta(
    'esc-1',
    'exp-10',
    'reg-2',
  );
  assert.equal(regAtualizada.regiaoId, 'reg-2');
  assert.equal(regAtualizada.regiaoNome, 'MARANHÃO');

  const senha = await servicoClientesApi.revelarSenhaExpress('esc-1', 'exp-10');
  assert.equal(senha.senhaGov, 'Pescador@2026');

  const cpfComReserva = await servicoClientesApi.verificarCpf(
    'esc-1',
    '529.982.247-25',
  );
  assert.equal(cpfComReserva.cliente, null);
  assert.equal(cpfComReserva.reserva?.expressId, 'exp-10');
  assert.equal(cpfComReserva.reserva?.indicadoPorNome, 'CARLOS PROSPECTADOR');
  assert.equal(cpfComReserva.reserva?.temSenha, true);
  assert.equal(cpfComReserva.reserva?.emCadastroNoApp, true);

  resetarAmbienteClienteApi();
});

test('reservaPrestesAVencer e formatarEventoHistorico tratam prazos e eventos do Express', () => {
  const agora = new Date('2026-06-10T12:00:00Z');
  assert.equal(reservaPrestesAVencer('2026-06-14T12:00:00Z', agora), true);
  assert.equal(reservaPrestesAVencer('2026-06-15T12:00:00Z', agora), true);
  assert.equal(reservaPrestesAVencer('2026-06-16T12:00:00Z', agora), false);
  assert.equal(reservaPrestesAVencer(null, agora), false);

  const evConcluir = formatarEventoHistorico(
    'cli-1',
    { acao: 'concluir', entidade: 'express', em: '2026-06-10T12:00:00Z', autor: 'Ana' },
    0,
  );
  assert.equal(evConcluir.titulo, 'Reserva do Express concluída');

  const evConferir = formatarEventoHistorico(
    'cli-1',
    {
      acao: 'conferir_gov',
      entidade: 'express',
      dados: { nivel: 'ouro', situacao: 'aprovado' },
      em: '2026-06-10T12:01:00Z',
      autor: 'Ana',
    },
    1,
  );
  assert.equal(evConferir.titulo, 'Conta gov.br conferida');
  assert.ok(evConferir.detalhe?.includes('Nível gov.br: Ouro'));

  const evRevelar = formatarEventoHistorico(
    'cli-1',
    { acao: 'revelar_senha', entidade: 'express', em: '2026-06-10T12:02:00Z', autor: 'Ana' },
    2,
  );
  assert.equal(evRevelar.titulo, 'Senha do Express visualizada');
});

test('mapearRespostaExpressApi mapeia cadastro de análise do APP e herda gov.br quando presente', async () => {
  const { mapearRespostaExpressApi } = await import('./servicoClientesApi');

  const comCadastro = mapearRespostaExpressApi({
    id: 'exp-99',
    nome: 'MARIA DOS SANTOS',
    cpf: '52998224725',
    telefone: '91982223333',
    indicado_por_nome: 'JOÃO',
    respondido_em: '2026-06-01T10:00:00Z',
    reserva_ate: '2026-07-01T10:00:00Z',
    situacao: 'reservado',
    em_cadastro_no_app: true,
    tem_senha: true,
    gov_nivel: null,
    gov_situacao: null,
    cadastro: {
      id: 'cad-55',
      situacao: 'devolvido',
      versao: 2,
      devolutiva: 'Vídeo sem áudio',
      recebido_em: '2026-06-02T11:00:00Z',
      analisado_em: '2026-06-03T15:20:00Z',
      analisado_por: 'ANA VALIDADORA',
      gov_situacao: 'aprovado',
      gov_nivel: 'ouro',
    },
  });

  assert.ok(comCadastro.cadastro);
  assert.equal(comCadastro.cadastro.id, 'cad-55');
  assert.equal(comCadastro.cadastro.situacao, 'devolvido');
  assert.equal(comCadastro.cadastro.versao, 2);
  assert.equal(comCadastro.cadastro.devolutiva, 'Vídeo sem áudio');
  assert.equal(comCadastro.cadastro.analisadoPor, 'ANA VALIDADORA');
  assert.equal(comCadastro.cadastro.govNivel, 'ouro');
  assert.equal(comCadastro.cadastro.govSituacao, 'aprovado');
  assert.equal(comCadastro.govNivel, 'ouro');
  assert.equal(comCadastro.govSituacao, 'aprovado');
  assert.equal(comCadastro.govConferido, true);

  const semCadastro = mapearRespostaExpressApi({
    id: 'exp-100',
    nome: 'PEDRO COSTA',
    cpf: '52998224725',
    respondido_em: '2026-06-01T10:00:00Z',
    situacao: 'reservado',
    em_cadastro_no_app: false,
    cadastro: null,
  });

  assert.equal(semCadastro.cadastro, null);
  assert.equal(semCadastro.govConferido, false);
});

test('tipo do documento sugerido pelo nome do arquivo', () => {
  const tipos = [
    { id: 'rg', rotulo: 'RG', ativo: true },
    { id: 'contrato', rotulo: 'CONTRATO', ativo: true },
    { id: 'contrato_assinado', rotulo: 'CONTRATO ASSINADO', ativo: true },
    { id: 'procuracao', rotulo: 'PROCURAÇÃO', ativo: true },
    { id: 'cnis', rotulo: 'CNIS', ativo: false },
  ];
  assert.equal(sugerirTipoDocumento('procuracao_maria.pdf', tipos), 'procuracao');
  assert.equal(sugerirTipoDocumento('Contrato assinado (1).pdf', tipos), 'contrato_assinado');
  assert.equal(sugerirTipoDocumento('ENERGIA.pdf', tipos), '', 'RG dentro de outra palavra não conta');
  assert.equal(sugerirTipoDocumento('cnis.pdf', tipos), '', 'tipo inativo não é sugerido');
  assert.equal(extensaoArquivo('Foto.JPEG'), 'jpg');
  assert.equal(extensaoArquivo('semextensao'), '');
});
