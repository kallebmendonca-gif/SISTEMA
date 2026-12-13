import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoPagina,
  Filtros,
  Modal,
  Selecao,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  formatarCpfBr,
  gerarTextoPosicaoMensal,
  MEIOS_CONTATO,
  mesAtualIso,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { ItemPosicaoMensal, MeioContatoJudicial } from '../tipos';

function opcoesMesesRecentes(): Array<{ valor: string; rotulo: string }> {
  const nomes = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  const agora = new Date();
  const out: Array<{ valor: string; rotulo: string }> = [];
  for (let i = 0; i < 12; i += 1) {
    const dt = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    const valor = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    out.push({
      valor,
      rotulo: `${nomes[dt.getMonth()]} / ${dt.getFullYear()}`,
    });
  }
  return out;
}

export default function TelaPosicaoMensalJudicial() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const podeEditar =
    usePermissao('judicial:prazo:gerenciar') ||
    usePermissao('judicial:processo:criar');

  const opcoesMes = useMemo(() => opcoesMesesRecentes(), []);
  const [mes, definirMes] = useState(mesAtualIso());
  const [mostrar, definirMostrar] = useState<'todos' | 'pendentes'>('todos');
  const [busca, definirBusca] = useState('');

  const [itens, definirItens] = useState<ItemPosicaoMensal[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const [selecionado, definirSelecionado] = useState<ItemPosicaoMensal | null>(
    null,
  );
  const [meio, definirMeio] = useState<MeioContatoJudicial>('whatsapp');
  const [salvando, definirSalvando] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicoJudicialApi.listarPosicaoMensal(
        mes,
        mostrar === 'pendentes',
      );
      definirItens(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar posição mensal',
      );
    } finally {
      definirCarregando(false);
    }
  }, [mes, mostrar]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLocaleLowerCase('pt-BR');
    if (!q) return itens;
    const dig = q.replace(/\D/g, '');
    return itens.filter(
      (i) =>
        i.clienteNome.toLocaleLowerCase('pt-BR').includes(q) ||
        (dig.length >= 3 && i.clienteCpf.includes(dig)) ||
        (i.numero && i.numero.toLowerCase().includes(q)),
    );
  }, [itens, busca]);

  const textoMensagem = selecionado ? gerarTextoPosicaoMensal(selecionado) : '';

  async function copiarMensagem() {
    if (!textoMensagem) return;
    try {
      await navigator.clipboard.writeText(textoMensagem);
      notificar({ tom: 'sucesso', titulo: 'Mensagem copiada' });
    } catch {
      notificar({ tom: 'alerta', titulo: 'Não foi possível copiar' });
    }
  }

  async function marcarEnviada() {
    if (!selecionado) return;
    definirSalvando(true);
    try {
      await servicoJudicialApi.marcarPosicaoEnviada(
        selecionado.processoId,
        mes,
        meio,
      );
      notificar({ tom: 'sucesso', titulo: 'Posição marcada como enviada' });
      definirSelecionado(null);
      await carregar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao marcar envio',
      });
    } finally {
      definirSalvando(false);
    }
  }

  async function desmarcar() {
    if (!selecionado) return;
    definirSalvando(true);
    try {
      await servicoJudicialApi.desmarcarPosicaoEnviada(
        selecionado.processoId,
        mes,
      );
      notificar({ tom: 'sucesso', titulo: 'Envio desmarcado' });
      definirSelecionado(null);
      await carregar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao desmarcar envio',
      });
    } finally {
      definirSalvando(false);
    }
  }

  const colunas = useMemo<ColunaTabela<ItemPosicaoMensal>[]>(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (item) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-medium text-texto">{item.clienteNome}</p>
            <p className="text-xs tabular-nums text-texto-suave">
              {formatarCpfBr(item.clienteCpf)}
            </p>
          </div>
        ),
      },
      {
        id: 'numero',
        cabecalho: 'Nº do processo',
        renderizar: (item) =>
          item.numero ? (
            <span className="text-sm tabular-nums text-texto">
              {item.numero}
            </span>
          ) : (
            <Selo tom="neutro" semIcone>
              A ajuizar
            </Selo>
          ),
      },
      {
        id: 'fase',
        cabecalho: 'Fase',
        renderizar: (item) => (
          <Selo tom="info" semIcone>
            {item.faseRotulo}
          </Selo>
        ),
      },
      {
        id: 'enviada',
        cabecalho: 'Enviada',
        alinhamento: 'direita',
        renderizar: (item) =>
          item.enviada ? (
            <Selo tom="sucesso" semIcone>
              {item.meio ? MEIOS_CONTATO[item.meio] : 'Enviada'}
              {item.enviadaEm ? ` · ${formatarDataIsoBr(item.enviadaEm)}` : ''}
            </Selo>
          ) : (
            <Selo tom="alerta" semIcone>
              Falta enviar
            </Selo>
          ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Posição mensal"
        trilha={['Início', 'Judicial', 'Posição mensal']}
        acoes={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() => irPara('/judicial')}
          >
            Voltar
          </Botao>
        }
      />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome, CPF ou nº do processo"
        temFiltroAtivo={Boolean(busca || mostrar === 'pendentes')}
        aoLimpar={() => {
          definirBusca('');
          definirMostrar('todos');
        }}
        selecoes={[
          {
            id: 'mostrar',
            rotulo: 'Todos os ativos',
            padrao: 'todos',
            valor: mostrar,
            aoMudar: (v) =>
              definirMostrar((v || 'todos') as 'todos' | 'pendentes'),
            opcoes: [
              { valor: 'todos', rotulo: 'Todos os ativos' },
              { valor: 'pendentes', rotulo: 'Só os que faltam enviar' },
            ],
          },
        ]}
        acoes={
          <Selecao
            aria-label="Mês de referência"
            className="w-44"
            valor={mes}
            aoMudar={definirMes}
            opcoes={opcoesMes}
          />
        }
      />

      <Tabela
        contagem={false}
        compacta
        dados={filtrados}
        colunas={colunas}
        obterChave={(i) => i.processoId}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        aoClicarLinha={(item) => {
          definirSelecionado(item);
          definirMeio(item.meio ?? 'whatsapp');
        }}
        vazioTitulo="Nenhum processo"
      />

      <Modal
        aberto={Boolean(selecionado)}
        aoFechar={() => definirSelecionado(null)}
        titulo={selecionado ? `Posição mensal · ${selecionado.clienteNome}` : 'Posição mensal'}
        tamanho="md"
        rodape={
          <>
            <Botao
              variante="secundaria"
              icone="copy"
              onClick={() => void copiarMensagem()}
            >
              Copiar
            </Botao>
            {podeEditar && selecionado?.enviada && (
              <Botao
                variante="secundaria"
                carregando={salvando}
                onClick={() => void desmarcar()}
              >
                Desmarcar
              </Botao>
            )}
            {podeEditar && !selecionado?.enviada && (
              <Botao
                variante="primaria"
                icone="check"
                carregando={salvando}
                onClick={() => void marcarEnviada()}
              >
                Marcar como enviada
              </Botao>
            )}
          </>
        }
      >
        {selecionado && (
          <div className="space-y-4">
            <AreaTexto
              rotulo="Mensagem pronta"
              caixa="livre"
              linhas={9}
              readOnly
              valor={textoMensagem}
              aoMudar={() => undefined}
            />

            {podeEditar && !selecionado.enviada && (
              <Selecao
                rotulo="Meio de envio"
                valor={meio}
                aoMudar={(v) => definirMeio(v as MeioContatoJudicial)}
                opcoes={Object.entries(MEIOS_CONTATO).map(([valor, rotulo]) => ({
                  valor,
                  rotulo,
                }))}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
