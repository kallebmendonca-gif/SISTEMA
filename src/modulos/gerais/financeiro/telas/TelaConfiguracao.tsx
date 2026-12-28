import { useCallback, useEffect, useState } from 'react';
import { CabecalhoPagina, EstadoCarregando, EstadoErro, Mesa } from '../../../../design-system';
import type { SecaoMesa } from '../../../../design-system';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import { useNavegacao } from '../../../../nucleo/navegacao';
import TelaConfiguracaoCobranca, { type SecaoCobranca } from '../../cobranca/telas/TelaConfiguracaoCobranca';
import { pendenciasAutomaticas } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro } from '../tipos';
import TelaConfiguracaoFinanceiro, { type SecaoFinanceiro } from './TelaConfiguracaoFinanceiro';

type Secao = SecaoFinanceiro | SecaoCobranca;

const DA_COBRANCA: Array<SecaoMesa<SecaoCobranca>> = [
  { id: 'multa', rotulo: 'Multa e juros', icone: 'percent' },
  { id: 'atraso', rotulo: 'Atraso e abatimento', icone: 'clock' },
  { id: 'lembretes', rotulo: 'Lembretes', icone: 'bell' },
  { id: 'integracoes', rotulo: 'Integrações', icone: 'link' },
];
const ehDaCobranca = (id: Secao): id is SecaoCobranca => DA_COBRANCA.some((s) => s.id === id);

/** a Configuração do Financeiro e a da Cobrança numa mesa; quem alcança só uma vê só ela */
export default function TelaConfiguracao() {
  const financeiro = useModuloAlcancado('financeiro', 'financeiro:config:editar');
  const cobranca = useModuloAlcancado('cobranca', 'cobranca:config:editar');
  const { irPara, caminhoAtual, buscaAtual } = useNavegacao();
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
  const grupos: Array<{ titulo: string; secoes: Array<SecaoMesa<Secao>> }> = [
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
      titulo: 'Lançamentos automáticos',
      secoes: financeiro
        ? [
            { id: 'entra', rotulo: 'O cliente paga', icone: 'trending-up', pendentes: faltam.entra },
            { id: 'sai', rotulo: 'A equipe recebe', icone: 'users', pendentes: faltam.sai },
          ]
        : [],
    },
    { titulo: 'Cobrança', secoes: cobranca ? DA_COBRANCA : [] },
  ];
  const secoes = grupos.flatMap((g) => g.secoes);
  // a seção fica no endereço: atualizar a página ou mandar o link abre a mesma
  const pedida = new URLSearchParams(buscaAtual).get('secao');
  const ativa = (secoes.find((s) => s.id === pedida) ?? secoes[0])?.id;
  if (!ativa) return null;

  return (
    <>
      <CabecalhoPagina titulo="Configuração" trilha={['Início', 'Financeiro', 'Configuração']} aoVoltar={() => irPara(financeiro ? '/financeiro' : '/cobranca')} />
      <Mesa rotulo="Configuração" grupos={grupos} ativa={ativa} aoEscolher={(id) => irPara(`${caminhoAtual}?secao=${id}`, { substituir: true })}>
        {ehDaCobranca(ativa) ? (
          <TelaConfiguracaoCobranca secao={ativa} />
        ) : erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
        ) : cfg ? (
          <TelaConfiguracaoFinanceiro secao={ativa} original={cfg} aoSalvar={definirCfg} />
        ) : (
          <EstadoCarregando />
        )}
      </Mesa>
    </>
  );
}
