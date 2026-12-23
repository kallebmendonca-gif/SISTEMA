import { requisitarApi } from '../../../../../nucleo/servicos/api/clienteApi';

/** Versão do aplicativo de campo: abaixo da mínima ele trava e pede para atualizar. */
export interface VersaoAplicativo {
  versaoMinima: number;
  versaoAtual: number;
  versaoNome: string;
  /** APK de 64 bits (o principal) */
  apkUrl: string;
  /** APK de 32 bits, para celulares mais antigos */
  apkUrl32: string;
  novidades: string;
  /** o aplicativo oferece fotografar o contrato assinado em papel */
  contratoPapel: boolean;
}

export interface AvisoAplicativo {
  id: string;
  titulo: string;
  texto: string;
  tom: 'info' | 'alerta';
  ativo: boolean;
  /** ISO; null: até ser desativado */
  ate: string | null;
  regiaoId: string | null;
  regiaoNome: string | null;
  criadoEm: string;
  criadoPorNome: string | null;
}

export interface PayloadAviso {
  titulo?: string;
  texto?: string;
  tom?: 'info' | 'alerta';
  ativo?: boolean;
  /** AAAA-MM-DD (vale até o fim do dia) ou '' para sem fim */
  ate?: string;
  regiaoId?: string;
}

interface VersaoDto {
  versao_minima?: number;
  versao_atual?: number;
  versao_nome?: string;
  apk_url?: string;
  apk_url_32?: string;
  novidades?: string;
  contrato_papel?: boolean;
}

interface AvisoDto {
  id: string;
  titulo: string;
  texto?: string | null;
  tom?: string;
  ativo?: boolean;
  ate?: string | null;
  regiao_id?: string | null;
  regiao_nome?: string | null;
  criado_em: string;
  criado_por_nome?: string | null;
}

function mapearVersao(dto: VersaoDto | undefined): VersaoAplicativo {
  return {
    versaoMinima: Number(dto?.versao_minima ?? 0),
    versaoAtual: Number(dto?.versao_atual ?? 0),
    versaoNome: dto?.versao_nome ?? '',
    apkUrl: dto?.apk_url ?? '',
    apkUrl32: dto?.apk_url_32 ?? '',
    novidades: dto?.novidades ?? '',
    contratoPapel: dto?.contrato_papel === true,
  };
}

export function mapearAviso(dto: AvisoDto): AvisoAplicativo {
  return {
    id: dto.id,
    titulo: dto.titulo,
    texto: dto.texto ?? '',
    tom: dto.tom === 'alerta' ? 'alerta' : 'info',
    ativo: dto.ativo !== false,
    ate: dto.ate ?? null,
    regiaoId: dto.regiao_id ?? null,
    regiaoNome: dto.regiao_nome ?? null,
    criadoEm: dto.criado_em,
    criadoPorNome: dto.criado_por_nome ?? null,
  };
}

/** Data do formulário (AAAA-MM-DD) → fim do dia no horário de Brasília. */
export function fimDoDia(data: string): string {
  return data ? `${data}T23:59:59-03:00` : '';
}

function corpoAviso(p: PayloadAviso) {
  const corpo: Record<string, unknown> = {};
  if (p.titulo !== undefined) corpo.titulo = p.titulo;
  if (p.texto !== undefined) corpo.texto = p.texto;
  if (p.tom !== undefined) corpo.tom = p.tom;
  if (p.ativo !== undefined) corpo.ativo = p.ativo;
  if (p.ate !== undefined) corpo.ate = fimDoDia(p.ate);
  if (p.regiaoId !== undefined) corpo.regiao_id = p.regiaoId || null;
  return corpo;
}

export const aplicativoApi = {
  async obterVersao(): Promise<VersaoAplicativo> {
    return mapearVersao(await requisitarApi<VersaoDto>('/configuracao/aplicativo'));
  },

  async salvarVersao(v: VersaoAplicativo): Promise<VersaoAplicativo> {
    return mapearVersao(
      await requisitarApi<VersaoDto>('/configuracao/aplicativo', {
        metodo: 'PUT',
        corpo: {
          versao_minima: v.versaoMinima,
          versao_atual: v.versaoAtual,
          versao_nome: v.versaoNome,
          apk_url: v.apkUrl,
          apk_url_32: v.apkUrl32,
          novidades: v.novidades,
        },
      }),
    );
  },

  /** muda só esta opção: a versão publicada fica como está */
  async salvarContratoPapel(ligado: boolean): Promise<boolean> {
    const dto = await requisitarApi<VersaoDto>('/configuracao/aplicativo', {
      metodo: 'PUT',
      corpo: { contrato_papel: ligado },
    });
    return mapearVersao(dto).contratoPapel;
  },

  async listarAvisos(): Promise<AvisoAplicativo[]> {
    const r = await requisitarApi<{ avisos?: AvisoDto[] }>('/avisos-app');
    return (r?.avisos ?? []).map(mapearAviso);
  },

  async criarAviso(p: PayloadAviso): Promise<void> {
    await requisitarApi('/avisos-app', { metodo: 'POST', corpo: corpoAviso(p) });
  },

  async atualizarAviso(id: string, p: PayloadAviso): Promise<void> {
    await requisitarApi(`/avisos-app/${id}`, { metodo: 'PATCH', corpo: corpoAviso(p) });
  },

  async excluirAviso(id: string): Promise<void> {
    await requisitarApi(`/avisos-app/${id}`, { metodo: 'DELETE' });
  },
};
