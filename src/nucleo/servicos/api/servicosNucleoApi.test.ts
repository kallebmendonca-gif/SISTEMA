import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  configurarAmbienteClienteApi,
  ErroApi,
  inscreverTrocarSenha,
  obterSessaoArmazenada,
  resetarAmbienteClienteApi,
  salvarSessaoArmazenada,
  type ArmazenamentoSessao,
} from './clienteApi';
import {
  servicoEquipeApi,
  servicoGestorApi,
  servicoSessaoApi,
} from './servicosNucleoApi';

function criarStorageMemoria(): ArmazenamentoSessao {
  const dados = new Map<string, string>();
  return {
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => {
      dados.set(k, v);
    },
    removeItem: (k) => {
      dados.delete(k);
    },
  };
}

interface ChamadaRegistrada {
  url: string;
  metodo: string;
  auth: string | null;
  corpo: unknown;
}

describe('servicosNucleoApi (sessão, trocar senha e equipe RH)', () => {
  let chamadas: ChamadaRegistrada[];
  let responder: (
    url: string,
    metodo: string,
    corpo: unknown,
  ) => Response | Promise<Response>;

  beforeEach(() => {
    chamadas = [];
    responder = () => new Response(null, { status: 204 });

    configurarAmbienteClienteApi({
      urlBase: 'https://api.teste.local/api/web/v1',
      storage: criarStorageMemoria(),
      agora: () => 1_700_000_000_000,
      fetch: async (input, init) => {
        const url = typeof input === 'string' ? input : input.toString();
        const metodo = init?.method ?? 'GET';
        const headers = new Headers(init?.headers);
        const auth = headers.get('Authorization');
        const corpo =
          typeof init?.body === 'string' && init.body.length > 0
            ? JSON.parse(init.body)
            : undefined;
        chamadas.push({ url, metodo, auth, corpo });
        return responder(url, metodo, corpo);
      },
    });
  });

  afterEach(() => {
    resetarAmbienteClienteApi();
  });

  it('envia login com CPF só com dígitos em POST /sessao e devolve trocar_senha', async () => {
    responder = () =>
      new Response(
        JSON.stringify({
          access_token: 'tk-1',
          refresh_token: 'rf-1',
          expira_em: 1_700_003_600_000,
          trocar_senha: true,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const res = await servicoSessaoApi.entrar('529.982.247-25', 'Temp@123');
    assert.equal(res.trocar_senha, true);
    assert.equal(chamadas.length, 1);
    assert.equal(chamadas[0].url, 'https://api.teste.local/api/web/v1/sessao');
    assert.equal(chamadas[0].metodo, 'POST');
    assert.deepEqual(chamadas[0].corpo, {
      login: '52998224725',
      senha: 'Temp@123',
    });
    assert.equal(obterSessaoArmazenada()?.access_token, 'tk-1');
  });

  it('envia POST /sessao/senha tanto sem atual (criar senha) quanto com atual (trocar senha)', async () => {
    salvarSessaoArmazenada({
      access_token: 'tk-sessao',
      refresh_token: 'rf-sessao',
      expira_em: 1_700_003_600_000,
    });
    responder = () => new Response(null, { status: 204 });

    await servicoSessaoApi.alterarSenha({ nova: 'Nova@2026' });
    await servicoSessaoApi.alterarSenha({
      atual: 'Nova@2026',
      nova: 'Outra@2026',
    });

    assert.equal(chamadas.length, 2);
    assert.deepEqual(chamadas[0].corpo, { nova: 'Nova@2026' });
    assert.equal(chamadas[0].auth, 'Bearer tk-sessao');
    assert.deepEqual(chamadas[1].corpo, {
      atual: 'Nova@2026',
      nova: 'Outra@2026',
    });
  });

  it('dispara ouvinte global de trocar_senha ao receber 403 codigo trocar_senha sem apagar sessão', async () => {
    salvarSessaoArmazenada({
      access_token: 'tk-temp',
      refresh_token: 'rf-temp',
      expira_em: 1_700_003_600_000,
    });

    let disparou = 0;
    const cancelar = inscreverTrocarSenha(() => {
      disparou += 1;
    });

    responder = () =>
      new Response(
        JSON.stringify({
          erro: {
            codigo: 'trocar_senha',
            mensagem: 'Crie sua senha antes de continuar.',
          },
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      );

    try {
      await assert.rejects(
        () => servicoEquipeApi.listarPessoas('gkm'),
        (err: unknown) => err instanceof ErroApi && err.codigo === 'trocar_senha',
      );
      assert.equal(disparou, 1);
      assert.equal(obterSessaoArmazenada()?.access_token, 'tk-temp');
    } finally {
      cancelar();
    }
  });

  it('cobre todos os 9 endpoints de servicoEquipeApi com mapeamento correto', async () => {
    salvarSessaoArmazenada({
      access_token: 'tk-rh',
      refresh_token: 'rf-rh',
      expira_em: 1_700_003_600_000,
    });

    const dtoBase = {
      id: 'pes-10',
      nome: 'MARIA SOUZA',
      cpf: '52998224725',
      telefone: '91987654321',
      email: 'maria@gkm.adv.br',
      ativo: true,
      acesso: true,
      tem_conta: true,
      situacao_acesso: 'ativo' as const,
      perfis: [{ id: 'perf-1', nome: 'Atendimento' }],
      regioes: [{ id: 'reg-1', codigo: 'PA-BEL', nome: 'Belém' }],
      historico: [
        {
          id: 'h-1',
          acao: 'criar',
          dados: null,
          em: '2026-06-10T10:00:00Z',
          autor: 'Kalleb',
        },
      ],
    };

    // 1. listarPessoas
    responder = () =>
      new Response(JSON.stringify({ pessoas: [dtoBase] }), { status: 200 });
    const lista = await servicoEquipeApi.listarPessoas('gkm', {
      busca: '529.982.247-25',
      acesso: 'com_acesso',
    });
    assert.equal(lista.length, 1);
    assert.equal(lista[0].cpf, '529.982.247-25');
    assert.equal(lista[0].telefone, '(91) 98765-4321');
    assert.ok(chamadas[0].url.endsWith('/equipe?busca=52998224725&acesso=com_acesso'));

    // 2. obterPessoa (200 e 404)
    responder = () =>
      new Response(
        JSON.stringify({
          pessoa: {
            ...dtoBase,
            cep: '66010000',
            logradouro: 'AV PRESIDENTE VARGAS',
            numero: '150',
            bairro: 'CAMPINA',
            cidade: 'BELÉM',
            uf: 'PA',
          },
        }),
        { status: 200 },
      );
    const pessoa = await servicoEquipeApi.obterPessoa('gkm', 'pes-10');
    assert.equal(pessoa?.historico?.length, 1);
    assert.equal(pessoa?.cep, '66010-000');
    assert.equal(pessoa?.logradouro, 'AV PRESIDENTE VARGAS');
    assert.equal(pessoa?.uf, 'PA');

    responder = () =>
      new Response(JSON.stringify({ erro: { codigo: 'nao_encontrado', mensagem: 'Não encontrada.' } }), {
        status: 404,
      });
    assert.equal(await servicoEquipeApi.obterPessoa('gkm', 'pes-999'), null);

    // 3. criarPessoa
    responder = () =>
      new Response(JSON.stringify({ pessoa_id: 'pes-nova' }), { status: 201 });
    const criada = await servicoEquipeApi.criarPessoa('gkm', {
      nome: 'CARLOS LIMA',
      cpf: '111.222.333-44',
      telefone: '(91) 91234-5678',
      email: 'carlos@gkm.adv.br',
      cep: '66010-000',
      logradouro: 'RUA NOVA',
      numero: '42',
      bairro: 'CENTRO',
      cidade: 'BELÉM',
      uf: 'pa',
    });
    assert.deepEqual(criada, { pessoaId: 'pes-nova' });
    assert.deepEqual(chamadas[3].corpo, {
      nome: 'CARLOS LIMA',
      cpf: '11122233344',
      telefone: '91912345678',
      email: 'carlos@gkm.adv.br',
      cep: '66010000',
      logradouro: 'RUA NOVA',
      numero: '42',
      bairro: 'CENTRO',
      cidade: 'BELÉM',
      uf: 'PA',
    });

    // 4. editarPessoa
    responder = () =>
      new Response(JSON.stringify({ pessoa: dtoBase }), { status: 200 });
    await servicoEquipeApi.editarPessoa('gkm', 'pes-10', {
      telefone: '(91) 99999-0000',
      cep: '66020-100',
      cidade: 'BELÉM',
      uf: 'pa',
    });
    assert.equal(chamadas[4].metodo, 'PATCH');
    assert.deepEqual(chamadas[4].corpo, {
      telefone: '91999990000',
      cep: '66020100',
      cidade: 'BELÉM',
      uf: 'PA',
    });

    // 5. listarPerfis
    responder = () =>
      new Response(
        JSON.stringify({
          perfis: [{ id: 'perf-1', nome: 'Atendimento', permissoes: ['clientes:ver'] }],
        }),
        { status: 200 },
      );
    const perfis = await servicoEquipeApi.listarPerfis('gkm');
    assert.equal(perfis.length, 1);
    assert.equal(perfis[0].nome, 'Atendimento');

    // 6. salvarAcesso (201 com senha provisória)
    responder = () =>
      new Response(
        JSON.stringify({
          pessoa: { ...dtoBase, situacao_acesso: 'aguardando_primeiro_acesso' },
          senha_provisoria: 'Gkm@1234',
          valida_ate: '2026-06-16T18:00:00Z',
        }),
        { status: 201 },
      );
    const acesso = await servicoEquipeApi.salvarAcesso('gkm', 'pes-10', {
      perfis: ['perf-1'],
      regioes: ['reg-1'],
    });
    assert.equal(acesso.senhaProvisoria, 'Gkm@1234');
    assert.equal(acesso.validaAte, '2026-06-16T18:00:00Z');
    assert.equal(chamadas[6].metodo, 'PUT');

    // 7. gerarSenhaProvisoria
    responder = () =>
      new Response(
        JSON.stringify({
          pessoa: { ...dtoBase, situacao_acesso: 'aguardando_primeiro_acesso' },
          senha_provisoria: 'Nova@5678',
          valida_ate: '2026-06-17T18:00:00Z',
        }),
        { status: 200 },
      );
    const prov = await servicoEquipeApi.gerarSenhaProvisoria('gkm', 'pes-10');
    assert.equal(prov.senhaProvisoria, 'Nova@5678');
    assert.ok(chamadas[7].url.endsWith('/equipe/pes-10/senha-provisoria'));

    // 8. desativarAcesso & 9. reativarAcesso
    responder = () =>
      new Response(
        JSON.stringify({ pessoa: { ...dtoBase, acesso: false, situacao_acesso: 'desativado' } }),
        { status: 200 },
      );
    const desat = await servicoEquipeApi.desativarAcesso('gkm', 'pes-10');
    assert.equal(desat.situacaoAcesso, 'desativado');

    responder = () =>
      new Response(
        JSON.stringify({ pessoa: { ...dtoBase, acesso: true, situacao_acesso: 'ativo' } }),
        { status: 200 },
      );
    const reat = await servicoEquipeApi.reativarAcesso('gkm', 'pes-10');
    assert.equal(reat.situacaoAcesso, 'ativo');
  });

  it('cobre endpoints de Folha, Promoção, Parceiro e Regimes em servicoEquipeApi', async () => {
    salvarSessaoArmazenada({
      access_token: 'tk-rh2',
      refresh_token: 'rf-rh2',
      expira_em: 1_700_003_600_000,
    });

    responder = () =>
      new Response(
        JSON.stringify({ regimes: [{ id: 'rg-1', nome: 'CLT', ativo: true }] }),
        { status: 200 },
      );
    const regimes = await servicoEquipeApi.listarRegimes();
    assert.deepEqual(regimes, [{ id: 'rg-1', nome: 'CLT', ativo: true }]);

    responder = () =>
      new Response(
        JSON.stringify({
          cargos: [
            {
              id: 'cg-1',
              nome: 'ANALISTA',
              ativo: true,
              perfis: [{ id: 'p-1', nome: 'Atendimento' }],
              pessoas: 4,
            },
          ],
        }),
        { status: 200 },
      );
    const cargosEquipe = await servicoEquipeApi.listarCargos();
    assert.deepEqual(cargosEquipe, [
      {
        id: 'cg-1',
        nome: 'ANALISTA',
        origem: 'organico_base',
        ativo: true,
        perfis: [{ id: 'p-1', nome: 'Atendimento' }],
        pessoas: 4,
      },
    ]);

    responder = () =>
      new Response(
        JSON.stringify({
          folha: {
            cargo_id: 'cg-1',
            cargo: 'ANALISTA',
            perfis_do_cargo: [{ id: 'p-1', nome: 'Atendimento' }],
            lotacao: { id: 'reg-1', codigo: 'PA-BEL', nome: 'Belém' },
            regime: { id: 'rg-1', nome: 'CLT' },
            admissao: '2025-01-15',
            salario: 3500,
            bonificacao: 250,
            gratificacao: 0,
            desligamento: null,
            historico: [
              {
                id: 'hf-1',
                vigencia: '2025-01-15',
                motivo: 'admissao',
                cargo_id: 'cg-1',
                cargo: 'ANALISTA',
                salario: 3500,
                regime: { id: 'rg-1', nome: 'CLT' },
                observacao: null,
                autor: 'Kalleb',
              },
            ],
          },
        }),
        { status: 201 },
      );
    const folha = await servicoEquipeApi.salvarFolha('pes-10', {
      cargo_id: 'cg-1',
      lotacao_id: 'reg-1',
      regime_id: 'rg-1',
      admissao: '2025-01-15',
      salario: 3500,
      bonificacao: 250,
      gratificacao: 0,
    });
    assert.equal(folha.cargoId, 'cg-1');
    assert.equal(folha.cargo, 'ANALISTA');
    assert.deepEqual(folha.perfisDoCargo, [{ id: 'p-1', nome: 'Atendimento' }]);
    assert.equal(folha.historico[0].cargoId, 'cg-1');
    assert.equal(folha.salario, 3500);
    assert.equal(chamadas[2].metodo, 'PUT');
    assert.ok(chamadas[2].url.endsWith('/equipe/pes-10/folha'));
    assert.equal((chamadas[2].corpo as Record<string, unknown>).cargo_id, 'cg-1');
    assert.equal('cargo' in (chamadas[2].corpo as Record<string, unknown>), false);

    responder = () => new Response(JSON.stringify({ ok: true }), { status: 201 });
    await servicoEquipeApi.registrarPromocao('pes-10', {
      vigencia: '2026-06-01',
      cargo_id: 'cg-2',
      salario: 4800,
      regime_id: 'rg-1',
      observacao: 'Mérito',
    });
    assert.equal(chamadas[3].metodo, 'POST');
    assert.ok(chamadas[3].url.endsWith('/equipe/pes-10/folha/promocao'));
    assert.equal((chamadas[3].corpo as Record<string, unknown>).cargo_id, 'cg-2');
    assert.equal('cargo' in (chamadas[3].corpo as Record<string, unknown>), false);

    responder = () =>
      new Response(
        JSON.stringify({
          parceiro: { tipo: 'prospectador', ativo: true },
        }),
        { status: 201 },
      );
    const parceiro = await servicoEquipeApi.salvarParceiro('pes-10', {
      tipo: 'prospectador',
      ativo: true,
    });
    assert.deepEqual(parceiro, { tipo: 'prospectador', ativo: true });
    assert.deepEqual(chamadas[4].corpo, { tipo: 'prospectador', ativo: true });
    assert.equal(chamadas[4].metodo, 'PUT');
    assert.ok(chamadas[4].url.endsWith('/equipe/pes-10/parceiro'));
  });

  it('cobre endpoints do Painel do Gestor (Perfis, Regiões, Regimes e Auditoria)', async () => {
    salvarSessaoArmazenada({
      access_token: 'tk-gestor',
      refresh_token: 'rf-gestor',
      expira_em: 1_700_003_600_000,
    });

    responder = () =>
      new Response(
        JSON.stringify({
          perfis: [
            {
              id: 'p-1',
              nome: 'Gestor',
              permissoes: [{ chave: '*', escopo: 'todas' }],
              sistema: true,
              pessoas: 2,
              pode_dar: true,
            },
          ],
        }),
        { status: 200 },
      );
    const perfis = await servicoGestorApi.listarPerfis();
    assert.equal(perfis[0].sistema, true);
    assert.equal(perfis[0].pessoas, 2);

    responder = () =>
      new Response(JSON.stringify({ perfil_id: 'p-novo' }), { status: 201 });
    const criadoPerfil = await servicoGestorApi.criarPerfil({
      nome: 'Coordenação',
      permissoes: [{ chave: 'rh:*:*', escopo: 'todas' }],
    });
    assert.equal(criadoPerfil.perfilId, 'p-novo');

    responder = () =>
      new Response(
        JSON.stringify({
          perfil: {
            id: 'p-novo',
            nome: 'Coordenação Geral',
            permissoes: [{ chave: 'rh:*:*', escopo: 'todas' }],
          },
        }),
        { status: 200 },
      );
    await servicoGestorApi.editarPerfil('p-novo', {
      nome: 'Coordenação Geral',
    });
    assert.equal(chamadas[2].metodo, 'PATCH');

    responder = () =>
      new Response(
        JSON.stringify({
          erro: {
            codigo: 'perfil_em_uso',
            mensagem: 'Este perfil está em uso por 3 pessoas.',
          },
        }),
        { status: 409 },
      );
    await assert.rejects(
      () => servicoGestorApi.apagarPerfil('p-novo'),
      (e: unknown) => e instanceof ErroApi && e.codigo === 'perfil_em_uso',
    );

    responder = () =>
      new Response(
        JSON.stringify({ regiao: { id: 'reg-2', codigo: 'PA-MRJ', nome: 'Marajó', ativa: true } }),
        { status: 201 },
      );
    const regiao = await servicoGestorApi.criarRegiao({
      codigo: 'PA-MRJ',
      nome: 'Marajó',
    });
    assert.equal(regiao.codigo, 'PA-MRJ');

    responder = () =>
      new Response(
        JSON.stringify({ regime: { id: 'rg-2', nome: 'PJ', ativo: false } }),
        { status: 200 },
      );
    const regime = await servicoGestorApi.editarRegime('rg-2', {
      ativo: false,
    });
    assert.equal(regime.ativo, false);

    responder = () =>
      new Response(
        JSON.stringify({
          registros: [
            {
              id: 'aud-1',
              em: '2026-06-20T12:00:00Z',
              autor: 'Kalleb',
              entidade: 'regime',
              entidade_id: 'rg-2',
              alvo: 'PJ',
              acao: 'editar',
              dados: { ativo: { de: true, para: false } },
            },
          ],
          mais: true,
        }),
        { status: 200 },
      );
    const aud = await servicoGestorApi.listarAuditoria({
      entidade: 'regime',
      antes: 'aud-9',
    });
    assert.equal(aud.registros.length, 1);
    assert.equal(aud.mais, true);
    assert.ok(chamadas[6].url.includes('entidade=regime'));
    assert.ok(chamadas[6].url.includes('antes=aud-9'));

    responder = () =>
      new Response(
        JSON.stringify({
          cargos: [
            {
              id: 'cg-1',
              nome: 'PROSPECTADOR',
              ativo: true,
              perfis: [{ id: 'p-1', nome: 'APP' }],
              pessoas: 7,
            },
          ],
        }),
        { status: 200 },
      );
    const cargos = await servicoGestorApi.listarCargos();
    assert.equal(cargos.length, 1);
    assert.equal(cargos[0].pessoas, 7);

    responder = () =>
      new Response(
        JSON.stringify({
          cargo: {
            id: 'cg-2',
            nome: 'CONSULTOR',
            ativo: true,
            perfis: [{ id: 'p-1', nome: 'APP' }],
            pessoas: 0,
          },
        }),
        { status: 201 },
      );
    await servicoGestorApi.criarCargo({ nome: '  consultor ', origem: 'digital_closer', perfis: ['p-1'] });
    assert.equal(chamadas[8].metodo, 'POST');
    assert.deepEqual(chamadas[8].corpo, {
      nome: 'CONSULTOR',
      origem: 'digital_closer',
      perfis: ['p-1'],
    });

    responder = () =>
      new Response(
        JSON.stringify({
          cargo: {
            id: 'cg-2',
            nome: 'CONSULTOR SÊNIOR',
            ativo: false,
            perfis: [],
            pessoas: 0,
          },
        }),
        { status: 200 },
      );
    await servicoGestorApi.editarCargo('cg-2', {
      nome: 'consultor sênior',
      perfis: [],
      ativo: false,
    });
    assert.equal(chamadas[9].metodo, 'PATCH');
    assert.deepEqual(chamadas[9].corpo, {
      nome: 'CONSULTOR SÊNIOR',
      perfis: [],
      ativo: false,
    });
  });
});
