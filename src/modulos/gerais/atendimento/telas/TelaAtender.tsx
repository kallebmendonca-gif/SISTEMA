import { useEffect, useRef, useState } from 'react';
import { Botao, BotaoPilula, EstadoCarregando, EstadoErro, Modal, Selecao } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { DadosSenha, NomeCliente } from '../componentes/DadosSenha';
import { ModalSenha, type SenhaAberta } from '../componentes/ModalSenha';
import { ModalSetor } from '../componentes/ModalSetor';
import { SalaEspera, type GomoSala } from '../componentes/SalaEspera';
import { formatarCronometro, formatarMinutos, minutosDesde, PERM_ENCAMINHAR, rotuloDe } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi, type AcaoAtual } from '../servicos/servicoAtendimentoApi';
import { useFila, useRelogio } from '../servicos/useFila';
import type { FilaDoDia, SenhaAtendimento } from '../tipos';

export default function TelaAtender() {
  const { dados, erro, ocupado, carregar, agir } = useFila();
  const [setor, definirSetor] = useEstadoGuardado('atendimento.atender.setor', '');

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!dados?.eu) return <EstadoCarregando />;

  const eu = dados.eu;
  const meus = dados.setores.filter((s) => eu.setores.includes(s.id));
  const escolhido = eu.setores.includes(setor) ? setor : '';
  const doSetor = (l: SenhaAtendimento[]) => l.filter((s) => eu.setores.includes(s.setor) && (!escolhido || s.setor === escolhido));
  const semLugar = !meus.length || !eu.guiche;

  return (
    <>
      <CabecalhoAtendimento
        titulo={semLugar ? 'Atender' : rotuloDe(dados.guiches, eu.guiche)}
        seletores={
          !semLugar && meus.length > 1 ? (
            <Selecao
              aria-label="Setor"
              className="w-56"
              valor={escolhido}
              aoMudar={definirSetor}
              opcoes={[{ valor: '', rotulo: 'Todos os meus setores' }, ...meus.map((s) => ({ valor: s.id, rotulo: s.rotulo }))]}
            />
          ) : undefined
        }
      />
      {semLugar ? (
        <div className="nova-espera">
          <SalaEspera dados={dados} fila={[]} ausentes={[]} gomos={[]} rotuloGomos="" apagado aoAbrir={() => undefined}>
            <p className="aviso">Você está sem setor ou guichê</p>
          </SalaEspera>
        </div>
      ) : (
        <Guiche dados={dados} atual={eu.atual} fila={doSetor(dados.fila)} ausentes={doSetor(dados.ausentes)} setor={escolhido} ocupado={ocupado} agir={agir} />
      )}
    </>
  );
}

