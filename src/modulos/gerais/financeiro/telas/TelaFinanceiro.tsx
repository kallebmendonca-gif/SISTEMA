import { useCallback, useEffect, useState } from 'react';
import {
  CabecalhoPagina,
  EstadoCarregando,
  EstadoErro,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import { guardarEstado } from '../../../../nucleo/navegacao/estadoGuardado';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { AbaBancos } from '../componentes/AbaBancos';
import { AbaLancamentos } from '../componentes/AbaLancamentos';
import { AbaResultado } from '../componentes/AbaResultado';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import { VisaoGeral } from '../componentes/VisaoGeral';
import type { ConfiguracaoFinanceiro } from '../tipos';

const ABAS = { geral: 'Visão geral', receber: 'Receber', pagar: 'Pagar', bancos: 'Bancos', resultado: 'Resultado' } as const;
type AbaFinanceiro = keyof typeof ABAS;
/** os endereços de antes das quatro áreas */
const ANTIGAS: Record<string, { aba: AbaFinanceiro; parte: string }> = {
  tesouraria: { aba: 'bancos', parte: 'transferencias' },
  extrato: { aba: 'bancos', parte: 'pendente' },
  fluxo: { aba: 'resultado', parte: 'fluxo' },
  dre: { aba: 'resultado', parte: 'dre' },
};

export default function TelaFinanceiro() {
  const { buscaAtual, irPara } = useNavegacao();
  const temCobranca = useModuloAlcancado('cobranca', 'cobranca:parcela:ver');
  const podeEditar = usePermissao('financeiro:lancamento:editar');
  const [cfg, definirCfg] = useState<ConfiguracaoFinanceiro | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  // a função vem da linha do alto (?aba=)
  const daUrl = new URLSearchParams(buscaAtual).get('aba');
  const antiga = ANTIGAS[daUrl ?? ''];
  const aba: AbaFinanceiro = daUrl && daUrl in ABAS ? (daUrl as AbaFinanceiro) : (antiga?.aba ?? 'geral');

  // com a Cobrança, o Receber é o dela, que traz também estas receitas; endereço antigo vai para o atual
  const destino = aba === 'receber' && temCobranca ? '/cobranca' : antiga ? `/financeiro?aba=${aba}` : null;
  useEffect(() => {
    if (!destino) return;
    if (antiga) guardarEstado(`${antiga.aba}.parte`, antiga.parte);
    irPara(destino, { substituir: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destino]);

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
      {aba !== 'geral' && <CabecalhoPagina titulo={ABAS[aba]} trilha={['Início', 'Financeiro', ABAS[aba]]} />}
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !cfg || destino ? (
        <EstadoCarregando />
      ) : aba === 'geral' ? (
        <VisaoGeral configuracao={cfg} podeEditar={podeEditar} />
      ) : aba === 'receber' || aba === 'pagar' ? (
        <AbaLancamentos key={aba} tipo={aba === 'receber' ? 'receita' : 'despesa'} configuracao={cfg} podeEditar={podeEditar} />
      ) : aba === 'bancos' ? (
        <AbaBancos configuracao={cfg} podeEditar={podeEditar} />
      ) : (
        <AbaResultado configuracao={cfg} />
      )}
    </div>
  );
}
