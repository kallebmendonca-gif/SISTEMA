import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  BeneficioDp,
  ConfiguracaoDp,
  FaixaInss,
  FaixaIrrf,
  Folha,
  ItemFolha,
  PayloadOcorrencia,
  PessoaDp,
  ResumoFolha,
  TipoFolha,
} from '../tipos';

type ConfiguracaoServidor = Omit<ConfiguracaoDp, 'beneficios' | 'inss' | 'irrf'> & {
  beneficios: Array<Omit<BeneficioDp, 'chave'>>;
  inss: Array<Omit<FaixaInss, 'chave'>>;
  irrf: Array<Omit<FaixaIrrf, 'chave'>>;
};

let seq = 0;
const chave = (p: string) => `${p}-${(seq += 1)}`;

/** as listas da configuração ganham chave para a tela */
function paraTela(c: ConfiguracaoServidor): ConfiguracaoDp {
  return {
    ...c,
    beneficios: c.beneficios.map((b) => ({ ...b, chave: b.id ?? chave('ben') })),
    inss: c.inss.map((f) => ({ ...f, chave: chave('inss') })),
    irrf: c.irrf.map((f) => ({ ...f, chave: chave('irrf') })),
  };
}

export type CamposItemFolha = Partial<
  Pick<
    ItemFolha,
    | 'salario'
    | 'bonificacao'
    | 'gratificacao'
    | 'outrosProventos'
    | 'faltasDias'
    | 'atrasosHoras'
    | 'horasExtras'
    | 'outrosDescontos'
    | 'adiantamento'
    | 'inss'
    | 'irrf'
    | 'fgts'
    | 'avos'
    | 'observacao'
  >
>;

export const servicoDpApi = {
  async obterConfiguracao() {
    return paraTela(await requisitarApi<ConfiguracaoServidor>('/dp/configuracao'));
  },
  async salvarConfiguracao(c: ConfiguracaoDp) {
    const corpo = {
      ...c,
      beneficios: c.beneficios.map(({ chave: _c, ...b }) => b),
      inss: c.inss.map(({ chave: _c, ...f }) => f),
      irrf: c.irrf.map(({ chave: _c, ...f }) => f),
    };
    return paraTela(await requisitarApi<ConfiguracaoServidor>('/dp/configuracao', { metodo: 'PUT', corpo }));
  },
  listarPessoas() {
    return requisitarApi<{ itens: PessoaDp[] }>('/dp/pessoas');
  },
  salvarBeneficios(pessoaId: string, beneficios: string[]) {
    return requisitarApi<PessoaDp>(`/dp/pessoas/${pessoaId}/beneficios`, { metodo: 'PUT', corpo: { beneficios } });
  },
  registrarOcorrencia(pessoaId: string, payload: PayloadOcorrencia) {
    return requisitarApi<PessoaDp>(`/dp/pessoas/${pessoaId}/ocorrencias`, { metodo: 'POST', corpo: payload });
  },
  excluirOcorrencia(id: string) {
    return requisitarApi<PessoaDp>(`/dp/ocorrencias/${id}`, { metodo: 'DELETE' });
  },
  listarFolhas() {
    return requisitarApi<{ itens: ResumoFolha[] }>('/dp/folhas');
  },
  abrirFolha(mes: string, tipo: TipoFolha) {
    return requisitarApi<Folha>('/dp/folhas', { metodo: 'POST', corpo: { mes, tipo } });
  },
  obterFolha(id: string) {
    return requisitarApi<Folha>(`/dp/folhas/${id}`);
  },
  salvarItem(folhaId: string, pessoaId: string, campos: CamposItemFolha) {
    return requisitarApi<Folha>(`/dp/folhas/${folhaId}/itens/${pessoaId}`, { metodo: 'PATCH', corpo: campos });
  },
  fecharFolha(id: string, pagamentoEm: string) {
    return requisitarApi<Folha>(`/dp/folhas/${id}/fechar`, { metodo: 'POST', corpo: { pagamentoEm } });
  },
  reabrirFolha(id: string) {
    return requisitarApi<Folha>(`/dp/folhas/${id}/reabrir`, { metodo: 'POST' });
  },
  async excluirFolha(id: string) {
    await requisitarApi(`/dp/folhas/${id}`, { metodo: 'DELETE' });
  },
};
