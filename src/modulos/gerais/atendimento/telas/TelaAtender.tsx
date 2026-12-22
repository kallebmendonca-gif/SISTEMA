import { useEffect, useRef, useState } from 'react';
import {
  Abas,
  Botao,
  Cartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Modal,
  Selecao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { ModalSetor } from '../componentes/ModalSetor';
import { NomeCliente, TabelaSenhas } from '../componentes/TabelaSenhas';
import { formatarCronometro, formatarMinutos, minutosDesde, PERM_ENCAMINHAR, rotuloDe } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi, type AcaoAtual } from '../servicos/servicoAtendimentoApi';
import { useFila, useRelogio } from '../servicos/useFila';
import type { FilaDoDia, SenhaAtendimento } from '../tipos';

export default function TelaAtender() {
  const { dados, erro, ocupado, carregar, agir } = useFila();
  const [setor, definirSetor] = useState('');
  const [aba, definirAba] = useState<'fila' | 'ausentes'>('fila');

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!dados?.eu) return <EstadoCarregando />;

  const eu = dados.eu;
  const meus = dados.setores.filter((s) => eu.setores.includes(s.id));
  const escolhido = eu.setores.includes(setor) ? setor : '';
  const doSetor = (l: SenhaAtendimento[]) => l.filter((s) => eu.setores.includes(s.setor) && (!escolhido || s.setor === escolhido));
  const listas = { fila: doSetor(dados.fila), ausentes: doSetor(dados.ausentes) };

  return (
    <div className="space-y-5">
      <CabecalhoAtendimento titulo="Atender" />
      {!meus.length || !eu.guiche ? (
        <EstadoVazio icone="headset" titulo="Você está sem setor ou guichê" descricao="Fale com o gestor." />
      ) : (
        <>
          <PainelAtual dados={dados} atual={eu.atual} guiche={rotuloDe(dados.guiches, eu.guiche)} naFila={listas.fila.length} setor={escolhido} ocupado={ocupado} agir={agir} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Abas
              itens={[
                { id: 'fila', rotulo: 'Fila', contador: listas.fila.length },
                { id: 'ausentes', rotulo: 'Ausentes', contador: listas.ausentes.length },
              ]}
              ativa={aba}
              aoSelecionar={(id) => definirAba(id as typeof aba)}
            />
            {meus.length > 1 && (
              <Selecao
                aria-label="Setor"
                className="w-56"
                valor={escolhido}
                aoMudar={definirSetor}
                opcoes={[{ valor: '', rotulo: 'Todos os meus setores' }, ...meus.map((s) => ({ valor: s.id, rotulo: s.rotulo }))]}
              />
            )}
          </div>
          <TabelaSenhas key={aba} dados={dados} lista={aba} itens={listas[aba]} ocupado={ocupado} agir={agir} />
        </>
      )}
    </div>
  );
}

