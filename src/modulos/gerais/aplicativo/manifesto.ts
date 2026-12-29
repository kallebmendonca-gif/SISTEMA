import type { ManifestoModulo } from '../../../nucleo/tipos';

// o aplicativo de campo: versão (atualização obrigatória) e avisos
export const manifestoAplicativo: ManifestoModulo = {
  id: 'aplicativo',
  tipo: 'geral',
  nome: 'Aplicativo',
  descricao: 'Versão e avisos do aplicativo de campo.',
  icone: 'smartphone',
  dependeDe: ['clientes'],
  // sem permissões próprias: a entrada confere a de configurar clientes
  paraTodos: true,
  permissoes: [],
  // as seções dele ficam no Gestor; quem só configura o aplicativo chega por aqui
  rotas: [],
  menu: () => [
    {
      id: 'gestor',
      rotulo: 'Gestor',
      caminho: '/administrativo/gestor',
      icone: 'sliders',
      secao: 'escritorio',
      permissao: 'clientes:configuracao:editar',
      dentroDe: { item: 'rh' },
    },
  ],
};
