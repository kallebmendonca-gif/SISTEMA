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
          itemDeMenuProprio: true,
        },
        {
          id: '2028',
          metasAtivas: true,
          campos: ['portaria'],
          itemDeMenuProprio: true,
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
  assert.equal(menu.some((i) => i.id === 'defeso-2027'), true);
  assert.equal(menu.some((i) => i.id === 'defeso-2028'), true);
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

test('gerarMenuDefeso alterna entre um item por ciclo e item unico unificado', () => {
  const config = criarConfigBase();
  const separados = gerarMenuDefeso(config);
  assert.equal(separados.length, 2);
  assert.equal(separados[0].caminho, '/defeso/2027');
  assert.equal(separados[0].rotulo, 'Defeso 2026-2027');
  assert.equal(separados[1].caminho, '/defeso/2028');

  // o ciclo fora do menu não aparece; sem nenhum, volta o item único
  // a seção Metas só aparece no ciclo com as metas ligadas
  assert.deepEqual(gerarMenuDefeso(config).map((i) => i.subitens?.map((x) => x.id)), [
    ['requerimentos', 'tratar', 'configuracao'],
    ['requerimentos', 'tratar', 'metas', 'configuracao'],
  ]);

  config.defeso.ciclos[0].itemDeMenuProprio = false;
  assert.deepEqual(gerarMenuDefeso(config).map((i) => i.caminho), ['/defeso/2028']);
  config.defeso.ciclos[1].itemDeMenuProprio = false;
  const unificado = gerarMenuDefeso(config);
  assert.equal(unificado.length, 1);
  assert.equal(unificado[0].id, 'defeso-unificado');

  for (const c of config.defeso.ciclos) c.itemDeMenuProprio = true;
  config.defeso.ciclos.push({
    id: '2029',
    campos: ['portaria'],
    itemDeMenuProprio: true,
  });
  const com2029 = gerarMenuDefeso(config);
  assert.equal(com2029.length, 3);
  assert.equal(com2029[2].caminho, '/defeso/2029');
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

  // sem o Financeiro, a Cobrança fica sozinha; a seção que o usuário não alcança some e, com uma só, não há seções
  config.escritorio.modulosAtivos = ['cobranca'];
  const sozinha = gerarMenuPorManifestos([financeiro, cobranca], config, { ...USUARIO_GESTOR, permissoes: [{ chave: 'cobranca:x:ver', escopo: 'todas' }] });
  assert.deepEqual(sozinha.map((i) => [i.id, i.subitens]), [['cobranca', undefined]]);
});
