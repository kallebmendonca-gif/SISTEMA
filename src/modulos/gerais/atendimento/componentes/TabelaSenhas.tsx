import { useState } from 'react';
import {
  Botao,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  ClienteFila,
  Icone,
  mascararCpf,
  MenuAcoes,
  Modal,
  Tabela,
  type ColunaTabela,
  type ItemMenuAcoes,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarMinutos, minutosDesde, PERM_CANCELAR, PERM_ENCAMINHAR, rotuloDe } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import { useRelogio, type useFila } from '../servicos/useFila';
import type { FilaDoDia, SenhaAtendimento } from '../tipos';
import { ModalSetor } from './ModalSetor';

type Lista = 'fila' | 'emAtendimento' | 'ausentes';

const VAZIO: Record<Lista, string> = { fila: 'Ninguém na fila', emAtendimento: 'Ninguém em atendimento', ausentes: 'Nenhum ausente hoje' };

/** nome do cliente; com ficha, leva a ela */
export function NomeCliente({ senha, className }: { senha: Pick<SenhaAtendimento, 'nome' | 'clienteId'>; className?: string }) {
  const { irPara } = useNavegacao();
  const podeVer = usePermissao('clientes:cliente:ver');
  if (!senha.clienteId || !podeVer) return <span className={className}>{senha.nome}</span>;
  return (
    <button
      type="button"
      className={`cursor-pointer text-left underline-offset-4 hover:underline ${className ?? ''}`}
      onClick={() => irPara(`/clientes/${senha.clienteId}`)}
    >
      {senha.nome}
    </button>
  );
}

/** as senhas de hoje: na fila, em atendimento ou ausentes, com o que se pode fazer em cada uma */
export function TabelaSenhas({
  dados,
  lista,
  itens,
  ocupado,
  agir,
}: {
  dados: FilaDoDia;
  lista: Lista;
  itens: SenhaAtendimento[];
  ocupado: boolean;
  agir: ReturnType<typeof useFila>['agir'];
}) {
  const podeMudarSetor = usePermissao(PERM_ENCAMINHAR);
  const podeCancelar = usePermissao(PERM_CANCELAR);
  const agora = useRelogio(dados.agora);
  const [mudando, definirMudando] = useState<SenhaAtendimento | null>(null);
  const [cancelando, definirCancelando] = useState<SenhaAtendimento | null>(null);
  const variosSetores = dados.setores.filter((s) => s.ativo).length > 1;

  const colunas: ColunaTabela<SenhaAtendimento>[] = [
    { id: 'codigo', cabecalho: 'Senha', renderizar: (s) => <span className="font-semibold tabular-nums">{s.codigo}</span> },
    {
      id: 'nome',
      cabecalho: 'Cliente',
      classeCelula: COLUNA_CLIENTE_FILA,
      renderizar: (s) => (
        <ClienteFila
          nome={<NomeCliente senha={s} />}
          apoio={s.cpf && (s.cpf.includes('*') ? s.cpf : mascararCpf(s.cpf))}
          noCelular={
            <span>
              {[variosSetores && rotuloDe(dados.setores, s.setor), rotuloDe(dados.prioridades, s.prioridade), s.horaMarcada, lista === 'emAtendimento' && rotuloDe(dados.guiches, s.guiche)]
                .filter(Boolean)
                .join(' · ')}
            </span>
          }
        />
      ),
    },
    ...(variosSetores
      ? [{ id: 'setor', cabecalho: 'Setor', classeCabecalho: COLUNA_FILA, classeCelula: COLUNA_FILA, renderizar: (s: SenhaAtendimento) => rotuloDe(dados.setores, s.setor) }]
      : []),
    {
      id: 'prioridade',
      cabecalho: 'Prioridade',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (s) => (
        <>
          {rotuloDe(dados.prioridades, s.prioridade)}
          {s.horaMarcada && <span className="text-texto-suave"> · {s.horaMarcada}</span>}
        </>
      ),
    },
    ...(lista === 'emAtendimento'
      ? [
          {
            id: 'guiche',
            cabecalho: 'Guichê',
            classeCabecalho: COLUNA_FILA,
            classeCelula: COLUNA_FILA,
            renderizar: (s: SenhaAtendimento) => (
              <div>
                {rotuloDe(dados.guiches, s.guiche)}
                <p className="text-xs text-texto-suave">{s.atendente}</p>
              </div>
            ),
          },
        ]
      : []),
    {
      id: 'tempo',
      cabecalho: lista === 'fila' ? 'Espera' : lista === 'ausentes' ? 'Ausente há' : 'Tempo',
      alinhamento: 'direita',
      renderizar: (s) => {
        const desde = lista === 'fila' ? s.chegouEm : lista === 'ausentes' ? s.encerradoEm : (s.iniciadoEm ?? s.chamadoEm);
        const min = desde ? minutosDesde(desde, agora) : null;
        const alerta = lista === 'fila' && min !== null && min >= dados.alertaMin;
        return (
          <span className={`inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums ${alerta ? 'font-semibold text-alerta' : ''}`}>
            {alerta && <Icone nome="alerta" tamanho={14} />}
            {formatarMinutos(min)}
          </span>
        );
      },
    },
  ];

  const acoes = (s: SenhaAtendimento): ItemMenuAcoes[] => {
    if (lista === 'ausentes')
      return [
        { rotulo: 'Voltar ao lugar na fila', icone: 'undo-2', aoClicar: () => void agir(() => servicoAtendimentoApi.devolver(s.id, false), `${s.codigo} voltou para a fila`) },
        { rotulo: 'Voltar ao fim da fila', icone: 'arrow-down', aoClicar: () => void agir(() => servicoAtendimentoApi.devolver(s.id, true), `${s.codigo} voltou para a fila`) },
      ];
    return [
      ...(lista === 'fila' && podeMudarSetor && variosSetores ? [{ rotulo: 'Mudar de setor', icone: 'send', aoClicar: () => definirMudando(s) }] : []),
      ...(podeCancelar ? [{ rotulo: 'Cancelar senha', icone: 'x-circle', tom: 'perigo' as const, aoClicar: () => definirCancelando(s) }] : []),
    ];
  };
  const temAcao = itens.some((s) => acoes(s).length > 0);

  return (
    <>
      <Tabela
        dados={itens}
        colunas={colunas}
        obterChave={(s) => s.id}
        itensPorPagina={15}
        contagem={false}
        vazioTitulo={VAZIO[lista]}
        acoesLinha={temAcao ? (s) => <MenuAcoes itens={acoes(s)} desabilitado={ocupado} rotuloBotao={`Ações de ${s.codigo}`} /> : undefined}
      />
      {mudando && (
        <ModalSetor
          senha={mudando}
          titulo="Mudar de setor"
          setores={dados.setores}
          ocupado={ocupado}
          aoFechar={() => definirMudando(null)}
          aoConfirmar={(setor) => void agir(() => servicoAtendimentoApi.mudarSetor(mudando.id, setor)).then((certo) => certo && definirMudando(null))}
        />
      )}
      {cancelando && (
        <Modal
          aberto
          aoFechar={() => definirCancelando(null)}
          titulo={`Cancelar a senha ${cancelando.codigo}?`}
          tamanho="sm"
          rodape={
            <Botao
              variante="perigo"
              carregando={ocupado}
              onClick={() => void agir(() => servicoAtendimentoApi.cancelarSenha(cancelando.id), 'Senha cancelada').then(() => definirCancelando(null))}
            >
              Cancelar senha
            </Botao>
          }
        >
          <p className="text-sm font-medium">{cancelando.nome}</p>
        </Modal>
      )}
    </>
  );
}
