import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCrm = lazy(() => import('./telas/TelaCrm'));

export const manifestoCrm: ManifestoModulo = {
  id: 'crm',
  tipo: 'geral',
  nome: 'Hub de Relacionamento',
  descricao: 'Relacionamento com os contatos e oportunidades.',
  icone: 'kanban',
  dependeDe: ['clientes'],
  permissoes: [{ chave: 'crm:oportunidade:ver', rotulo: 'Ver o Hub de Relacionamento' }],
  rotas: [{ caminho: '/crm', permissao: 'crm:oportunidade:ver', componente: TelaCrm }],
  menu: () => [{ id: 'crm', rotulo: 'Hub de Relacionamento', caminho: '/crm', icone: 'kanban', secao: 'relacionamento', permissao: 'crm:oportunidade:ver' }],
};
