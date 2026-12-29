import { useState } from 'react';
import { EstadoCarregando, EstadoErro } from '../../../../design-system';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { FaixaAgendados } from '../componentes/FaixaAgendados';
import { FormularioSenha } from '../componentes/FormularioSenha';
import { ModalAgendado } from '../componentes/ModalAgendado';
import { ModalSenha, type SenhaAberta } from '../componentes/ModalSenha';
import { SalaEspera, type GomoSala } from '../componentes/SalaEspera';
import { SeletorBase, useBaseEscolhida } from '../componentes/SeletorBase';
import { formatarMinutos, minutosDesde } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import { useFila, useRelogio } from '../servicos/useFila';
import type { Agendamento } from '../tipos';

export default function TelaRecepcao() {
  const [base, definirBase] = useBaseEscolhida();
  const { dados, erro, ocupado, carregar, agir } = useFila(base);
  const agora = useRelogio(dados?.agora);
  const [aberta, definirAberta] = useState<SenhaAberta | null>(null);
  const [agendado, definirAgendado] = useState<Agendamento | null>(null);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => (base ? definirBase('') : void carregar())} />;
  if (!dados) return <EstadoCarregando />;

  // no arco, cada guichê e quem está nele
  const gomos: GomoSala[] = dados.guiches.flatMap((g): GomoSala[] => {
    const nele = dados.emAtendimento.filter((s) => s.guiche === g.id);
    if (!nele.length) return g.ativo ? [{ id: g.id, rotulo: g.rotulo }] : [];
    return nele.map((s) => ({ id: s.id, rotulo: s.codigo, apoio: g.rotulo, aceso: true, dica: s.nome, aoClicar: () => definirAberta({ senha: s, lista: 'emAtendimento' }) }));
  });
  const maior = dados.fila.length ? Math.max(...dados.fila.map((s) => minutosDesde(s.chegouEm, agora))) : null;

  return (
    <>
      <CabecalhoAtendimento titulo="Recepção" seletores={<SeletorBase bases={dados.bases} valor={dados.base} aoMudar={definirBase} />} />
      <FaixaAgendados itens={dados.agenda} hora={dados.hora} aoAbrir={definirAgendado} />
      <div className="nova-espera com-emissao" data-com-faixa={dados.agenda.length > 0 || undefined}>
        <FormularioSenha key={dados.base} dados={dados} agir={agir} />
        <SalaEspera dados={dados} fila={dados.fila} ausentes={dados.ausentes} gomos={gomos} rotuloGomos="Guichês" apagado={!dados.fila.length} aoAbrir={(senha, lista) => definirAberta({ senha, lista })}>
          {maior === null ? (
            <p className="aviso">Ninguém na fila</p>
          ) : (
            <>
              <strong>{dados.fila.length}</strong>
              <p>na fila</p>
              <small>Maior espera: {formatarMinutos(maior)}</small>
            </>
          )}
        </SalaEspera>
      </div>
      {aberta && <ModalSenha aberta={aberta} dados={dados} ocupado={ocupado} agir={agir} aoFechar={() => definirAberta(null)} />}
      {agendado && (
        <ModalAgendado
          agendamento={agendado}
          setores={dados.setores}
          hoje={dados.hoje}
          hora={dados.hora}
          ocupado={ocupado}
          aoFechar={() => definirAgendado(null)}
          aoChegar={() => void agir(() => servicoAtendimentoApi.confirmarChegada(agendado.id), (s) => `Senha ${s.codigo}`).then((certo) => certo && definirAgendado(null))}
        />
      )}
    </>
  );
}
