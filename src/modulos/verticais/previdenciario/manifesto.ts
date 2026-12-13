import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaPrevidenciario = lazy(() => import('./telas/TelaPrevidenciario'));
const TelaBeneficioPrevidenciario = lazy(() => import('./telas/TelaBeneficioPrevidenciario'));
const TelaConfiguracaoPrevidenciario = lazy(() => import('./telas/TelaConfiguracaoPrevidenciario'));

export const manifestoPrevidenciario: ManifestoModulo = {
  id: 'previdenciario',
  tipo: 'vertical',
  nome: 'Previdenciário',
  descricao: 'Gestão de benefícios no INSS.',
  icone: 'scale',
  dependeDe: ['clientes', 'rh'],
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
    {
      caminho: '/previdenciario/:servicoId',
      permissao: 'previdenciario:beneficio:ver',
      componente: TelaBeneficioPrevidenciario,
    },
  ],
  menu: () => [
    {
      id: 'previdenciario',
      rotulo: 'Previdenciário',
      caminho: '/previdenciario',
      icone: 'scale',
      secao: 'verticais',
      permissao: 'previdenciario:beneficio:ver',
    },
  ],
};
