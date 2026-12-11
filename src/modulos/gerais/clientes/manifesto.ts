import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaClientes = lazy(() => import('./telas/TelaClientes'));
const TelaFormularioCliente = lazy(
  () => import('./telas/TelaFormularioCliente'),
);
const TelaFichaCliente = lazy(() => import('./telas/TelaFichaCliente'));

export const manifestoClientes: ManifestoModulo = {
  id: 'clientes',
  tipo: 'geral',
  nome: 'Clientes',
  descricao: 'Cadastro único de clientes, Senha Gov e validação do APP.',
  icone: 'user-check',
  dependeDe: [],
  permissoes: [
    { chave: 'clientes:cliente:ver', rotulo: 'Consultar clientes' },
    { chave: 'clientes:cliente:criar', rotulo: 'Cadastrar clientes' },
    { chave: 'clientes:cliente:editar', rotulo: 'Editar clientes' },
    { chave: 'clientes:senhagov:ver', rotulo: 'Visualizar Senha Gov' },
    {
      chave: 'clientes:validacao-app:executar',
      rotulo: 'Validar cadastros do APP',
    },
    {
      chave: 'clientes:configuracao:editar',
      rotulo: 'Configurar módulo Clientes',
    },
  ],
  rotas: [
    {
      caminho: '/clientes',
      permissao: 'clientes:cliente:ver',
      componente: TelaClientes,
    },
    {
      caminho: '/clientes/novo',
      permissao: 'clientes:cliente:criar',
      componente: TelaFormularioCliente,
    },
    {
      caminho: '/clientes/:clienteId',
      permissao: 'clientes:cliente:ver',
      componente: TelaFichaCliente,
    },
    {
      caminho: '/clientes/:clienteId/editar',
      permissao: 'clientes:cliente:editar',
      componente: TelaFormularioCliente,
    },
  ],
  menu: () => [
    {
      id: 'clientes',
      rotulo: 'Clientes',
      caminho: '/clientes',
      icone: 'user-check',
      secao: 'operacao',
      permissao: 'clientes:cliente:ver',
    },
  ],
  contribuicoes: {
    pendencias: [
      {
        id: 'pend-clientes-validacao-app',
        moduloId: 'clientes',
        titulo: 'Cadastros do APP aguardando validação',
        descricao: 'Fila de validação em Clientes',
        quantidade: 9,
        tom: 'alerta',
        caminho: '/clientes',
        permissao: 'clientes:validacao-app:executar',
      },
    ],
  },
};
