export type ModoTema = 'claro' | 'escuro';
export type DensidadeTema = 'confortavel' | 'compacta';

export interface ElementoSvgLogo {
  tag: 'rect' | 'path' | 'circle' | 'line' | 'polygon';
  atributos: Record<string, string | undefined>;
}

export interface LogoTema {
  tipo: 'svg' | 'url';
  url?: string;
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
  primitivos: Record<string, string>;
  semanticos: {
    claro: Record<string, string>;
    escuro: Record<string, string>;
  };
}
