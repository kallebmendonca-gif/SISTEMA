import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';
import { resolverVerticaisRecursosAtivos } from './servicos/codigosRecursos';

const TelaListaRecursos = lazy(() => import('./telas/TelaListaRecursos'));
const TelaRecursoCliente = lazy(() => import('./telas/TelaRecursoCliente'));
const TelaConfiguracaoRecurso = lazy(() => import('./telas/TelaConfiguracaoRecurso'));

/**
 * Manifesto do módulo Recurso.
 *
 * Os componentes `ListaRecursos`, `RecursoCliente` e `ConfiguracaoRecurso` recebem
 * `modulo: 'defeso' | 'previdenciario'` por propriedade. Caso o Recurso passe a ser
 * uma seção dentro de cada vertical, basta mover o registro dessas rotas para os
 * manifestos de Defeso e Previdenciário passando o vertical fixo, sem alterar as telas.
 */
export const manifestoRecursos: ManifestoModulo = {
  id: 'recursos',
  tipo: 'geral',
  nome: 'Recursos',
  descricao: 'Gestão de requerimentos pendentes e quebras de contrato.',
  icone: 'file-check',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'recursos:processo:ver', rotulo: 'Visualizar fila de recursos' },
    { chave: 'recursos:processo:receber', rotulo: 'Confirmar recebimento de encaminhamentos' },
    { chave: 'recursos:processo:editar', rotulo: 'Protocolar e atualizar recursos' },
    { chave: 'recursos:config:editar', rotulo: 'Configurar motivos e critérios do recurso' },
  ],
  rotas: [
    {
      caminho: '/recursos',
      permissao: 'recursos:processo:ver',
      componente: TelaListaRecursos,
    },
    // Importante: /configuracao precisa vir antes de /:recursoId
    {
      caminho: '/recursos/:modulo/configuracao',
      permissao: 'recursos:config:editar',
      componente: TelaConfiguracaoRecurso,
    },
    {
      caminho: '/recursos/:modulo/:recursoId',
      permissao: 'recursos:processo:ver',
      componente: TelaRecursoCliente,
    },
    {
      caminho: '/recursos/:modulo',
      permissao: 'recursos:processo:ver',
      componente: TelaListaRecursos,
    },
  ],
  menu: (config) => {
    const primeiroVertical = resolverVerticaisRecursosAtivos(
      config.escritorio.modulosAtivos ?? [],
    )[0];
    return [
      {
        id: 'recursos',
        rotulo: 'Recursos',
        caminho: `/recursos/${primeiroVertical}`,
        icone: 'file-check',
        secao: 'operacao',
        permissao: 'recursos:processo:ver',
      },
    ];
  },
};
