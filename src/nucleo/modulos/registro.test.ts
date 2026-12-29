import { SECAO_INICIO, SECOES_PADRAO } from '../casca/agruparMenu';
import { MANIFESTOS_MODULOS } from './registro';
import test from 'node:test';
import assert from 'node:assert/strict';
import { gerarMenuDefeso } from '../../modulos/verticais/defeso/manifesto';
import type { ConfigEscritorio, ManifestoModulo, UsuarioAtual } from '../tipos';
import {
  coletarContribuicoes,
  gerarMenuPorManifestos,
  gerarRotasPorManifestos,
} from './motorRegistro';

const dummyComponente = (() => null) as unknown as ManifestoModulo['rotas'][number]['componente'];

function criarConfigBase(): ConfigEscritorio {
  return {
    escritorio: {
      id: 'esc-1',
      nome: 'Escritório Teste',
      temaId: 'gkm',
      modulosAtivos: ['clientes', 'defeso', 'financeiro'],
      rotulos: { unidade: 'Região', unidades: 'Regiões', defeso: 'Defeso' },
    },
    modoTema: 'escuro',
    casca: {
      navegacao: 'lateral',
      secoes: [
        { id: 'clientes', rotulo: 'Clientes', ordem: 1 },
        { id: 'verticais', rotulo: 'Verticais', ordem: 2 },
        { id: 'gestao', rotulo: 'Gestão', ordem: 3 },
      ],
    },
    unidades: [],
    previdenciario: { beneficios: [], categorias: [], provas: [] },
  closer: { produtos: [], motivosDesqualificacao: [], marcos: [70, 80, 90, 100], prazoPosVenda: 30 },
  clientes: { cadastroManual: ['defeso', 'bpc_loas', 'salario_maternidade'] },
    defeso: {
      cicloEntrada: null,
      portarias: [],
      ciclos: [
        {
          id: '2027',
          campos: ['tipoCobranca'],
        },
        {
          id: '2028',
          metasAtivas: true,
          campos: ['portaria'],
        },
      ],
    },
  };
}

const MANIFESTOS_TESTE: ManifestoModulo[] = [
  {
    id: 'defeso',
    tipo: 'vertical',
    nome: 'Defeso',
    descricao: 'Defeso',
    icone: 'waves',
    dependeDe: ['clientes'],
    permissoes: [],
    rotas: [
      {
        caminho: '/defeso/:ciclo',
        permissao: 'defeso:cliente:ver',
        componente: dummyComponente,
      },
    ],
    menu: gerarMenuDefeso,
    contribuicoes: {
      'cobranca.origens': [
        {
          id: 'orig-defeso',
          moduloId: 'defeso',
          nomeOrigem: 'Defeso',
          parcelasPendentes: 10,
          valorPrevisto: 5000,
          permissao: 'defeso:pagamento:ver',
        },
      ],
    },
  },
  {
    id: 'financeiro',
    tipo: 'geral',
    nome: 'Financeiro',
    descricao: 'Financeiro',
    icone: 'landmark',
    dependeDe: [],
    permissoes: [],
    rotas: [
      {
        caminho: '/financeiro',
        permissao: 'financeiro:dre:ver',
        componente: dummyComponente,
      },
    ],
    menu: () => [
      {
        id: 'financeiro',
        rotulo: 'Financeiro',
        caminho: '/financeiro',
        icone: 'landmark',
        secao: 'gestao',
        permissao: 'financeiro:dre:ver',
      },
    ],
  },
];

const USUARIO_GESTOR: UsuarioAtual = {
  pessoaId: 'pes-01',
  escritorioId: 'esc-1',
  nome: 'Gestor',
  emailLogin: 'gestor@escritorio.com',
  permissoes: [{ chave: '*', escopo: 'todas' }],
  unidades: [],
};

const USUARIO_BASE: UsuarioAtual = {
  pessoaId: 'pes-07',
  escritorioId: 'esc-1',
  nome: 'Base',
  emailLogin: 'base@escritorio.com',
  permissoes: [
    { chave: 'clientes:cliente:ver', escopo: 'minhas-unidades' },
    { chave: 'defeso:cliente:ver', escopo: 'minhas-unidades' },
  ],
  unidades: ['regiao-8', 'regiao-5'],
};

test('usuario Base nao enxerga Financeiro no menu nem nas rotas', () => {
  const config = criarConfigBase();
  const menu = gerarMenuPorManifestos(MANIFESTOS_TESTE, config, USUARIO_BASE);
  const rotas = gerarRotasPorManifestos(MANIFESTOS_TESTE, config, USUARIO_BASE);

  assert.equal(menu.some((i) => i.id === 'financeiro'), false);
  assert.equal(rotas.some((r) => r.caminho === '/financeiro'), false);
  assert.equal(menu.some((i) => i.id === 'defeso'), true);
});

