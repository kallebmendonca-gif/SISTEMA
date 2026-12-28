import { Abas } from '../../design-system';
import { useNavegacao } from '../navegacao';
import type { FuncaoAberta } from './funcaoAtual';

/** as funções do módulo aberto, em abas no alto da página; a Configuração é a última, a do módulo da função aberta ou a única que houver */
export function FuncoesModulo({ aberta }: { aberta: FuncaoAberta }) {
  const { irPara } = useNavegacao();
  const { item, funcao } = aberta;
  const todas = item.subitens ?? [];
  const configuracao = todas.find((s) => s.engrenagem && s.origem === funcao.origem) ?? todas.find((s) => s.engrenagem);
  const visiveis = [...todas.filter((s) => !s.engrenagem), ...(configuracao ? [configuracao] : [])];
  // uma só função: o título do topo já diz onde se está
  if (visiveis.length < 2) return null;

  return (
    <nav aria-label={item.rotulo} className="mb-5">
      <Abas
        ativa={funcao.id}
        aoSelecionar={(id) => irPara(visiveis.find((s) => s.id === id)!.caminho)}
        itens={visiveis.map((s) => ({
          id: s.id,
          rotulo: s.rotulo,
          icone: s.engrenagem ? 'settings' : undefined,
          contador: s.Contador && <s.Contador exibir={(n) => <>{n.toLocaleString('pt-BR')}</>} />,
        }))}
      />
    </nav>
  );
}
