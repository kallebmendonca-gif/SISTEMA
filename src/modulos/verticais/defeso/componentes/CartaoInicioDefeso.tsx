import { Botao, CabecalhoCartao, Cartao, CorpoCartao, Selo } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';

export default function CartaoInicioDefeso() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const ciclos = config.defeso.ciclos;
  const cicloPrincipal = ciclos[ciclos.length - 1];
  const ciclosComCampanha = ciclos.filter((c) => c.campanha?.ativa).length;

  return (
    <Cartao>
      <CabecalhoCartao
        titulo={config.escritorio.rotulos.defeso ?? 'Defeso'}
        acoes={
          <Selo tom="marca" icone="waves">
            {ciclos.length} ciclos
          </Selo>
        }
      />
      <CorpoCartao className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-texto-suave">Ciclos em operação</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">
              {ciclos.map((c) => c.id).join(', ')}
            </p>
          </div>
          <div>
            <p className="text-xs text-texto-suave">Campanhas ligadas</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">
              {ciclosComCampanha}
            </p>
          </div>
        </div>
        {cicloPrincipal && (
          <Botao
            variante="secundaria"
            tamanho="sm"
            iconeDireita="arrow-right"
            onClick={() => irPara(`/defeso/${cicloPrincipal.id}`)}
          >
            Abrir {cicloPrincipal.rotulo}
          </Botao>
        )}
      </CorpoCartao>
    </Cartao>
  );
}
