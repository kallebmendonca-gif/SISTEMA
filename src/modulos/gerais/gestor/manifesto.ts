import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaGestor = lazy(() => import('./telas/TelaGestor'));

export const manifestoGestor: ManifestoModulo = {
  id: 'gestor',
  tipo: 'geral',
  nome: 'Gestor',
  descricao: 'Administração de acessos, módulos ligados, unidades e histórico de auditoria.',
  icone: 'sliders',
  essencial: true,
  dependeDe: ['rh'],
  permissoes: [
    { chave: 'gestor:acessos:ver', rotulo: 'Visualizar perfis e permissões' },
    { chave: 'gestor:acessos:editar', rotulo: 'Editar perfis e permissões' },
    { chave: 'gestor:config:editar', rotulo: 'Gerenciar módulos, unidades e aparência' },
    { chave: 'gestor:auditoria:ver', rotulo: 'Consultar histórico de auditoria' },
  ],
  // sem permissão própria: cada seção tem a sua, e o servidor confere todas
  rotas: [{ caminho: '/administrativo/gestor', componente: TelaGestor }],
  // uma entrada só: aparece para quem consulta acessos ou auditoria; quem configura o aplicativo chega pela dele
  menu: () =>
    ['gestor:acessos:ver', 'gestor:auditoria:ver'].map((permissao) => ({
      id: 'gestor',
      rotulo: 'Gestor',
      caminho: '/administrativo/gestor',
      icone: 'sliders',
      secao: 'escritorio',
      permissao,
      dentroDe: { item: 'rh' },
    })),
};
