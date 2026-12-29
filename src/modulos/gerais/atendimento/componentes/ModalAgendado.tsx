import { Botao, mascararCpf, mascararTelefone, Modal, Selo, type TomSemantico } from '../../../../design-system';
import { atrasado, rotuloDe } from '../servicos/codigosAtendimento';
import type { AcaoAgendamento } from '../servicos/servicoAtendimentoApi';
import type { Agendamento, ItemConfiguracao } from '../tipos';

export function situacaoAgendado(a: Agendamento, hoje: string, hora: string): { tom: TomSemantico; rotulo: string } {
  if (a.situacao === 'chegou') return { tom: 'sucesso', rotulo: a.codigo ? `Chegou · ${a.codigo}` : 'Chegou' };
  if (a.situacao === 'faltou') return { tom: 'perigo', rotulo: 'Faltou' };
  if (a.situacao === 'cancelado') return { tom: 'neutro', rotulo: 'Cancelado' };
  return atrasado(a, hoje, hora) ? { tom: 'alerta', rotulo: 'Atrasado' } : { tom: 'info', rotulo: 'Marcado' };
}

/** quem tem hora marcada, com o que se pode fazer agora */
export function ModalAgendado({
  agendamento: a,
  setores,
  hoje,
  hora,
  ocupado,
  aoChegar,
  aoAgir,
  aoEditar,
  aoFechar,
}: {
  agendamento: Agendamento;
  setores: ItemConfiguracao[];
  hoje: string;
  hora: string;
  ocupado: boolean;
  aoChegar: () => void;
  /** só na Agenda */
  aoAgir?: (acao: AcaoAgendamento, sucesso: string) => void;
  aoEditar?: () => void;
  aoFechar: () => void;
}) {
  const s = situacaoAgendado(a, hoje, hora);
  const marcado = a.situacao === 'marcado';
  const reabre = !marcado && a.situacao !== 'chegou' && a.dia >= hoje;
  const linhas = [
    ['Setor', setores.filter((x) => x.ativo).length > 1 && rotuloDe(setores, a.setor)],
    ['CPF', a.cpf && mascararCpf(a.cpf)],
    ['Telefone', a.telefone && mascararTelefone(a.telefone)],
    ['Observação', a.observacao],
  ].filter(([, v]) => v);
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={a.hora}
      rodape={
        marcado ? (
          <>
            {aoAgir && (
              <Botao variante="fantasma" icone="x-circle" disabled={ocupado} onClick={() => aoAgir('cancelar', 'Agendamento cancelado')}>
                Cancelar
              </Botao>
            )}
            {aoAgir && a.dia <= hoje && (
              <Botao variante="secundaria" disabled={ocupado} onClick={() => aoAgir('faltou', 'Falta registrada')}>
                Faltou
              </Botao>
            )}
            {aoEditar && (
              <Botao variante="secundaria" icone="edit" disabled={ocupado} onClick={aoEditar}>
                Editar
              </Botao>
            )}
            {a.dia === hoje && (
              <Botao icone="user-check" carregando={ocupado} onClick={aoChegar}>
                Confirmar chegada
              </Botao>
            )}
          </>
        ) : reabre && aoAgir ? (
          <Botao variante="secundaria" icone="undo-2" carregando={ocupado} onClick={() => aoAgir('reabrir', 'Agendamento reaberto')}>
            Remarcar no mesmo horário
          </Botao>
        ) : undefined
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-xl font-medium">{a.nome}</p>
          <Selo tom={s.tom}>{s.rotulo}</Selo>
        </div>
        <dl className="nova-dados">
          {linhas.map(([rotulo, valor]) => (
            <div key={String(rotulo)} className={rotulo === 'Observação' ? 'larga' : undefined}>
              <dt>{rotulo}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