/** o cliente da vez no disco e as ações em volta; atalhos: Espaço, R, I, F e A */
function Guiche({
  dados,
  atual,
  fila,
  ausentes,
  setor,
  ocupado,
  agir,
}: {
  dados: FilaDoDia;
  atual: SenhaAtendimento | null;
  fila: SenhaAtendimento[];
  ausentes: SenhaAtendimento[];
  setor: string;
  ocupado: boolean;
  agir: ReturnType<typeof useFila>['agir'];
}) {
  const podeEncaminhar = usePermissao(PERM_ENCAMINHAR) && dados.setores.filter((s) => s.ativo).length > 1;
  const agora = useRelogio(dados.agora, 1000);
  const [encaminhando, definirEncaminhando] = useState(false);
  const [confirmandoAusente, definirConfirmandoAusente] = useState(false);
  const [aberta, definirAberta] = useState<SenhaAberta | null>(null);
  const chamando = atual?.situacao === 'chamando';
  const proximo = fila[0];

  const chamar = () => void agir(() => servicoAtendimentoApi.chamar(setor || undefined));
  const fazer = (acao: AcaoAtual, sucesso?: string) => agir(() => servicoAtendimentoApi.agirNoAtual(acao), sucesso);
  const iniciar = () => void fazer('iniciar');
  const concluir = () => void fazer('concluir', 'Atendimento concluído');

  // o atalho faz só o que o botão da tela faria
  const atalhos = useRef<Record<string, (() => void) | undefined>>({});
  const livre = !ocupado && !encaminhando && !confirmandoAusente && !aberta;
  atalhos.current = !livre
    ? {}
    : {
        ' ': !atual && proximo ? chamar : undefined,
        r: chamando ? () => void fazer('repetir') : undefined,
        i: chamando ? iniciar : undefined,
        f: atual && !chamando ? concluir : undefined,
        a: chamando ? () => definirConfirmandoAusente(true) : undefined,
      };
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest('input, textarea, select, [contenteditable], [role=dialog], [role=menu]')) return;
      // Espaço em cima de um botão já o aciona
      if (e.key === ' ' && alvo?.closest('button, a')) return;
      const acao = atalhos.current[e.key.toLowerCase()];
      if (!acao) return;
      e.preventDefault();
      acao();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  const desde = atual && (atual.iniciadoEm ?? atual.chamadoEm);
  const segundos = desde ? (agora - new Date(desde).getTime()) / 1000 : 0;
  const gomos: GomoSala[] = [
    ...(chamando
      ? [
          { id: 'repetir', rotulo: 'Chamar de novo', icone: 'volume', dica: 'R', desabilitado: ocupado, aoClicar: () => void fazer('repetir') },
          { id: 'ausente', rotulo: 'Ausente', icone: 'x-circle', dica: 'A', desabilitado: ocupado, aoClicar: () => definirConfirmandoAusente(true) },
        ]
      : []),
    ...(atual && podeEncaminhar ? [{ id: 'encaminhar', rotulo: 'Encaminhar', icone: 'send', desabilitado: ocupado, aoClicar: () => definirEncaminhando(true) }] : []),
  ];
  const mostrado = atual ?? proximo;

  return (
    <div className={mostrado ? 'nova-espera com-lado' : 'nova-espera'}>
      <SalaEspera
        dados={dados}
        fila={fila}
        ausentes={ausentes}
        gomos={gomos}
        rotuloGomos="Ações"
        volta={atual ? (Math.max(0, segundos) % 60) / 60 : undefined}
        apagado={!mostrado}
        aoAbrir={(senha, lista) => definirAberta({ senha, lista })}
      >
        {atual ? (
          <>
            <p>{chamando ? 'Chamando' : 'Em atendimento'}</p>
            <strong>{atual.codigo}</strong>
            <time>{formatarCronometro(segundos)}</time>
            <BotaoPilula tom="papel" icone={chamando ? 'play' : 'check'} title={chamando ? 'I' : 'F'} disabled={ocupado} onClick={chamando ? iniciar : concluir}>
              {chamando ? 'Iniciar' : 'Concluir'}
            </BotaoPilula>
          </>
        ) : proximo ? (
          <>
            <p>Próximo</p>
            <strong>{proximo.codigo}</strong>
            <BotaoPilula tom="papel" icone="volume" title="Espaço" disabled={ocupado} onClick={chamar}>
              Chamar
            </BotaoPilula>
          </>
        ) : (
          <p className="aviso">Ninguém na fila</p>
        )}
      </SalaEspera>

      {mostrado && (
        <aside className="nova-painel heroi nova-vez" aria-label={atual ? 'Cliente em atendimento' : 'Próximo cliente'}>
          <h2>
            <NomeCliente senha={mostrado} />
          </h2>
          <DadosSenha
            senha={{ ...mostrado, guiche: null, atendente: null }}
            dados={dados}
            tempo={{ rotulo: atual ? 'Esperou' : 'Espera', valor: formatarMinutos(minutosDesde(mostrado.chegouEm, atual?.chamadoEm ? new Date(atual.chamadoEm).getTime() : agora)) }}
          />
        </aside>
      )}

      {aberta && <ModalSenha aberta={aberta} dados={dados} ocupado={ocupado} agir={agir} aoFechar={() => definirAberta(null)} />}
      {atual && encaminhando && (
        <ModalSetor
          senha={atual}
          titulo="Encaminhar"
          setores={dados.setores}
          ocupado={ocupado}
          aoFechar={() => definirEncaminhando(false)}
          aoConfirmar={(destino) =>
            void agir(() => servicoAtendimentoApi.agirNoAtual('encaminhar', destino), `Encaminhado para ${rotuloDe(dados.setores, destino)}`).then((certo) => certo && definirEncaminhando(false))
          }
        />
      )}
      {atual && (
        <Modal
          aberto={confirmandoAusente}
          aoFechar={() => definirConfirmandoAusente(false)}
          titulo={`${atual.codigo} não apareceu?`}
          tamanho="sm"
          rodape={
            <Botao variante="perigo" carregando={ocupado} onClick={() => void fazer('ausente').then(() => definirConfirmandoAusente(false))}>
              Marcar ausente
            </Botao>
          }
        >
          <p className="text-sm font-medium">{atual.nome}</p>
        </Modal>
      )}
    </div>
  );
}
