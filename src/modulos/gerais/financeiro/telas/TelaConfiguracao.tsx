import { useCallback, useEffect, useState } from 'react';
import { EstadoCarregando, EstadoErro } from '../../../../design-system';
import type { GrupoMesa, SecaoMesa } from '../../../../design-system';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import { useNavegacao } from '../../../../nucleo/navegacao';
import TelaConfiguracaoCobranca, { type SecaoCobranca } from '../../cobranca/telas/TelaConfiguracaoCobranca';
import TelaConfiguracaoComissoes, { type SecaoComissoes } from '../../comissoes/telas/TelaConfiguracaoComissoes';
import { pendenciasAutomaticas } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro } from '../tipos';
import TelaConfiguracaoFinanceiro, { type SecaoFinanceiro } from './TelaConfiguracaoFinanceiro';

type Secao = SecaoFinanceiro | SecaoCobranca | SecaoComissoes;

const DA_COBRANCA: Array<SecaoMesa<SecaoCobranca>> = [
  { id: 'multa', rotulo: 'Multa e juros', icone: 'percent' },
  { id: 'atraso', rotulo: 'Atraso e abatimento', icone: 'clock' },
  { id: 'restricao', rotulo: 'Negativação e protesto', icone: 'gavel' },
  { id: 'lembretes', rotulo: 'Lembretes', icone: 'bell' },
  { id: 'integracoes', rotulo: 'Integrações', icone: 'link' },
];
const DAS_COMISSOES: Array<SecaoMesa<SecaoComissoes>> = [
  { id: 'regras', rotulo: 'Regras', icone: 'percent' },
  { id: 'metas', rotulo: 'Faixas da meta', icone: 'target' },
  { id: 'datas', rotulo: 'Datas e cancelamento', icone: 'calendar' },
];
const ehDasComissoes = (id: Secao): id is SecaoComissoes => DAS_COMISSOES.some((s) => s.id === id);
const ehDaCobranca = (id: Secao): id is SecaoCobranca => DA_COBRANCA.some((s) => s.id === id);

/** a Configuração do Financeiro, da Cobrança e das Comissões numa mesa; cada um vê só as que alcança */
export default function TelaConfiguracao() {
  const financeiro = useModuloAlcancado('financeiro', 'financeiro:config:editar');
  const cobranca = useModuloAlcancado('cobranca', 'cobranca:config:editar');
  const comissoes = useModuloAlcancado('comissoes', 'comissoes:regra:editar');
  const { irPara, caminhoAtual } = useNavegacao();
  const [cfg, definirCfg] = useState<ConfiguracaoFinanceiro | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirCfg(await servicoFinanceiroApi.obterConfiguracao());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    if (financeiro) void carregar();
  }, [financeiro, carregar]);

  const faltam = cfg ? pendenciasAutomaticas(cfg) : { entra: 0, sai: 0 };
  const grupos: Array<GrupoMesa<Secao>> = [
    {
      titulo: 'Cadastros',
      secoes: financeiro
        ? [
            { id: 'contas', rotulo: 'Contas', icone: 'landmark' },
            { id: 'plano', rotulo: 'Plano de contas', icone: 'layers' },
            { id: 'centros', rotulo: 'Centros de custo', icone: 'building' },
          ]
        : [],
    },
    {
      titulo: 'Destino dos lançamentos',
      secoes: financeiro
        ? [
            { id: 'entra', rotulo: 'Recebimentos', icone: 'trending-up', pendentes: faltam.entra },
            { id: 'sai', rotulo: 'Pagamentos à equipe', icone: 'users', pendentes: faltam.sai },
          ]
        : [],
    },
    { titulo: 'Cobrança', secoes: cobranca ? DA_COBRANCA : [] },
    { titulo: 'Comissões', secoes: comissoes ? DAS_COMISSOES : [] },
  ];

  return (
    <PaginaConfiguracao trilha={['Financeiro']} aoVoltar={() => irPara(caminhoAtual.startsWith('/financeiro/comissoes') ? '/financeiro/comissoes' : financeiro ? '/financeiro' : '/cobranca')} grupos={grupos}>
      {(ativa) =>
        ehDaCobranca(ativa) ? (
          <TelaConfiguracaoCobranca secao={ativa} />
        ) : ehDasComissoes(ativa) ? (
          <TelaConfiguracaoComissoes secao={ativa} />
        ) : erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
        ) : cfg ? (
          <TelaConfiguracaoFinanceiro secao={ativa} original={cfg} aoSalvar={definirCfg} />
        ) : (
          <EstadoCarregando />
        )
      }
    </PaginaConfiguracao>
  );
}
