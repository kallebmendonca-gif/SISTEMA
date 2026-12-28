import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';
import { resolverVerticaisRecursosAtivos } from './servicos/codigosRecursos';

const TelaListaRecursos = lazy(() => import('./telas/TelaListaRecursos'));
const TelaRecursoCliente = lazy(() => import('./telas/TelaRecursoCliente'));
const TelaConfiguracaoRecurso = lazy(() => import('./telas/TelaConfiguracaoRecurso'));

/**
 * Manifesto do módulo Recursos e acertos.
 *
 * Os componentes `ListaRecursos`, `RecursoCliente` e `ConfiguracaoRecurso` recebem
 * `modulo: 'defeso' | 'previdenciario'` por propriedade.
 */
export const manifestoRecursos: ManifestoModulo = {
  id: 'recursos',
  tipo: 'geral',
  nome: 'Recursos e acertos',
  descricao: 'Tratamento de notificações, acertos, recursos e quebras de contrato.',
  icone: 'file-check',
  dependeDe: ['clientes', 'rh'],
  inicio: {
    permissao: 'recursos:processo:ver',
    buscar: async (config) => (await import('./servicos/inicioRecursos')).buscarInicioRecursos(config),
  },
  permissoes: [
    { chave: 'recursos:processo:ver', rotulo: 'Ver os casos' },
    { chave: 'recursos:processo:editar', rotulo: 'Tratar os casos' },
    { chave: 'recursos:config:editar', rotulo: 'Configurar notificações e critérios' },
    {
      chave: 'recursos:pagamento:confirmar',
      rotulo: 'Confirmar o pagamento do Recurso vendido pelo Closer',
    },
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
        rotulo: 'Recursos e acertos',
        caminho: `/recursos/${primeiroVertical}`,
        icone: 'file-check',
        secao: 'casos',
        permissao: 'recursos:processo:ver',
      },
    ];
  },
};
