import { useState } from 'react';
import { Bloco, Botao, CabecalhoCartao, Cartao, CorpoCartao, Modal, Selecao, Selo, useAviso } from '../../../../design-system';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { BaseAtendimento, ConfiguracaoAtendimento } from '../tipos';

/** onde há atendimento com senha: cada ação vale na hora */
export function CartaoBases({ configuracao, aoMudar }: { configuracao: ConfiguracaoAtendimento; aoMudar: (c: ConfiguracaoAtendimento) => void }) {
  const { notificar } = useAviso();
  const [ocupado, definirOcupado] = useState(false);
  const [incluindo, definirIncluindo] = useState(false);
  const [escolhida, definirEscolhida] = useState('');
  const [desligando, definirDesligando] = useState<BaseAtendimento | null>(null);
  const { bases, basesDisponiveis } = configuracao;

  async function fazer(acao: () => Promise<ConfiguracaoAtendimento>, sucesso: string) {
    definirOcupado(true);
    try {
      aoMudar(await acao());
      notificar({ tom: 'sucesso', titulo: sucesso });
      definirIncluindo(false);
      definirEscolhida('');
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível concluir' });
    }
    definirDesligando(null);
    definirOcupado(false);
  }

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Bases"
        acoes={
          basesDisponiveis.length > 0 && (
            <Botao icone="plus" tamanho="sm" onClick={() => definirIncluindo(true)}>
              Base
            </Botao>
          )
        }
      />
      <CorpoCartao>
        <ul className="space-y-2">
          {bases.map((b) => (
            <Bloco key={b.id} como="li" className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate font-medium">{b.rotulo}</span>
              <Selo tom={b.ativa ? 'sucesso' : 'neutro'}>{b.ativa ? 'Ativa' : 'Desativada'}</Selo>
              <Botao
                variante="fantasma"
                tamanho="sm"
                disabled={ocupado}
                onClick={() => (b.ativa ? definirDesligando(b) : void fazer(() => servicoAtendimentoApi.situarBase(b.id, true), `${b.rotulo} ativada`))}
              >
                {b.ativa ? 'Desativar' : 'Ativar'}
              </Botao>
            </Bloco>
          ))}
        </ul>
      </CorpoCartao>
      <Modal
        aberto={incluindo}
        aoFechar={() => definirIncluindo(false)}
        titulo="Nova base"
        tamanho="sm"
        rodape={
          <Botao icone="plus" carregando={ocupado} disabled={!escolhida} onClick={() => void fazer(() => servicoAtendimentoApi.ligarBase(escolhida), 'Base incluída')}>
            Incluir
          </Botao>
        }
      >
        <Selecao rotulo="Base" placeholder="Escolha" valor={escolhida} aoMudar={definirEscolhida} opcoes={basesDisponiveis.map((b) => ({ valor: b.id, rotulo: b.rotulo }))} />
      </Modal>
      <Modal
        aberto={desligando !== null}
        aoFechar={() => definirDesligando(null)}
        titulo={`Desativar ${desligando?.rotulo ?? ''}?`}
        tamanho="sm"
        rodape={
          <Botao variante="perigo" carregando={ocupado} onClick={() => void fazer(() => servicoAtendimentoApi.situarBase(desligando!.id, false), 'Base desativada')}>
            Desativar
          </Botao>
        }
      >
        <p className="text-sm">A base deixa de emitir senhas e a TV dela para de atualizar.</p>
      </Modal>
    </Cartao>
  );
}
