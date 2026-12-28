export type ModoTema = 'claro' | 'escuro';
export type DensidadeTema = 'confortavel' | 'compacta';

export interface ElementoSvgLogo {
  tag: 'rect' | 'path' | 'circle' | 'line' | 'polygon';
  atributos: Record<string, string | undefined>;
}

export interface TracadoLogo {
  viewBox: string;
  formas: string[];
  canetas: string[];
  espessura: number;
  // [início, duração] em segundos de cada caneta
  tempos: [number, number][];
}

export interface LogoTema {
  // mascara: imagem com fundo transparente pintada pela cor --cor-logo do tema (vale nos modos claro e escuro)
  tipo: 'svg' | 'url' | 'mascara';
  url?: string;
  // a marca inteira (emblema e nome), para a entrada; mesma regra de pintura do tipo
  urlCompleto?: string;
  // só o nome (sem o emblema), para compor com o emblema desenhado na entrada
  urlNome?: string;
  // emblema em vetor para a animação de entrada: cada caneta desenha a forma de mesmo índice
  tracado?: TracadoLogo;
  alt: string;
  viewBox?: string;
  elementos?: ElementoSvgLogo[];
}

export interface TemaEscritorio {
  id: string;
  nomeEscritorio: string;
  sigla: string;
  slogan: string;
  modoPadrao: ModoTema;
  densidade: DensidadeTema;
  raio: string;
  raioSm: string;
  raioLg: string;
  fonteBase: string;
  fonteTitulo: string;
  logo: LogoTema;
  /** o estado do mapa do Início: o arquivo de public/mapas; sem ele, o Início mostra só a lista das regiões */
  mapa?: string;
  primitivos: Record<string, string>;
  semanticos: {
    claro: Record<string, string>;
    escuro: Record<string, string>;
  };
}
