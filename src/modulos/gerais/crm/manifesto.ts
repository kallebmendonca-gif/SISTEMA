import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCrm = lazy(() => import('./telas/TelaCrm'));

export const manifestoCrm: ManifestoModulo = {
  id: 'crm',
  tipo: 'geral',
  nome: 'CRM',
  descricao: 'Relacionamento com os contatos e oportunidades.',
  icone: 'kanban',
  dependeDe: ['clientes'],
  permissoes: [{ chave: 'crm:oportunidade:ver', rotulo: 'Ver o CRM' }],
  rotas: [{ caminho: '/crm', permissao: 'crm:oportunidade:ver', componente: TelaCrm }],
  menu: () => [{ id: 'crm', rotulo: 'CRM', caminho: '/crm', icone: 'kanban', secao: 'operacao', permissao: 'crm:oportunidade:ver' }],
};
