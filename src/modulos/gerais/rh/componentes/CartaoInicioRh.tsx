import { Botao, CabecalhoCartao, Cartao, CorpoCartao, Selo } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';

export default function CartaoInicioRh() {
  const { irPara } = useNavegacao();

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Equipe (RH)"
        acoes={<Selo tom="sucesso" icone="users">10 pessoas</Selo>}
      />
      <CorpoCartao className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-sm">
          <div>
            <p className="text-xs text-texto-suave">Com sistema</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">8</p>
          </div>
          <div>
            <p className="text-xs text-texto-suave">Em folha</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">8</p>
          </div>
          <div>
            <p className="text-xs text-texto-suave">Parceiros</p>
            <p className="font-titulo text-lg font-semibold text-texto tabular-nums">1</p>
          </div>
        </div>
        <Botao
          variante="secundaria"
          tamanho="sm"
          iconeDireita="arrow-right"
          onClick={() => irPara('/rh')}
        >
          Abrir equipe
        </Botao>
      </CorpoCartao>
    </Cartao>
  );
}
