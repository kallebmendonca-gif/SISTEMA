export type ModoTema = 'claro' | 'escuro';
export type DensidadeTema = 'confortavel' | 'compacta';

export interface ElementoSvgLogo {
  tag: 'rect' | 'path' | 'circle' | 'line' | 'polygon';
  atributos: Record<string, string | undefined>;
}

export interface LogoTema {
  // mascara: imagem com fundo transparente pintada pela cor --cor-logo do tema (vale nos modos claro e escuro)
  tipo: 'svg' | 'url' | 'mascara';
  url?: string;
  // a marca inteira (emblema e nome), para a entrada; mesma regra de pintura do tipo
  urlCompleto?: string;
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