test('desativar um modulo na configuracao remove menu, rotas e contribuicoes', () => {
  const config = criarConfigBase();
  config.escritorio.modulosAtivos = config.escritorio.modulosAtivos.filter(
    (id) => id !== 'defeso',
  );

  const menu = gerarMenuPorManifestos(MANIFESTOS_TESTE, config, USUARIO_GESTOR);
  const rotas = gerarRotasPorManifestos(MANIFESTOS_TESTE, config, USUARIO_GESTOR);
  const origens = coletarContribuicoes(
    MANIFESTOS_TESTE,
    config,
    USUARIO_GESTOR,
    'cobranca.origens',
  );

  assert.equal(menu.some((i) => i.id.startsWith('defeso')), false);
  assert.equal(rotas.some((r) => r.caminho.startsWith('/defeso')), false);
  assert.equal(origens.length, 0);
});

test('o Defeso aparece uma vez no menu, com quantos ciclos houver, e as mesmas funções com ou sem metas', () => {
  const config = criarConfigBase();
  const [item, ...outros] = gerarMenuDefeso(config);
  assert.equal(outros.length, 0);
  assert.equal(item.caminho, '/defeso');
  assert.equal(item.rotulo, 'Defeso');
  assert.deepEqual(item.subitens?.map((x) => x.id), ['geral', 'requerimentos', 'configuracao']);

  config.defeso.ciclos[1].metasAtivas = false;
  assert.deepEqual(gerarMenuDefeso(config)[0].subitens?.map((x) => x.id), ['geral', 'requerimentos', 'configuracao']);
});

test('todo módulo do menu está num grupo que existe', () => {
  const config = criarConfigBase();
  config.escritorio.modulosAtivos = [];
  const grupos = new Set([SECAO_INICIO, ...SECOES_PADRAO.map((x) => x.id)]);
  for (const item of gerarMenuPorManifestos(MANIFESTOS_MODULOS, config, USUARIO_GESTOR)) {
    assert.ok(grupos.has(item.secao), `${item.id} em ${item.secao}`);
  }
});

test('o item que vai dentro de outro vira seções dele, na posição indicada; sem o outro, aparece sozinho', () => {
  const config = criarConfigBase();
  config.escritorio.modulosAtivos = ['financeiro', 'cobranca'];
  const financeiro: ManifestoModulo = {
    ...MANIFESTOS_TESTE.find((m) => m.id === 'financeiro')!,
    menu: () => [
      {
        id: 'financeiro',
        rotulo: 'Financeiro',
        caminho: '/financeiro',
        icone: 'wallet',
        secao: 'gestao',
        subitens: [
          { id: 'receber', rotulo: 'A receber', caminho: '/financeiro' },
          { id: 'pagar', rotulo: 'A pagar', caminho: '/financeiro?aba=pagar' },
          { id: 'fluxo', rotulo: 'Fluxo de caixa', caminho: '/financeiro?aba=fluxo' },
        ],
      },
    ],
  };
  const cobranca: ManifestoModulo = {
    id: 'cobranca',
    tipo: 'geral',
    nome: 'Cobrança',
    descricao: 'Cobrança',
    icone: 'credit-card',
    dependeDe: [],
    permissoes: [],
    rotas: [],
    menu: () => [
      {
        id: 'cobranca',
        rotulo: 'Cobrança',
        caminho: '/cobranca',
        icone: 'credit-card',
        secao: 'operacao',
        dentroDe: { item: 'financeiro', depois: 'pagar' },
        subitens: [
          { id: 'cobranca', rotulo: 'Cobrança', caminho: '/cobranca' },
          { id: 'inadimplencia', rotulo: 'Inadimplência', caminho: '/cobranca/inadimplencia', permissao: 'cobranca:parcela:ver' },
        ],
      },
    ],
  };
  const menu = gerarMenuPorManifestos([financeiro, cobranca], config, USUARIO_GESTOR);
  assert.deepEqual(menu.map((i) => i.id), ['financeiro']);
  assert.deepEqual(menu[0].subitens?.map((s) => s.id), ['receber', 'pagar', 'cobranca', 'inadimplencia', 'fluxo']);
  // cada função guarda de que módulo veio: a engrenagem é a dele
  assert.deepEqual(menu[0].subitens?.map((s) => s.origem), ['financeiro', 'financeiro', 'cobranca', 'cobranca', 'financeiro']);

  // função de mesmo id: toma o lugar a que pede; a outra some, e o módulo abre na que ficou
  const comIguais: ManifestoModulo = { ...cobranca, menu: () => cobranca.menu(config).map((i) => ({ ...i, subitens: [
    { id: 'receber', rotulo: 'Receber', caminho: '/cobranca', substitui: true },
    { id: 'fluxo', rotulo: 'Inadimplência', caminho: '/cobranca/inadimplencia' },
  ] })) };
  const [junto] = gerarMenuPorManifestos([financeiro, comIguais], config, USUARIO_GESTOR);
  assert.deepEqual(junto.subitens?.map((s) => [s.id, s.caminho]), [['receber', '/cobranca'], ['pagar', '/financeiro?aba=pagar'], ['fluxo', '/financeiro?aba=fluxo']]);
  assert.equal(junto.caminho, '/cobranca');

  // sem o Financeiro, a Cobrança fica sozinha; a seção que o usuário não alcança some e, com uma só, não há seções
  config.escritorio.modulosAtivos = ['cobranca'];
  const sozinha = gerarMenuPorManifestos([financeiro, cobranca], config, { ...USUARIO_GESTOR, permissoes: [{ chave: 'cobranca:x:ver', escopo: 'todas' }] });
  assert.deepEqual(sozinha.map((i) => [i.id, i.subitens]), [['cobranca', undefined]]);
});

