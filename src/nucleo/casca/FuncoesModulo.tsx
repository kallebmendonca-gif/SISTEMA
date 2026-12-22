import { LinhaFuncoes } from '../../design-system';
import { useNavegacao } from '../navegacao';
import type { FuncaoAberta } from './funcaoAtual';

/** as funções do módulo aberto, no alto da página; a engrenagem é a do módulo da função aberta */
export function FuncoesModulo({ aberta }: { aberta: FuncaoAberta }) {
  const { irPara } = useNavegacao();
  const { item, funcao } = aberta;
  const todas = item.subitens ?? [];
  const engrenagem = todas.find((s) => s.engrenagem && s.origem === funcao.origem);

  return (
    <LinhaFuncoes
      rotulo={item.rotulo}
      ativa={funcao.id}
      itens={todas
        .filter((s) => !s.engrenagem)
        .map((s) => ({
          id: s.id,
          rotulo: s.rotulo,
          contador: s.Contador && (
            <s.Contador exibir={(n) => <span className="text-xs font-normal tabular-nums">{n.toLocaleString('pt-BR')}</span>} />
          ),
        }))}
      aoSelecionar={(id) => irPara(todas.find((s) => s.id === id)!.caminho)}
      engrenagem={
        engrenagem && {
          rotulo: engrenagem.rotulo,
          ativa: engrenagem.id === funcao.id,
          aoClicar: () => irPara(engrenagem.caminho),
        }
      }
    />
  );
}
