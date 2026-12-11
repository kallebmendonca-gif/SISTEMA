import { Botao, CabecalhoCartao, Cartao, CorpoCartao, Selo, formatarMoedaBrl } from '../../../../design-system';
import { useContribuicoes } from '../../../../nucleo/modulos/pontos-extensao';
import { useNavegacao } from '../../../../nucleo/navegacao';

export default function CartaoInicioCobranca() {
  const { irPara } = useNavegacao();
  const origens = useContribuicoes('cobranca.origens');
  const valorTotal = origens.reduce((acc, o) => acc + o.valorPrevisto, 0);

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Cobrança"
        acoes={<Selo tom="alerta" icone="credit-card">{origens.length} origens</Selo>}
      />
      <CorpoCartao className="space-y-4">
        <div>
          <p className="text-xs text-texto-suave">Volume previsto nas origens ativas</p>
          <p className="mt-1 font-titulo text-2xl font-semibold text-texto tabular-nums">
            {formatarMoedaBrl(valorTotal)}
          </p>
        </div>
        <Botao
          variante="secundaria"
          tamanho="sm"
          iconeDireita="arrow-right"
          onClick={() => irPara('/cobranca')}
        >
          Abrir cobrança
        </Botao>
      </CorpoCartao>
    </Cartao>
  );
}
