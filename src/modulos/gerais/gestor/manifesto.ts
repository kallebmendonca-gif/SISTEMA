import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaGestor = lazy(() => import('./telas/TelaGestor'));

export const manifestoGestor: ManifestoModulo = {
  id: 'gestor',
  tipo: 'geral',
  nome: 'Painel do Gestor',
  descricao: 'Administração de acessos, módulos ligados, unidades e histórico de auditoria.',
  icone: 'shield-check',
  essencial: true,
  dependeDe: ['rh'],
  permissoes: [
    { chave: 'gestor:acessos:ver', rotulo: 'Visualizar perfis e permissões' },
    { chave: 'gestor:acessos:editar', rotulo: 'Editar perfis e permissões' },
    { chave: 'gestor:config:editar', rotulo: 'Gerenciar módulos, unidades e aparência' },
    { chave: 'gestor:auditoria:ver', rotulo: 'Consultar histórico de auditoria' },
  ],
  rotas: [
    {
      caminho: '/gestor',
      permissao: 'gestor:acessos:ver',
      componente: TelaGestor,
    },
  ],
  menu: () => [
    {
      id: 'gestor',
      rotulo: 'Painel do Gestor',
      caminho: '/gestor',
      icone: 'shield-check',
      secao: 'gestao',
      permissao: 'gestor:acessos:ver',
      subitens: [
        { id: 'cargos', rotulo: 'Cargos', caminho: '/gestor', permissao: 'gestor:acessos:ver' },
        { id: 'regioes', rotulo: 'Regiões', caminho: '/gestor?aba=regioes', permissao: 'gestor:acessos:ver' },
        { id: 'regimes', rotulo: 'Regimes', caminho: '/gestor?aba=regimes', permissao: 'gestor:acessos:ver' },
        { id: 'modulos', rotulo: 'Módulos', caminho: '/gestor?aba=modulos', permissao: 'gestor:acessos:ver' },
        { id: 'cadastro', rotulo: 'Cadastro de clientes', caminho: '/gestor?aba=cadastro', permissao: 'clientes:configuracao:editar' },
        { id: 'validacao', rotulo: 'Listas de validação', caminho: '/gestor?aba=validacao', permissao: 'clientes:configuracao:editar' },
        { id: 'auditoria', rotulo: 'Auditoria', caminho: '/gestor?aba=auditoria', permissao: 'gestor:auditoria:ver' },
      ],
    },
  ],
};
