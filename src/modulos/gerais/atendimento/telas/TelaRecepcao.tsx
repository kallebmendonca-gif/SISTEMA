import { Abas, Botao, COLUNA_CLIENTE_FILA, COLUNA_FILA, ClienteFila, EstadoCarregando, EstadoErro, Tabela, Coluna, Colunas } from '../../../../design-system';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { FormularioSenha } from '../componentes/FormularioSenha';
import { TabelaSenhas } from '../componentes/TabelaSenhas';
import { atrasado, rotuloDe } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import { useFila } from '../servicos/useFila';
import type { Agendamento } from '../tipos';

const ABAS = { fila: 'Fila', emAtendimento: 'Em atendimento', ausentes: 'Ausentes', agenda: 'Agendados' } as const;
type Aba = keyof typeof ABAS;

export default function TelaRecepcao() {
  const { dados, erro, ocupado, carregar, agir } = useFila();
  const [aba, definirAba] = useEstadoGuardado<Aba>('atendimento.recepcao.etapa', 'fila');

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!dados) return <EstadoCarregando />;

  const variosSetores = dados.setores.filter((s) => s.ativo).length > 1;

  return (
    <div className="space-y-5">
      <CabecalhoAtendimento titulo="Recepção" />
      <Colunas>
        <Coluna largura="22rem">
          <FormularioSenha dados={dados} agir={agir} />
        </Coluna>
        <Coluna>
          <Abas
            variante="etapas"
            itens={(Object.keys(ABAS) as Aba[]).map((id) => ({ id, rotulo: ABAS[id], contador: dados[id].length }))}
            ativa={aba}
            aoSelecionar={(id) => definirAba(id as Aba)}
          />
          {aba === 'agenda' ? (
            <Tabela
              dados={dados.agenda}
              obterChave={(a) => a.id}
              itensPorPagina={15}
              contagem={false}
              vazioTitulo="Ninguém agendado para hoje"
              colunas={[
                {
                  id: 'hora',
                  cabecalho: 'Horário',
                  renderizar: (a) => (
                    <span className={`font-semibold tabular-nums ${atrasado(a, dados.hoje, dados.hora) ? 'text-alerta' : ''}`}>{a.hora}</span>
                  ),
                },
                {
                  id: 'nome',
                  cabecalho: 'Cliente',
                  classeCelula: COLUNA_CLIENTE_FILA,
                  renderizar: (a) => <ClienteFila nome={a.nome} noCelular={variosSetores && rotuloDe(dados.setores, a.setor)} />,
                },
                ...(variosSetores
                  ? [
                      {
                        id: 'setor',
                        cabecalho: 'Setor',
                        classeCabecalho: COLUNA_FILA,
                        classeCelula: COLUNA_FILA,
                        renderizar: (a: Agendamento) => rotuloDe(dados.setores, a.setor),
                      },
                    ]
                  : []),
              ]}
              acoesLinha={(a) => (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="user-check"
                  disabled={ocupado}
                  onClick={() => void agir(() => servicoAtendimentoApi.confirmarChegada(a.id), (s) => `Senha ${s.codigo}`)}
                >
                  Confirmar chegada
                </Botao>
              )}
            />
          ) : (
            <TabelaSenhas key={aba} dados={dados} lista={aba} itens={dados[aba]} ocupado={ocupado} agir={agir} />
          )}
        </Coluna>
      </Colunas>
    </div>
  );
}
