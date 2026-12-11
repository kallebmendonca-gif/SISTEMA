import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaEquipe = lazy(() => import('./telas/TelaEquipe'));
const TelaFichaPessoa = lazy(() => import('./telas/TelaFichaPessoa'));
const CartaoInicioRh = lazy(() => import('./componentes/CartaoInicioRh'));

export const manifestoRh: ManifestoModulo = {
  id: 'rh',
  tipo: 'geral',
  nome: 'RH',
  descricao: 'Cadastro único de equipe com vínculos de sistema, servidor, folha e parceiro.',
  icone: 'users',
  dependeDe: [],
  permissoes: [
    { chave: 'rh:equipe:ver', rotulo: 'Ver lista e ficha da equipe' },
    { chave: 'rh:acesso:ver', rotulo: 'Ver vínculo de acesso ao sistema' },
    { chave: 'rh:acesso:editar', rotulo: 'Ligar ou desligar acesso ao sistema' },
    { chave: 'rh:servidor:ver', rotulo: 'Ver vínculo de acesso ao servidor' },
    { chave: 'rh:servidor:editar', rotulo: 'Alterar vínculo de acesso ao servidor' },
    { chave: 'rh:folha:ver', rotulo: 'Ver vínculo e dados da folha' },
    { chave: 'rh:folha:editar', rotulo: 'Alterar vínculo da folha' },
    { chave: 'rh:parceiro:ver', rotulo: 'Ver vínculo de parceiro' },
    { chave: 'rh:parceiro:editar', rotulo: 'Alterar vínculo de parceiro' },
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
      rotulo: 'RH',
      caminho: '/rh',
      icone: 'users',
      secao: 'gestao',
      permissao: 'rh:equipe:ver',
    },
  ],
  cartoesInicio: [
    {
      id: 'inicio-rh',
      moduloId: 'rh',
      permissao: 'rh:equipe:ver',
      componente: CartaoInicioRh,
    },
  ],
  contribuicoes: {
    pendencias: [
      {
        id: 'pend-rh-servidor',
        moduloId: 'rh',
        titulo: 'Acesso ao servidor pendente de liberação',
        descricao: '1 pessoa da equipe aguarda criação de usuário no servidor-adv.',
        quantidade: 1,
        tom: 'alerta',
        caminho: '/rh/equipe/pes-10',
        permissao: 'rh:servidor:ver',
      },
    ],
  },
};
