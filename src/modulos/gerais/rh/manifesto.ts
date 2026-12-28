import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaEquipe = lazy(() => import('./telas/TelaEquipe'));
const TelaFichaPessoa = lazy(() => import('./telas/TelaFichaPessoa'));

export const manifestoRh: ManifestoModulo = {
  id: 'rh',
  tipo: 'geral',
  nome: 'Administrativo',
  descricao: 'RH: cadastro da equipe, acessos, folha e promoções.',
  icone: 'users',
  essencial: true,
  dependeDe: [],
  permissoes: [
    { chave: 'rh:equipe:ver', rotulo: 'Ver lista e ficha da equipe' },
    {
      chave: 'rh:equipe:editar',
      rotulo: 'Cadastrar e editar pessoas da equipe',
    },
    { chave: 'rh:acesso:ver', rotulo: 'Ver vínculo de acesso ao sistema' },
    { chave: 'rh:acesso:editar', rotulo: 'Ligar ou desligar acesso ao sistema' },
    { chave: 'rh:servidor:ver', rotulo: 'Ver vínculo de acesso ao servidor' },
    { chave: 'rh:servidor:editar', rotulo: 'Alterar vínculo de acesso ao servidor' },
    { chave: 'rh:folha:ver', rotulo: 'Ver vínculo e dados da folha' },
    { chave: 'rh:folha:editar', rotulo: 'Alterar vínculo da folha' },
  ],
  rotas: [
    { caminho: '/rh', permissao: 'rh:equipe:ver', componente: TelaEquipe },
    {
      caminho: '/rh/equipe/:pessoaId',
      permissao: 'rh:equipe:ver',
      componente: TelaFichaPessoa,
    },
  ],
  menu: () => [
    {
      id: 'rh',
      rotulo: 'Administrativo',
      caminho: '/rh',
      icone: 'users',
      secao: 'escritorio',
      permissao: 'rh:equipe:ver',
      // com o Departamento Pessoal ligado, os dois viram seções do Administrativo
      subitens: [{ id: 'equipe', rotulo: 'RH', caminho: '/rh', permissao: 'rh:equipe:ver' }],
    },
  ],
};
