import { useCallback, useEffect, useState } from 'react';
import { EstadoCarregando, EstadoErro } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro } from '../tipos';
import { AbaLancamentos } from './AbaLancamentos';

/** as receitas que não são parcela de cliente, dentro do Receber */
export function OutrasReceitas({ aoMudar }: { aoMudar: () => void }) {
  const podeEditar = usePermissao('financeiro:lancamento:editar');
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
    void carregar();
  }, [carregar]);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!cfg) return <EstadoCarregando />;
  return <AbaLancamentos tipo="receita" configuracao={cfg} podeEditar={podeEditar} dentro aoMudar={aoMudar} />;
}
