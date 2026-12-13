import { useMemo } from 'react';
import { Abas, Botao, CabecalhoPagina } from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';

export type AbaModuloFinanceiro =
  | 'resultado'
  | 'lancamentos'
  | 'relatorio'
  | 'repasses';

const ROTAS_ABA: Record<AbaModuloFinanceiro, string> = {
  resultado: '/financeiro',
  lancamentos: '/financeiro/lancamentos',
  relatorio: '/financeiro/relatorio',
  repasses: '/financeiro/repasses',
};

export interface PropriedadesNavegacaoFinanceiro {
  ativa: AbaModuloFinanceiro;
}

export function NavegacaoFinanceiro({
  ativa,
}: PropriedadesNavegacaoFinanceiro) {
  const { irPara } = useNavegacao();
  const podeVerDre = usePermissao('financeiro:dre:ver');
  const podeVerCustos = usePermissao('financeiro:custos:ver');
  const podeConfigurar = usePermissao('financeiro:config:editar');

  const abas = useMemo<ItemAba[]>(() => {
    const lista: ItemAba[] = [];
    if (podeVerDre) {
      lista.push({ id: 'resultado', rotulo: 'Resultado' });
    }
    if (podeVerCustos) {
      lista.push({ id: 'lancamentos', rotulo: 'Lançamentos' });
    }
    if (podeVerDre) {
      lista.push({ id: 'relatorio', rotulo: 'Entradas e saídas' });
    }
    if (podeVerCustos) {
      lista.push({ id: 'repasses', rotulo: 'Repasses' });
    }
    return lista;
  }, [podeVerDre, podeVerCustos]);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Financeiro"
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

      {abas.length > 0 && (
        <Abas
          itens={abas}
          ativa={ativa}
          aoSelecionar={(id) => {
            const destino = ROTAS_ABA[id as AbaModuloFinanceiro];
            if (destino) irPara(destino);
          }}
        />
      )}
    </div>
  );
}
