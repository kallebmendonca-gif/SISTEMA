import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';
import { PERM_ATENDER, PERM_CANCELAR, PERM_CONFIGURAR, PERM_EMITIR, PERM_ENCAMINHAR, PERM_RELATORIO } from './servicos/codigosAtendimento';

const TelaAtender = lazy(() => import('./telas/TelaAtender'));
const TelaRecepcao = lazy(() => import('./telas/TelaRecepcao'));
const TelaAgenda = lazy(() => import('./telas/TelaAgenda'));
const TelaRelatorio = lazy(() => import('./telas/TelaRelatorio'));
const TelaConfiguracaoAtendimento = lazy(() => import('./telas/TelaConfiguracaoAtendimento'));

export const manifestoAtendimento: ManifestoModulo = {
  id: 'atendimento',
  tipo: 'geral',
  nome: 'Atendimento',
  descricao: 'Senhas, fila, guichês, agenda e painel da TV.',
  icone: 'headset',
  dependeDe: ['clientes'],
  permissoes: [
    { chave: PERM_EMITIR, rotulo: 'Recepção: emitir senhas, ver toda a fila e cuidar da agenda' },
    { chave: PERM_ATENDER, rotulo: 'Chamar e atender os clientes dos próprios setores' },
    { chave: PERM_ENCAMINHAR, rotulo: 'Encaminhar e mudar senhas de setor' },
    { chave: PERM_CANCELAR, rotulo: 'Cancelar senhas' },
    { chave: PERM_RELATORIO, rotulo: 'Ver o relatório' },
    { chave: PERM_CONFIGURAR, rotulo: 'Configurar setores, guichês, prioridades, equipe, horários e TV' },
  ],
  rotas: [
    { caminho: '/atendimento', permissao: PERM_ATENDER, componente: TelaAtender },
    { caminho: '/atendimento/recepcao', permissao: PERM_EMITIR, componente: TelaRecepcao },
    { caminho: '/atendimento/agenda', permissao: PERM_EMITIR, componente: TelaAgenda },
    { caminho: '/atendimento/relatorio', permissao: PERM_RELATORIO, componente: TelaRelatorio },
    { caminho: '/atendimento/configuracao', permissao: PERM_CONFIGURAR, componente: TelaConfiguracaoAtendimento },
  ],
  menu: () => [
    {
      id: 'atendimento',
      rotulo: 'Atendimento',
      caminho: '/atendimento',
      icone: 'headset',
      secao: 'relacionamento',
      permissao: PERM_ATENDER,
      subitens: [
        { id: 'atender', rotulo: 'Atender', caminho: '/atendimento', permissao: PERM_ATENDER },
        { id: 'recepcao', rotulo: 'Recepção', caminho: '/atendimento/recepcao', permissao: PERM_EMITIR },
        { id: 'agenda', rotulo: 'Agenda', caminho: '/atendimento/agenda', permissao: PERM_EMITIR },
        { id: 'relatorio', rotulo: 'Relatório', caminho: '/atendimento/relatorio', permissao: PERM_RELATORIO },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/atendimento/configuracao', permissao: PERM_CONFIGURAR, engrenagem: true },
      ],
    },
  ],
};
