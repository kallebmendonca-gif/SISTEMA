import { useCallback, useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  EstadoCarregando,
  EstadoErro,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { AbaExtrato } from '../componentes/AbaExtrato';
import { AbaFluxoCaixa } from '../componentes/AbaFluxoCaixa';
import { AbaLancamentos } from '../componentes/AbaLancamentos';
import { AbaResultado } from '../componentes/AbaResultado';
import { AbaTesouraria } from '../componentes/AbaTesouraria';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro } from '../tipos';

const ABAS = {
  receber: 'A receber',
  pagar: 'A pagar',
  tesouraria: 'Tesouraria',
  fluxo: 'Fluxo de caixa',
  resultado: 'Resultado',
  extrato: 'Extrato',
} as const;
type AbaFinanceiro = keyof typeof ABAS;

export default function TelaFinanceiro() {
  const { irPara, buscaAtual } = useNavegacao();
  const podeEditar = usePermissao('financeiro:lancamento:editar');
  const podeConfigurar = usePermissao('financeiro:config:editar');
  const [cfg, definirCfg] = useState<ConfiguracaoFinanceiro | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  // a seção vem do menu lateral (?aba=)
  const daUrl = new URLSearchParams(buscaAtual).get('aba');
  const aba: AbaFinanceiro = daUrl && daUrl in ABAS ? (daUrl as AbaFinanceiro) : 'receber';

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirCfg(await servicoFinanceiroApi.obterConfiguracao());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo={ABAS[aba]}
        trilha={['Início', 'Financeiro', ABAS[aba]]}
        acoes={
          podeConfigurar ? (
            <Botao
              variante="secundaria"
              icone="settings"
              apenasIcone
              aria-label="Configuração"
              title="Configuração"
              onClick={() => irPara('/financeiro/configuracao')}
            />
          ) : undefined
        }
      />
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !cfg ? (
        <EstadoCarregando />
      ) : aba === 'receber' || aba === 'pagar' ? (
        <AbaLancamentos key={aba} tipo={aba === 'receber' ? 'receita' : 'despesa'} configuracao={cfg} podeEditar={podeEditar} />
      ) : aba === 'tesouraria' ? (
        <AbaTesouraria configuracao={cfg} podeEditar={podeEditar} />
      ) : aba === 'fluxo' ? (
        <AbaFluxoCaixa />
      ) : aba === 'extrato' ? (
        <AbaExtrato configuracao={cfg} />
      ) : (
        <AbaResultado configuracao={cfg} />
      )}
    </div>
  );
}
