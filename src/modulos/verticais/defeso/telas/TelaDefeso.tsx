import { useEffect, useMemo } from 'react';
import { CabecalhoPagina, EstadoVazio, Selecao } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { FilaDefeso } from '../componentes/FilaDefeso';
import { VisaoGeralDefeso } from '../componentes/VisaoGeralDefeso';
import { guardarCicloAtualDefeso, lerCicloAtualDefeso } from '../servicos/cicloAtualDefeso';
import { ID_ABA_REQUERIMENTOS, rotuloCiclo } from '../servicos/codigosDefeso';

/** o Defeso num ciclo: a visão geral e a fila de requerimentos */
export default function TelaDefeso() {
  const { config } = useConfiguracao();
  const { irPara, buscaAtual } = useNavegacao();
  const parametros = useParametrosRota<{ ciclo: string }>();
  const nomeDoModulo = config.escritorio.rotulos.defeso ?? 'Defeso';

  // o mais novo primeiro
  const ciclos = useMemo(
    () => [...config.defeso.ciclos].sort((a, b) => b.id.localeCompare(a.id)),
    [config.defeso.ciclos],
  );
  // sem ciclo no endereço (vindo do menu), abre o último escolhido
  const guardado = lerCicloAtualDefeso();
  const ciclo =
    ciclos.find((c) => c.id === parametros.ciclo) ?? ciclos.find((c) => c.id === guardado) ?? ciclos[0];

  useEffect(() => {
    if (!ciclo) return;
    guardarCicloAtualDefeso(ciclo.id);
    if (parametros.ciclo !== ciclo.id) irPara(`/defeso/${ciclo.id}${buscaAtual}`, { substituir: true });
  }, [ciclo, parametros.ciclo, irPara, buscaAtual]);

  if (!ciclo) {
    return (
      <div className="space-y-6">
        <CabecalhoPagina titulo={nomeDoModulo} />
        <EstadoVazio icone="waves" titulo="Nenhum ciclo configurado" />
      </div>
    );
  }

  const naFila = new URLSearchParams(buscaAtual).get('aba') === ID_ABA_REQUERIMENTOS;
  return (
    <>
      <CabecalhoPagina
        titulo={naFila ? 'Requerimentos' : 'Visão geral'}
        trilha={[nomeDoModulo]}
        seletores={
          ciclos.length > 1 ? (
            <Selecao
              aria-label="Ciclo"
              opcoes={ciclos.map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) }))}
              valor={ciclo.id}
              aoMudar={(id) => irPara(`/defeso/${id}${buscaAtual}`)}
            />
          ) : undefined
        }
      />
      {naFila ? <FilaDefeso ciclo={ciclo} /> : <VisaoGeralDefeso key={ciclo.id} ciclo={ciclo} />}
    </>
  );
}