/** o cliente da vez e as ações do momento; atalhos: Espaço, R, I, F e A */
function PainelAtual({
  dados,
  atual,
  guiche,
  naFila,
  setor,
  ocupado,
  agir,
}: {
  dados: FilaDoDia;
  atual: SenhaAtendimento | null;
  guiche: string;
  naFila: number;
  setor: string;
  ocupado: boolean;
  agir: ReturnType<typeof useFila>['agir'];
}) {
  const podeEncaminhar = usePermissao(PERM_ENCAMINHAR) && dados.setores.filter((s) => s.ativo).length > 1;
  const agora = useRelogio(dados.agora, 1000);
  const [encaminhando, definirEncaminhando] = useState(false);
  const [confirmandoAusente, definirConfirmandoAusente] = useState(false);
  const chamando = atual?.situacao === 'chamando';

  const chamar = () => void agir(() => servicoAtendimentoApi.chamar(setor || undefined));
  const fazer = (acao: AcaoAtual, sucesso?: string) => agir(() => servicoAtendimentoApi.agirNoAtual(acao), sucesso);

  // o atalho faz só o que o botão da tela faria
  const atalhos = useRef<Record<string, (() => void) | undefined>>({});
  const livre = !ocupado && !encaminhando && !confirmandoAusente;
  atalhos.current = !livre
    ? {}
    : {
        ' ': !atual && naFila ? chamar : undefined,
        r: chamando ? () => void fazer('repetir') : undefined,
        i: chamando ? () => void fazer('iniciar') : undefined,
        f: atual && !chamando ? () => void fazer('concluir', 'Atendimento concluído') : undefined,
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
  return (
    <Cartao variante="marca" className="flex flex-col justify-between gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-texto-suave">{guiche}</p>
          {atual ? (
            <>
              <p className="font-titulo text-5xl font-semibold tabular-nums tracking-tight">{atual.codigo}</p>
              <NomeCliente senha={atual} className="text-lg font-medium" />
              <p className="text-sm text-texto-suave">
                {[rotuloDe(dados.setores, atual.setor), rotuloDe(dados.prioridades, atual.prioridade), atual.horaMarcada, atual.cpf].filter(Boolean).join(' · ')}
              </p>
              {atual.observacao && <p className="max-w-2xl whitespace-pre-line pt-1 text-sm">{atual.observacao}</p>}
            </>
          ) : (
            <p className="font-titulo text-3xl font-semibold tracking-tight">{naFila ? `${naFila} na fila` : 'Ninguém na fila'}</p>
          )}
        </div>
        {atual && desde && (
          <div className="text-right">
            <p className="text-sm text-texto-suave">{chamando ? 'Chamando' : 'Em atendimento'}</p>
            <p className="font-titulo text-3xl font-semibold tabular-nums">{formatarCronometro((agora - new Date(desde).getTime()) / 1000)}</p>
            {atual.chamadoEm && (
              <p className="text-sm text-texto-suave">Esperou {formatarMinutos(minutosDesde(atual.chegouEm, new Date(atual.chamadoEm).getTime()))}</p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!atual && (
          <Botao tamanho="lg" icone="volume" title="Espaço" disabled={!naFila} carregando={ocupado} onClick={chamar}>
            Chamar próximo
          </Botao>
        )}
        {chamando && (
          <>
            <Botao tamanho="lg" icone="play" title="I" disabled={ocupado} onClick={() => void fazer('iniciar')}>
              Iniciar
            </Botao>
            <Botao variante="secundaria" tamanho="lg" icone="volume" title="R" disabled={ocupado} onClick={() => void fazer('repetir')}>
              Chamar de novo
            </Botao>
            <Botao variante="secundaria" tamanho="lg" icone="x-circle" title="A" disabled={ocupado} onClick={() => definirConfirmandoAusente(true)}>
              Ausente
            </Botao>
          </>
        )}
        {atual && !chamando && (
          <Botao tamanho="lg" icone="check" title="F" disabled={ocupado} onClick={() => void fazer('concluir', 'Atendimento concluído')}>
            Concluir
          </Botao>
        )}
        {atual && podeEncaminhar && (
          <Botao variante="secundaria" tamanho="lg" icone="send" disabled={ocupado} onClick={() => definirEncaminhando(true)}>
            Encaminhar
          </Botao>
        )}
      </div>

      {atual && encaminhando && (
        <div className="fora-da-marca">
          <ModalSetor
            senha={atual}
            titulo="Encaminhar"
            setores={dados.setores}
            ocupado={ocupado}
            aoFechar={() => definirEncaminhando(false)}
            aoConfirmar={(destino) =>
              void agir(() => servicoAtendimentoApi.agirNoAtual('encaminhar', destino), `Encaminhado para ${rotuloDe(dados.setores, destino)}`).then(
                (certo) => certo && definirEncaminhando(false),
              )
            }
          />
        </div>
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
    </Cartao>
  );
}
