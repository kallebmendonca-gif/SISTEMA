import { useEffect, useMemo, useState } from 'react';
import {
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoVazio,
  Kpi,
  ModeloLista,
  Selecao,
  Selo,
} from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import {
  ABAS_CAMPANHA_DEFESO,
  ConteudoAbaCampanha,
} from '../campanha/AbasCampanha';

const ROTULOS_CAMPOS_CICLO: Record<string, string> = {
  tipoCobranca: 'Tipo Metade / Manutenção',
  classificacao: 'Classificação do pescador',
  portaria: 'Portaria vigente',
  coordenador: 'Coordenador',
  dadosComplementares: 'Dados complementares',
};

const ETAPAS_ESTEIRA = [
  '1. Cadastro',
  '2. Liberação',
  '3. Requerimento',
  '4. Benefício',
  '5. Valor a pagar',
  '6. Pagamentos',
];

export default function TelaDefeso() {
  const { ciclo: cicloParametro } = useParametrosRota<{ ciclo: string }>();
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const podeVerCampanha = usePermissao('defeso:campanha:ver');
  const podeVerPagamentos = usePermissao('defeso:pagamento:ver');

  const ciclos = config.defeso.ciclos;
  const cicloAtual = useMemo(() => {
    if (cicloParametro) {
      const encontrado = ciclos.find((c) => c.id === cicloParametro);
      if (encontrado) return encontrado;
    }
    return ciclos[ciclos.length - 1] ?? ciclos[0];
  }, [ciclos, cicloParametro]);

  const campanhaLigada = Boolean(cicloAtual?.campanha?.ativa);

  const abasDisponiveis = useMemo<ItemAba[]>(() => {
    const fixas: ItemAba[] = [
      { id: 'clientes', rotulo: 'Clientes e Esteira', icone: 'users' },
    ];
    if (campanhaLigada && podeVerCampanha) {
      fixas.push(...ABAS_CAMPANHA_DEFESO);
    }
    return fixas;
  }, [campanhaLigada, podeVerCampanha]);

  const [abaAtiva, definirAbaAtiva] = useState('clientes');

  useEffect(() => {
    const existe = abasDisponiveis.some((aba) => aba.id === abaAtiva);
    if (!existe) {
      definirAbaAtiva('clientes');
    }
  }, [abasDisponiveis, abaAtiva]);

  if (!cicloAtual) {
    return <EstadoVazio icone="waves" titulo="Nenhum ciclo configurado" />;
  }

  return (
    <ModeloLista
      titulo={cicloAtual.rotulo}
      trilha={[
        config.escritorio.rotulos.defeso ?? 'Defeso',
        cicloAtual.rotulo,
      ]}
      acoes={
        <div className="flex flex-wrap items-center gap-2.5">
          <Selo
            tom={campanhaLigada ? 'marca' : 'neutro'}
            icone={campanhaLigada ? 'target' : 'layers'}
          >
            {campanhaLigada ? 'Campanha ativa' : 'Operação padrão'}
          </Selo>
          <div className="w-48">
            <Selecao
              aria-label="Selecionar ciclo"
              valor={cicloAtual.id}
              aoMudar={(id) => irPara(`/defeso/${id}`)}
              opcoes={ciclos.map((c) => ({
                valor: c.id,
                rotulo: c.rotulo,
              }))}
            />
          </div>
        </div>
      }
      abas={{
        ativa: abaAtiva,
        aoSelecionar: definirAbaAtiva,
        itens: abasDisponiveis,
      }}
      kpis={
        abaAtiva === 'clientes' ? (
          <>
            <Kpi rotulo="Ciclo" valor={cicloAtual.id} icone="calendar" />
            <Kpi
              rotulo="Campos ativos"
              valor={cicloAtual.campos.length}
              tom="info"
              icone="sliders"
            />
            <Kpi
              rotulo="Campanha"
              valor={campanhaLigada ? 'Ativa' : 'Inativa'}
              tom={campanhaLigada ? 'marca' : 'neutro'}
              icone="target"
            />
            <Kpi
              rotulo="Pagamentos"
              valor={podeVerPagamentos ? 'Liberado' : 'Restrito'}
              tom={podeVerPagamentos ? 'sucesso' : 'neutro'}
              icone="wallet"
            />
          </>
        ) : null
      }
    >
      {abaAtiva === 'clientes' && (
        <div className="space-y-5">
          <Cartao>
            <CabecalhoCartao titulo={`Esteira — ${cicloAtual.rotulo}`} />
            <CorpoCartao className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {ETAPAS_ESTEIRA.map((etapa) => (
                  <div
                    key={etapa}
                    className="rounded-padrao border border-borda bg-superficie-elevada/50 px-3 py-2.5 text-center text-xs font-medium text-texto"
                  >
                    {etapa}
                  </div>
                ))}
              </div>

              <div className="border-t border-borda pt-4">
                <p className="text-xs font-medium text-texto-suave">
                  Campos do ciclo
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {cicloAtual.campos.map((campo) => (
                    <Selo key={campo} tom="info" icone="sliders">
                      {ROTULOS_CAMPOS_CICLO[campo] ?? campo}
                    </Selo>
                  ))}
                </div>
              </div>
            </CorpoCartao>
          </Cartao>

          <EstadoVazio icone="waves" titulo="Nenhum registro encontrado" />
        </div>
      )}

      {abaAtiva.startsWith('campanha-') && (
        <ConteudoAbaCampanha abaId={abaAtiva} ciclo={cicloAtual} />
      )}
    </ModeloLista>
  );
}
