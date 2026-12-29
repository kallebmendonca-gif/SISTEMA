import { useState } from 'react';
import { Botao, Modal, Selecao } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { formatarMinutos, minutosDesde, PERM_CANCELAR, PERM_ENCAMINHAR } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import { useRelogio, type useFila } from '../servicos/useFila';
import type { FilaDoDia, SenhaAtendimento } from '../tipos';
import { DadosSenha, NomeCliente } from './DadosSenha';

export type ListaSenha = 'fila' | 'emAtendimento' | 'ausentes';
export interface SenhaAberta {
  senha: SenhaAtendimento;
  lista: ListaSenha;
}

/** a senha escolhida na sala: quem é e o que se pode fazer com ela */
export function ModalSenha({ aberta: { senha: s, lista }, dados, ocupado, agir, aoFechar }: { aberta: SenhaAberta; dados: FilaDoDia; ocupado: boolean; agir: ReturnType<typeof useFila>['agir']; aoFechar: () => void }) {
  const podeMudarSetor = usePermissao(PERM_ENCAMINHAR) && lista === 'fila';
  const podeCancelar = usePermissao(PERM_CANCELAR) && lista !== 'ausentes';
  const agora = useRelogio(dados.agora);
  const [etapa, definirEtapa] = useState<'dados' | 'setor' | 'cancelar'>('dados');
  const [setor, definirSetor] = useState('');
  const outros = dados.setores.filter((x) => x.ativo && x.id !== s.setor);
  const fazer = (acao: () => Promise<unknown>, sucesso: string) => void agir(acao, sucesso).then((certo) => certo && aoFechar());

  if (etapa === 'setor')
    return (
      <Modal
        aberto
        aoFechar={aoFechar}
        titulo={`Mudar ${s.codigo} de setor`}
        tamanho="sm"
        rodape={
          <Botao icone="send" disabled={!setor} carregando={ocupado} onClick={() => fazer(() => servicoAtendimentoApi.mudarSetor(s.id, setor), `${s.codigo} mudou de setor`)}>
            Mudar de setor
          </Botao>
        }
      >
        <Selecao rotulo="Setor" placeholder="Escolha" valor={setor} aoMudar={definirSetor} opcoes={outros.map((x) => ({ valor: x.id, rotulo: x.rotulo }))} />
      </Modal>
    );
  if (etapa === 'cancelar')
    return (
      <Modal
        aberto
        aoFechar={aoFechar}
        titulo={`Cancelar a senha ${s.codigo}?`}
        tamanho="sm"
        rodape={
          <Botao variante="perigo" carregando={ocupado} onClick={() => fazer(() => servicoAtendimentoApi.cancelarSenha(s.id), 'Senha cancelada')}>
            Cancelar senha
          </Botao>
        }
      >
        <p className="text-sm font-medium">{s.nome}</p>
      </Modal>
    );

  const desde = { fila: s.chegouEm, emAtendimento: s.iniciadoEm ?? s.chamadoEm, ausentes: s.encerradoEm }[lista];
  const rotuloTempo = { fila: 'Espera', emAtendimento: s.iniciadoEm ? 'Em atendimento há' : 'Chamado há', ausentes: 'Ausente há' }[lista];
  const devolver = (aoFim: boolean) => fazer(() => servicoAtendimentoApi.devolver(s.id, aoFim), `${s.codigo} voltou para a fila`);
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={s.codigo}
      tamanho="sm"
      rodape={
        lista === 'ausentes' ? (
          <>
            <Botao variante="secundaria" disabled={ocupado} onClick={() => devolver(true)}>
              Voltar ao fim da fila
            </Botao>
            <Botao icone="undo-2" carregando={ocupado} onClick={() => devolver(false)}>
              Voltar ao lugar
            </Botao>
          </>
        ) : (podeCancelar || (podeMudarSetor && outros.length > 0)) ? (
          <>
            {podeCancelar && (
              <Botao variante="fantasma" icone="x-circle" onClick={() => definirEtapa('cancelar')}>
                Cancelar senha
              </Botao>
            )}
            {podeMudarSetor && outros.length > 0 && (
              <Botao variante="secundaria" icone="send" onClick={() => definirEtapa('setor')}>
                Mudar de setor
              </Botao>
            )}
          </>
        ) : undefined
      }
    >
      <div className="space-y-4">
        <p>
          <NomeCliente senha={s} className="text-xl font-medium" />
        </p>
        <DadosSenha senha={s} dados={dados} tempo={desde ? { rotulo: rotuloTempo, valor: formatarMinutos(minutosDesde(desde, agora)) } : undefined} />
      </div>
    </Modal>
  );
}
