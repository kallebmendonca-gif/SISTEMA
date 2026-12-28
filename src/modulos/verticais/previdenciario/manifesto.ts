import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';
import { descreverEventoPrev } from './servicos/historicoPrevidenciario';
import { SITUACOES_PREV } from './servicos/servicoPrevidenciarioApi';

const TelaPrevidenciario = lazy(() => import('./telas/TelaPrevidenciario'));
const DialogoBeneficio = lazy(() => import('./componentes/DialogoBeneficio'));
const TelaConfiguracaoPrevidenciario = lazy(() => import('./telas/TelaConfiguracaoPrevidenciario'));

export const manifestoPrevidenciario: ManifestoModulo = {
  id: 'previdenciario',
  tipo: 'vertical',
  nome: 'Previdenciário',
  descricao: 'Gestão de benefícios no INSS.',
  icone: 'scale',
  dependeDe: ['clientes', 'rh'],
  inicio: {
    permissao: 'previdenciario:beneficio:ver',
    buscar: async (config) => (await import('./servicos/inicioPrevidenciario')).buscarInicioPrevidenciario(config),
  },
  permissoes: [
    { chave: 'previdenciario:beneficio:ver', rotulo: 'Consultar benefícios previdenciários' },
    { chave: 'previdenciario:beneficio:editar', rotulo: 'Atualizar requerimento, exigências e decisão no INSS' },
    { chave: 'previdenciario:config:editar', rotulo: 'Configurar benefícios, categorias e provas' },
  ],
  rotas: [
    {
      caminho: '/previdenciario',
      permissao: 'previdenciario:beneficio:ver',
      componente: TelaPrevidenciario,
    },
    {
      caminho: '/previdenciario/configuracao',
      permissao: 'previdenciario:config:editar',
      componente: TelaConfiguracaoPrevidenciario,
    },
  ],
  menu: () => [
    {
      id: 'previdenciario',
      rotulo: 'Previdenciário',
      caminho: '/previdenciario',
      icone: 'scale',
      secao: 'casos',
      permissao: 'previdenciario:beneficio:ver',
      subitens: [
        { id: 'beneficios', rotulo: 'Benefícios', caminho: '/previdenciario', permissao: 'previdenciario:beneficio:ver' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/previdenciario/configuracao', permissao: 'previdenciario:config:editar', engrenagem: true },
      ],
    },
  ],
  servicoCliente: {
    permissao: 'previdenciario:beneficio:ver',
    Dialogo: DialogoBeneficio,
    situacoes: Object.fromEntries(Object.entries(SITUACOES_PREV).map(([k, v]) => [k, v.rotulo])),
    descreverEvento: descreverEventoPrev,
  },
};
