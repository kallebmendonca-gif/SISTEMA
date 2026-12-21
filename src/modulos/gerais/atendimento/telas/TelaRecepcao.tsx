import { useState } from 'react';
import { Abas, Botao, EstadoCarregando, EstadoErro, Tabela } from '../../../../design-system';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { FormularioSenha } from '../componentes/FormularioSenha';
import { TabelaSenhas } from '../componentes/TabelaSenhas';
import { atrasado, rotuloDe } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import { useFila } from '../servicos/useFila';

const ABAS = { fila: 'Fila', emAtendimento: 'Em atendimento', ausentes: 'Ausentes', agenda: 'Agendados' } as const;
type Aba = keyof typeof ABAS;

export default function TelaRecepcao() {
  const { dados, erro, ocupado, carregar, agir } = useFila();
  const [aba, definirAba] = useState<Aba>('fila');

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!dados) return <EstadoCarregando />;

  return (
    <div className="space-y-5">
      <CabecalhoAtendimento titulo="Recepção" />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <FormularioSenha dados={dados} agir={agir} />
        <div className="min-w-0 space-y-4">
          <Abas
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
                { id: 'nome', cabecalho: 'Cliente', renderizar: (a) => <span className="font-medium">{a.nome}</span> },
                { id: 'setor', cabecalho: 'Setor', renderizar: (a) => rotuloDe(dados.setores, a.setor) },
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
        </div>
      </div>
    </div>
  );
}