test('Financeiro em quatro áreas e uma Configuração; quem tem só um lado não perde acesso', () => {
  const config = criarConfigBase();
  config.escritorio.modulosAtivos = ['financeiro', 'cobranca'];
  const menu = (...codigos: string[]) =>
    gerarMenuPorManifestos(MANIFESTOS_MODULOS, config, {
      ...USUARIO_GESTOR,
      permissoes: codigos.map((chave) => ({ chave, escopo: 'todas' as const })),
    }).map((i) => [i.id, i.caminho, i.subitens?.map((s) => s.caminho)]);

  const financeiro = ['financeiro:lancamento:ver', 'financeiro:config:editar'];
  const cobranca = ['cobranca:parcela:ver', 'cobranca:config:editar'];
  assert.deepEqual(menu(...financeiro, ...cobranca), [
    ['financeiro', '/financeiro', ['/financeiro', '/cobranca', '/financeiro?aba=pagar', '/financeiro?aba=bancos', '/financeiro?aba=resultado', '/financeiro/configuracao']],
  ]);
  assert.deepEqual(menu(...cobranca), [['cobranca', '/cobranca', ['/cobranca', '/cobranca/inadimplencia', '/cobranca/configuracao']]]);
  assert.deepEqual(menu(...financeiro), [
    ['financeiro', '/financeiro', ['/financeiro', '/financeiro?aba=receber', '/financeiro?aba=pagar', '/financeiro?aba=bancos', '/financeiro?aba=resultado', '/financeiro/configuracao']],
  ]);
});

test('Administrativo reúne equipe, folha, férias e Gestor; cada permissão do Gestor basta para chegar a ele', () => {
  const config = criarConfigBase();
  config.escritorio.modulosAtivos = ['clientes', 'rh', 'dp', 'gestor', 'aplicativo'];
  const usuario = (...chaves: string[]) =>
    ({ pessoaId: 'p', escritorioId: 'e', nome: 'P', emailLogin: '', unidades: [], permissoes: chaves.map((chave) => ({ chave, escopo: 'todas' })) }) as UsuarioAtual;
  const menu = (...chaves: string[]) => gerarMenuPorManifestos(MANIFESTOS_MODULOS, config, usuario(...chaves)).filter((i) => i.caminho.startsWith('/administrativo'));

  const completo = menu('rh:*', 'dp:*', 'gestor:*', 'clientes:configuracao:editar');
  assert.deepEqual(completo.map((i) => i.id), ['rh']);
  assert.deepEqual(completo[0].subitens?.filter((s) => !s.engrenagem).map((s) => s.rotulo), ['Equipe', 'Folha de pagamento', 'Férias e afastamentos', 'Gestor']);

  for (const chave of ['gestor:acessos:ver', 'gestor:auditoria:ver', 'clientes:configuracao:editar']) {
    assert.deepEqual(menu(chave).map((i) => i.caminho), ['/administrativo/gestor'], chave);
    assert.equal(menu('rh:equipe:ver', chave)[0].subitens?.at(-1)?.rotulo, 'Gestor', chave);
  }
  assert.equal(menu('rh:equipe:ver').some((i) => i.subitens?.some((s) => s.id === 'gestor')), false);
});

test('Comissões fica dentro do Financeiro; quem só vê os próprios ganhos a encontra sozinha', () => {
  const config = criarConfigBase();
  config.escritorio.modulosAtivos = ['financeiro', 'comissoes'];
  const menu = (...chaves: string[]) =>
    gerarMenuPorManifestos(MANIFESTOS_MODULOS, config, { ...USUARIO_GESTOR, permissoes: chaves.map((chave) => ({ chave, escopo: 'todas' as const })) }).map((i) => [
      i.id,
      i.caminho,
      i.subitens?.map((s) => s.id),
    ]);
  assert.deepEqual(menu('financeiro:*', 'comissoes:*'), [
    ['financeiro', '/financeiro', ['geral', 'receber', 'pagar', 'comissoes', 'bancos', 'resultado', 'configuracao']],
  ]);
  assert.deepEqual(menu('comissoes:ganho:ver'), [['comissoes', '/financeiro/comissoes', undefined]]);
  assert.deepEqual(menu('comissoes:fechamento:autorizar'), [['comissoes', '/financeiro/comissoes', undefined]]);
  assert.deepEqual(menu('comissoes:ganho:ver', 'comissoes:regra:editar'), [['comissoes', '/financeiro/comissoes', ['comissoes', 'configuracao']]]);
});
