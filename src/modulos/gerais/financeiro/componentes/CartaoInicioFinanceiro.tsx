import { Botao, CabecalhoCartao, Cartao, CorpoCartao, Selo } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';

export default function CartaoInicioFinanceiro() {
  const { irPara } = useNavegacao();

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Financeiro"
        acoes={<Selo tom="sucesso" icone="trending-up">DRE</Selo>}
      />
      <CorpoCartao className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-texto-suave">Competência</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">
              12/2026
            </p>
          </div>
          <div>
            <p className="text-xs text-texto-suave">Centros ativos</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">
              11
            </p>
          </div>
        </div>
        <Botao
          variante="secundaria"
          tamanho="sm"
          iconeDireita="arrow-right"
          onClick={() => irPara('/financeiro')}
        >
          Abrir financeiro
        </Botao>
      </CorpoCartao>
    </Cartao>
  );
}
