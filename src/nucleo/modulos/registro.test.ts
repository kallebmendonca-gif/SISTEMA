import test from 'node:test';
import assert from 'node:assert/strict';
import { gerarMenuDefeso } from '../../modulos/verticais/defeso/manifesto';
import {
  criarConfiguracoesIniciais,
  criarPerfisIniciais,
} from '../servicos/mock/dadosIniciais';
import type { ManifestoModulo, UsuarioAtual } from '../tipos';
import {
  coletarContribuicoes,
  gerarMenuPorManifestos,
  gerarRotasPorManifestos,
} from './motorRegistro';

const dummyComponente = (() => null) as unknown as ManifestoModulo['rotas'][number]['componente'];

const MANIFESTOS_TESTE: ManifestoModulo[] = [
  {
    id: 'defeso',
    tipo: 'vertical',
    nome: 'Defeso',
    descricao: 'Defeso',
    icone: 'waves',
    dependeDe: ['clientes'],
    permissoes: [],
    rotas: [{ caminho: '/defeso/:ciclo', permissao: 'defeso:cliente:ver', componente: dummyComponente }],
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
    rotas: [{ caminho: '/financeiro', permissao: 'financeiro:dre:ver', componente: dummyComponente }],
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

const PERFIS = criarPerfisIniciais('gkm');

const USUARIO_GESTOR: UsuarioAtual = {
  pessoaId: 'pes-01',
  escritorioId: 'gkm',
  nome: 'Gestor',
  emailLogin: 'gestor@gkm.adv.br',
  perfis: ['gestor'],
  unidades: ['sede'],
};

const USUARIO_BASE: UsuarioAtual = {
  pessoaId: 'pes-07',
  escritorioId: 'gkm',
  nome: 'Base',
  emailLogin: 'base@gkm.adv.br',
  perfis: ['base-regiao'],
  unidades: ['regiao-8', 'regiao-5'],
};

test('usuario Base (regiao) nao enxerga Financeiro no menu nem nas rotas', () => {
  const config = criarConfiguracoesIniciais().gkm;
  const menu = gerarMenuPorManifestos(MANIFESTOS_TESTE, config, USUARIO_BASE, PERFIS);
  const rotas = gerarRotasPorManifestos(MANIFESTOS_TESTE, config, USUARIO_BASE, PERFIS);

  assert.equal(menu.some((i) => i.id === 'financeiro'), false);
  assert.equal(rotas.some((r) => r.caminho === '/financeiro'), false);
  assert.equal(menu.some((i) => i.id === 'defeso-2027'), true);
  assert.equal(menu.some((i) => i.id === 'defeso-2028'), true);
});

test('desativar um modulo na configuracao remove menu, rotas e contribuicoes', () => {
  const config = criarConfiguracoesIniciais().gkm;
  config.escritorio.modulosAtivos = config.escritorio.modulosAtivos.filter(
    (id) => id !== 'defeso',
  );

  const menu = gerarMenuPorManifestos(MANIFESTOS_TESTE, config, USUARIO_GESTOR, PERFIS);
  const rotas = gerarRotasPorManifestos(MANIFESTOS_TESTE, config, USUARIO_GESTOR, PERFIS);
  const origens = coletarContribuicoes(
    MANIFESTOS_TESTE,
    config,
    USUARIO_GESTOR,
    PERFIS,
    'cobranca.origens',
  );

  assert.equal(menu.some((i) => i.id.startsWith('defeso')), false);
  assert.equal(rotas.some((r) => r.caminho.startsWith('/defeso')), false);
  assert.equal(origens.length, 0);
});

test('gerarMenuDefeso alterna entre um item por ciclo e item unico unificado', () => {
  const config = criarConfiguracoesIniciais().gkm;
  const separados = gerarMenuDefeso(config);
  assert.equal(separados.length, 2);
  assert.equal(separados[0].caminho, '/defeso/2027');
  assert.equal(separados[1].caminho, '/defeso/2028');

  config.defeso.menuUnificado = true;
  const unificado = gerarMenuDefeso(config);
  assert.equal(unificado.length, 1);
  assert.equal(unificado[0].id, 'defeso-unificado');

  config.defeso.menuUnificado = false;
  config.defeso.ciclos.push({
    id: '2029',
    rotulo: 'Defeso 2029',
    campanha: { ativa: true, contaParaMeta: 'validados-no-prazo' },
    campos: ['portaria'],
    itemDeMenuProprio: true,
  });
  const com2029 = gerarMenuDefeso(config);
  assert.equal(com2029.length, 3);
  assert.equal(com2029[2].caminho, '/defeso/2029');
});
