import { Botao, CabecalhoCartao, Cartao, CorpoCartao, Selo } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';

export default function CartaoInicioPrevidenciario() {
  const { irPara } = useNavegacao();

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Previdenciário"
        acoes={<Selo tom="info" icone="scale">Ativo</Selo>}
      />
      <CorpoCartao className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-texto-suave">Em análise INSS</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">
              37
            </p>
          </div>
          <div>
            <p className="text-xs text-texto-suave">Exigências abertas</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">
              5
            </p>
          </div>
        </div>
        <Botao
          variante="secundaria"
          tamanho="sm"
          iconeDireita="arrow-right"
          onClick={() => irPara('/previdenciario')}
        >
          Abrir previdenciário
        </Botao>
      </CorpoCartao>
    </Cartao>
  );
}
