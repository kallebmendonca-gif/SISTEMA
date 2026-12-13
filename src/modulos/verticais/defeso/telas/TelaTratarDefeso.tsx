import { useCallback, useEffect, useState } from 'react';
import {
  EstadoCarregando,
  EstadoErro,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { FichaCliente } from '../../../gerais/clientes/componentes/FichaCliente';
import { AbaPesqbrasil } from '../componentes/AbaPesqbrasil';
import {
  ID_ABA_PESQBRASIL,
  ID_ABA_TRATAR,
  ROTULO_ABA_PESQBRASIL,
  ROTULO_ABA_TRATAR,
} from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { EventoRequerimento, RequerimentoDefeso } from '../tipos';

/** Ficha do cliente aberta a partir da aba "A tratar" com a aba Pesqbrasil ativa. */
export default function TelaTratarDefeso() {
  const { ciclo, servicoId } = useParametrosRota<{
    ciclo: string;
    servicoId: string;
  }>();
  const { irPara } = useNavegacao();
  const { config } = useConfiguracao();
  const permissaoEditar = usePermissao('defeso:requerimento:editar');

  const [requerimento, definirRequerimento] =
    useState<RequerimentoDefeso | null>(null);
  const [historico, definirHistorico] = useState<EventoRequerimento[]>([]);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!servicoId) return;
    definirErroCarga(null);
    try {
      const r = await servicoDefesoApi.obterRequerimento(servicoId);
      definirRequerimento(r.requerimento);
      definirHistorico(r.historico);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [servicoId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }

  if (!requerimento) {
    return <EstadoCarregando variante="ficha" />;
  }

  const cicloId = ciclo || requerimento.ciclo;
  const rotuloCiclo =
    config.defeso.ciclos.find((c) => c.id === cicloId)?.rotulo ?? cicloId;
  const podeEditar =
    permissaoEditar && (requerimento.podeEditarServidor ?? true);

  const voltarParaTratar = () =>
    irPara(`/defeso/${cicloId}?aba=${ID_ABA_TRATAR}`);

  return (
    <FichaCliente
      clienteId={requerimento.clienteId}
      abaInicial={ID_ABA_PESQBRASIL}
      rotuloVoltar={ROTULO_ABA_TRATAR}
      aoVoltar={voltarParaTratar}
      trilha={[
        'Início',
        config.escritorio.rotulos.defeso ?? 'Defeso',
        `Ciclo ${rotuloCiclo}`,
        ROTULO_ABA_TRATAR,
        requerimento.nome,
      ]}
      abasExtras={[
        {
          id: ID_ABA_PESQBRASIL,
          rotulo: ROTULO_ABA_PESQBRASIL,
          icone: 'file-check',
          conteudo: (
            <AbaPesqbrasil
              requerimento={requerimento}
              historico={historico}
              rotuloCiclo={rotuloCiclo}
              podeEditar={podeEditar}
              aoVoltarCiclo={voltarParaTratar}
              aoRecarregar={carregar}
            />
          ),
        },
      ]}
    />
  );
}
