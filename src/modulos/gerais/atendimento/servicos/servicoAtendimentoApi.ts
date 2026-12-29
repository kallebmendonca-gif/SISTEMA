import { ErroApi, requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  AgendaPeriodo,
  ConfiguracaoAtendimento,
  DadosAgendamento,
  DadosSenha,
  FilaDoDia,
  PayloadConfiguracaoAtendimento,
  PessoaPeloCpf,
  RelatorioAtendimento,
  SenhaAtendimento,
  SenhaEmitida,
} from '../tipos';

const BASE = '/atendimento';
const daBase = (base?: string, junto = '?') => (base ? `${junto}base=${encodeURIComponent(base)}` : '');
const postar = <T = void>(caminho: string, corpo: unknown = {}) => requisitarApi<T>(`${BASE}${caminho}`, { metodo: 'POST', corpo });

export type AcaoAtual = 'repetir' | 'iniciar' | 'concluir' | 'ausente' | 'encaminhar';
export type AcaoAgendamento = 'faltou' | 'cancelar' | 'reabrir';

export const servicoAtendimentoApi = {
  /** sem a base, a de onde a pessoa atende */
  obterFila: (base?: string) => requisitarApi<FilaDoDia>(`${BASE}/fila${daBase(base)}`),
  consultarCpf: (cpf: string, base: string) => requisitarApi<PessoaPeloCpf>(`${BASE}/cpf/${cpf}${daBase(base)}`),
  emitirSenha: (d: DadosSenha) => postar<SenhaEmitida>('/senhas', d),
  devolver: (id: string, aoFim: boolean) => postar(`/senhas/${id}/devolver`, { aoFim }),
  cancelarSenha: (id: string) => postar(`/senhas/${id}/cancelar`),
  mudarSetor: (id: string, setor: string) => postar(`/senhas/${id}/redirecionar`, { setor }),
  chamar: (setor?: string) => postar<SenhaAtendimento>('/chamar', setor ? { setor } : {}),
  agirNoAtual: (acao: AcaoAtual, setor?: string) =>
    postar<{ atual: SenhaAtendimento | null }>(`/atual/${acao}`, setor ? { setor } : {}),

  obterAgenda: (dia: string, base?: string) => requisitarApi<AgendaPeriodo>(`${BASE}/agenda?de=${dia}&ate=${dia}${daBase(base, '&')}`),
  salvarAgendamento: (d: DadosAgendamento, id?: string) =>
    requisitarApi<{ id: string }>(`${BASE}/agenda${id ? `/${id}` : ''}`, { metodo: id ? 'PATCH' : 'POST', corpo: d }),
  confirmarChegada: (id: string) => postar<SenhaEmitida>(`/agenda/${id}/chegou`),
  agirNoAgendamento: (id: string, acao: AcaoAgendamento) => postar(`/agenda/${id}/${acao}`),

  obterRelatorio: (de: string, ate: string, base?: string) =>
    requisitarApi<RelatorioAtendimento>(`${BASE}/relatorio?de=${de}&ate=${ate}${daBase(base, '&')}`),

  obterConfiguracao: (base?: string) => requisitarApi<ConfiguracaoAtendimento>(`${BASE}/configuracao${daBase(base)}`),
  salvarConfiguracao: (corpo: PayloadConfiguracaoAtendimento) =>
    requisitarApi<ConfiguracaoAtendimento>(`${BASE}/configuracao`, { metodo: 'PUT', corpo }),
  ligarBase: (base: string) => postar<ConfiguracaoAtendimento>('/bases', { base }),
  situarBase: (base: string, ativa: boolean) => postar<ConfiguracaoAtendimento>(`/bases/${base}/${ativa ? 'ligar' : 'desligar'}`),
  gerarNovoLink: (base: string) => postar<{ token: string }>(`/painel/novo-link${daBase(base)}`),
  /** o vídeo vai direto do navegador para o armazenamento */
  async enviarVideo(arquivo: File, base: string) {
    const v = await postar<{ id: string; ext: string; url: string }>('/painel/videos', { tipo: arquivo.type, tamanho: arquivo.size });
    const r = await fetch(v.url, {
      method: 'PUT',
      headers: { 'Content-Type': arquivo.type, 'Cache-Control': 'max-age=31536000' },
      body: arquivo,
    }).catch(() => null);
    if (!r?.ok) throw new ErroApi(r?.status ?? 0, 'envio', 'Não foi possível enviar o vídeo.');
    return postar<ConfiguracaoAtendimento>(`/painel/videos/${v.id}${daBase(base)}`, { ext: v.ext, rotulo: arquivo.name.replace(/\.[^.]+$/, '') });
  },
  removerVideo: (id: string, base: string) => requisitarApi<ConfiguracaoAtendimento>(`${BASE}/painel/videos/${id}${daBase(base)}`, { metodo: 'DELETE' }),
};
