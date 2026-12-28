import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';
import { ContadorValidacao } from './componentes/ContadorValidacao';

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
  essencial: true,
  dependeDe: [],
  inicio: {
    permissao: 'clientes:validacao-app:executar',
    buscar: async (config) => (await import('./servicos/inicioClientes')).buscarInicioClientes(config),
  },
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
      secao: 'inicio',
      permissao: 'clientes:cliente:ver',
      subitens: [
        { id: 'lista', rotulo: 'Clientes', caminho: '/clientes' },
        { id: 'validacao', rotulo: 'Validação', caminho: '/clientes?aba=validacao', permissao: 'clientes:validacao-app:executar', fichaPor: 'cadastro', Contador: ContadorValidacao },
        { id: 'configuracoes', rotulo: 'Configuração', caminho: '/clientes?aba=configuracoes', permissao: 'clientes:configuracao:editar', engrenagem: true },
      ],
    },
  ],
};
