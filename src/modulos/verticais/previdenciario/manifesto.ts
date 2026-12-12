import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaPrevidenciario = lazy(() => import('./telas/TelaPrevidenciario'));

export const manifestoPrevidenciario: ManifestoModulo = {
  id: 'previdenciario',
  tipo: 'vertical',
  nome: 'Previdenciário',
  descricao: 'Gestão de benefícios no INSS.',
  icone: 'scale',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'previdenciario:beneficio:ver', rotulo: 'Consultar benefícios previdenciários' },
    { chave: 'previdenciario:beneficio:criar', rotulo: 'Abrir novo requerimento previdenciário' },
    { chave: 'previdenciario:beneficio:editar', rotulo: 'Atualizar exigências e status no INSS' },
    { chave: 'previdenciario:config:editar', rotulo: 'Configurar espécies e etapas do vertical' },
  ],
  rotas: [
    {
      caminho: '/previdenciario',
      permissao: 'previdenciario:beneficio:ver',
      componente: TelaPrevidenciario,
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
