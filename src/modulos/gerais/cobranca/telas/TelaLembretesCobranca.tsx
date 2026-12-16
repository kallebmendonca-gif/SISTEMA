import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  Filtros,
  formatarDataBr,
  formatarMoedaBrl,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  linkWhatsapp,
  ROTULO_CANAL,
  rotuloDiasRegua,
  servicoCobrancaApi,
  type Lembrete,
} from '../servicos/servicoCobrancaApi';

/** A régua de hoje: o lembrete de cada título em aberto, com a mensagem pronta. */
export default function TelaLembretesCobranca() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeRegistrar = usePermissao('cobranca:contato:registrar');
  const [itens, definirItens] = useState<Lembrete[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState('');
  const [canal, definirCanal] = useState('');
  const [ocupado, definirOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      definirItens(await servicoCobrancaApi.listarLembretes());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function feito(l: Lembrete) {
    definirOcupado(l.tituloId);
    try {
      await servicoCobrancaApi.marcarLembrete(l);
      definirItens((x) => x.filter((i) => i.tituloId !== l.tituloId));
      notificar({ tom: 'sucesso', titulo: 'Lembrete feito' });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao registrar' });
    } finally {
      definirOcupado(null);
    }
  }

  async function copiar(l: Lembrete) {
    await navigator.clipboard.writeText(l.mensagem);
    notificar({ tom: 'sucesso', titulo: 'Mensagem copiada' });
  }

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return itens.filter(
      (l) => (!canal || l.canal === canal) && (!termo || l.clienteNome.toLowerCase().includes(termo) || l.descricao.toLowerCase().includes(termo)),
    );
  }, [itens, busca, canal]);

  const colunas = useMemo<ColunaTabela<Lembrete>[]>(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (l) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-texto">{l.clienteNome}</p>
            <p className="truncate text-xs text-texto-suave">
              {l.descricao} · {formatarMoedaBrl(l.saldo)} · vence {formatarDataBr(l.vencimento)}
            </p>
          </div>
        ),
      },
      {
        id: 'etapa',
        cabecalho: 'Etapa',
        renderizar: (l) => (
          <div className="space-y-1">
            <Selo tom={l.dias > 0 ? 'perigo' : 'alerta'} semIcone>
              {rotuloDiasRegua(l.dias)}
            </Selo>
            <p className="text-xs text-texto-suave">{ROTULO_CANAL[l.canal]}</p>
          </div>
        ),
      },
      {
        id: 'mensagem',
        cabecalho: 'Mensagem',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell max-w-md',
        renderizar: (l) => <p className="line-clamp-2 text-sm text-texto-suave">{l.mensagem}</p>,
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Lembretes"
        trilha={['Início', 'Cobrança', 'Lembretes']}
        acoes={
          <Botao variante="secundaria" icone="arrow-left" onClick={() => irPara('/cobranca')}>
            Voltar
          </Botao>
        }
      />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Cliente ou título"
        temFiltroAtivo={Boolean(busca || canal)}
        aoLimpar={() => {
          definirBusca('');
          definirCanal('');
        }}
        selecoes={[
          {
            id: 'canal',
            rotulo: 'Todos os canais',
            valor: canal,
            aoMudar: definirCanal,
            opcoes: Object.entries(ROTULO_CANAL).map(([valor, rotulo]) => ({ valor, rotulo })),
          },
        ]}
      />

      <Tabela
        compacta
        dados={filtrados}
        colunas={colunas}
        obterChave={(l) => l.tituloId}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        aoClicarLinha={(l) => irPara(`/cobranca/clientes/${l.clienteId}`)}
        acoesLinha={(l) => (
          <div className="flex items-center justify-end gap-1.5">
            {l.canal === 'whatsapp' && l.telefone ? (
              <a href={linkWhatsapp(l.telefone, l.mensagem)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                <Botao variante="secundaria" tamanho="sm" icone="message-circle">
                  WhatsApp
                </Botao>
              </a>
            ) : (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="copy"
                onClick={(e) => {
                  e.stopPropagation();
                  void copiar(l);
                }}
              >
                Copiar
              </Botao>
            )}
            {podeRegistrar && (
              <Botao
                tamanho="sm"
                icone="check"
                carregando={ocupado === l.tituloId}
                onClick={(e) => {
                  e.stopPropagation();
                  void feito(l);
                }}
              >
                Feito
              </Botao>
            )}
          </div>
        )}
        vazioTitulo="Nenhum lembrete para hoje"
      />
    </div>
  );
}
