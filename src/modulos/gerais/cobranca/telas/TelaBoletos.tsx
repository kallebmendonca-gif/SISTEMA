import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Abas,
  Botao,
  CabecalhoPagina,
  Filtros,
  formatarDataBr,
  formatarMoedaBrl,
  Kpi,
  MenuAcoes,
  Modal,
  Tabela,
  useAviso,
  GradeKpis,
  BotaoLink,
} from '../../../../design-system';
import type { ColunaTabela, ItemMenuAcoes } from '../../../../design-system';
import { useEscopoPermissao, usePermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ModalGerarBoletos } from '../componentes/ModalGerarBoletos';
import { ModalVencimentoBoleto } from '../componentes/ModalVencimentoBoleto';
import {
  ROTULO_SITUACAO_BOLETO,
  servicoCobrancaApi,
  type Boleto,
  type ListaBoletos,
  type SituacaoBoleto,
} from '../servicos/servicoCobrancaApi';

const ORDEM = Object.keys(ROTULO_SITUACAO_BOLETO) as SituacaoBoleto[];
const contar = (n: number, um: string, varios: string) => (n ? `${n} ${n === 1 ? um : varios}` : '');

/** Os boletos do Asaas: o que falta gerar, o que está em aberto, vencido, pago e cancelado. */
export default function TelaBoletos() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('cobranca:parcela:ver');
  const podeConfigurar = usePermissao('cobranca:config:editar');
  const [situacao, definirSituacao] = useState<SituacaoBoleto>('a_gerar');
  const [modulo, definirModulo] = useState('');
  const [regiaoId, definirRegiaoId] = useState('');
  const [busca, definirBusca] = useState('');
  const [buscaFeita, definirBuscaFeita] = useState('');
  const [pagina, definirPagina] = useState(1);
  const [lista, definirLista] = useState<ListaBoletos | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  // a seleção atravessa as páginas
  const [marcados, definirMarcados] = useState<Map<string, Boleto>>(new Map());
  const [gerar, definirGerar] = useState<Boleto[] | null>(null);
  const [vencimento, definirVencimento] = useState<{ id: string; vencimento: string } | null>(null);
  const [cancelar, definirCancelar] = useState<Boleto | null>(null);
  const [ocupado, definirOcupado] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    const t = window.setTimeout(() => definirBuscaFeita(busca), 300);
    return () => window.clearTimeout(t);
  }, [busca]);
  useEffect(() => definirPagina(1), [situacao, modulo, regiaoId, buscaFeita]);
  useEffect(() => definirMarcados(new Map()), [situacao, modulo, regiaoId, buscaFeita]);

  const carregar = useCallback(async () => {
    const meu = ++pedido.current;
    definirCarregando(true);
    definirErro(null);
    try {
      const r = await servicoCobrancaApi.listarBoletos({ situacao, modulo, regiaoId, busca: buscaFeita, pagina });
      if (meu === pedido.current) definirLista(r);
    } catch (e) {
      if (meu === pedido.current) definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      if (meu === pedido.current) definirCarregando(false);
    }
  }, [situacao, modulo, regiaoId, buscaFeita, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const regioes = useMemo(
    () => (escopo === 'todas' ? config.unidades : config.unidades.filter((u) => usuario?.unidades.includes(u.id))),
    [config.unidades, escopo, usuario],
  );
  const boletos = lista?.situacao === situacao ? lista.boletos : [];
  const resumo = lista?.resumo;
  const podeGerar = Boolean(lista?.podeGerar);

  async function executar(acao: () => Promise<string>, falha: string) {
    definirOcupado(true);
    try {
      notificar({ tom: 'sucesso', titulo: await acao() });
      definirCancelar(null);
      await carregar();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : falha });
    } finally {
      definirOcupado(false);
    }
  }

  const conferir = () =>
    executar(async () => {
      const r = await servicoCobrancaApi.conferirBoletos();
      const partes = [
        contar(r.recebidas, 'pago', 'pagos'),
        contar(r.alteradas, 'alterado', 'alterados'),
        contar(r.apagadas, 'cancelado', 'cancelados'),
      ].filter(Boolean);
      return partes.length ? partes.join(' · ') : 'Nada mudou no Asaas';
    }, 'Erro ao conferir');

  function copiar(texto: string, aviso: string) {
    void navigator.clipboard.writeText(texto);
    notificar({ tom: 'sucesso', titulo: aviso });
  }

  function acoesDoBoleto(b: Boleto): ItemMenuAcoes[] {
    const itens: ItemMenuAcoes[] = [];
    if (b.pix) itens.push({ rotulo: 'Copiar Pix', icone: 'copy', aoClicar: () => copiar(b.pix!, 'Pix copia e cola copiado') });
    if (b.link) itens.push({ rotulo: 'Copiar link', icone: 'link', aoClicar: () => copiar(b.link!, 'Link copiado') });
    if (b.podeEditar && b.vencimento) {
      const atual = { id: b.id, vencimento: b.vencimento };
      itens.push({ rotulo: 'Alterar vencimento', icone: 'calendar', aoClicar: () => definirVencimento(atual) });
      itens.push({ rotulo: 'Cancelar boleto', icone: 'trash', tom: 'perigo', aoClicar: () => definirCancelar(b) });
    }
    return itens;
  }

  const colunas: ColunaTabela<Boleto>[] = [
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      renderizar: (b) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{b.clienteNome}</p>
          <p className="truncate text-xs text-texto-suave">{b.descricao}</p>
        </div>
      ),
    },
    {
      id: 'vencimento',
      cabecalho: situacao === 'pago' ? 'Pago em' : 'Vencimento',
      renderizar: (b) => {
        const data = situacao === 'pago' ? b.pagoEm : b.vencimento;
        return (
          <span className={`tabular-nums ${situacao === 'vencido' ? 'text-perigo' : ''}`}>
            {data ? formatarDataBr(data) : '—'}
          </span>
        );
      },
    },
    {
      id: 'valor',
      cabecalho: 'Valor',
      alinhamento: 'direita',
      renderizar: (b) => (
        <span className="font-semibold tabular-nums text-texto">{formatarMoedaBrl(b.valorPago ?? b.valor)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Boletos" trilha={['Início', 'Clientes', 'Boletos']} aoVoltar={() => irPara('/cobranca')} />

      <GradeKpis>
        <Kpi rotulo="A gerar" valor={formatarMoedaBrl(resumo?.a_gerar.valor ?? 0)} />
        <Kpi rotulo="Em aberto" valor={formatarMoedaBrl(resumo?.em_aberto.valor ?? 0)} />
        <Kpi rotulo="Vencido" valor={formatarMoedaBrl(resumo?.vencido.valor ?? 0)} critico={(resumo?.vencido.valor ?? 0) > 0} />
        <Kpi rotulo="Pago" valor={formatarMoedaBrl(resumo?.pago.valor ?? 0)} />
      </GradeKpis>

      <Abas
        variante="etapas"
        itens={ORDEM.map((s) => ({ id: s, rotulo: ROTULO_SITUACAO_BOLETO[s], contador: resumo?.[s].quantos ?? 0 }))}
        ativa={situacao}
        aoSelecionar={(id) => definirSituacao(id as SituacaoBoleto)}
      />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={Boolean(busca || modulo || regiaoId)}
        aoLimpar={() => {
          definirBusca('');
          definirModulo('');
          definirRegiaoId('');
        }}
        selecoes={[
          {
            id: 'modulo',
            rotulo: 'Todos os módulos',
            valor: modulo,
            aoMudar: definirModulo,
            opcoes: (lista?.modulos ?? []).map((m) => ({ valor: m.id, rotulo: m.nome })),
          },
          ...(regioes.length > 1
            ? [
                {
                  id: 'regiao',
                  rotulo: `Todas as ${(config.escritorio.rotulos.unidades ?? 'regiões').toLowerCase()}`,
                  valor: regiaoId,
                  aoMudar: definirRegiaoId,
                  opcoes: regioes.map((u) => ({ valor: u.id, rotulo: u.nome })),
                },
              ]
            : []),
        ]}
        acoes={
          lista && !lista.ligado ? (
            podeConfigurar && (
              <Botao icone="settings" onClick={() => irPara('/cobranca/configuracao')}>
                Ligar o Asaas
              </Botao>
            )
          ) : !podeGerar ? undefined : situacao === 'a_gerar' ? (
            <Botao icone="plus" disabled={!marcados.size} onClick={() => definirGerar([...marcados.values()])}>
              {marcados.size > 1 ? `Gerar ${marcados.size} boletos` : 'Gerar boleto'}
            </Botao>
          ) : (
            <Botao variante="secundaria" icone="refresh" carregando={ocupado && !cancelar} onClick={() => void conferir()}>
              Conferir no Asaas
            </Botao>
          )
        }
      />

      <Tabela
        contagem={false}
        compacta
        dados={boletos}
        colunas={colunas}
        obterChave={(b) => b.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        paginacaoExterna={{ pagina, porPagina: lista?.porPagina ?? 50, total: lista?.total ?? 0, aoMudarPagina: definirPagina }}
        selecionavel={podeGerar && situacao === 'a_gerar'}
        selecionados={[...marcados.keys()]}
        aoMudarSelecao={(ids) =>
          definirMarcados((antes) => {
            const conhecidos = new Map(antes);
            for (const b of boletos) if (b.podeEditar) conhecidos.set(b.id, b);
            return new Map(ids.flatMap((id) => (conhecidos.has(id) ? [[id, conhecidos.get(id)!] as const] : [])));
          })
        }
        aoClicarLinha={(b) => irPara(`/cobranca/clientes/${b.clienteId}`)}
        acoesLinha={
          situacao === 'em_aberto' || situacao === 'vencido'
            ? (b) => (
                <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {b.link && (
                    <BotaoLink href={b.link} variante="secundaria" tamanho="sm" externo icone="external-link">Abrir</BotaoLink>
                  )}
                  {acoesDoBoleto(b).length > 0 && <MenuAcoes itens={acoesDoBoleto(b)} />}
                </div>
              )
            : undefined
        }
        vazioTitulo="Nenhum boleto"
      />

      {gerar && (
        <ModalGerarBoletos
          titulos={gerar}
          tipoPadrao={lista?.tipo ?? 'UNDEFINED'}
          aoFechar={() => definirGerar(null)}
          aoGerar={(quantos, _ficha, faltam) => {
            if (quantos) notificar({ tom: 'sucesso', titulo: contar(quantos, 'boleto gerado', 'boletos gerados') });
            if (faltam) notificar({ tom: 'perigo', titulo: contar(faltam, 'boleto não saiu', 'boletos não saíram') });
            else definirGerar(null);
            definirMarcados(new Map());
            void carregar();
          }}
          aoLigar={(_ficha, faltam) => {
            notificar({ tom: 'sucesso', titulo: 'Boleto ligado ao título' });
            if (!faltam) definirGerar(null);
            definirMarcados(new Map());
            void carregar();
          }}
        />
      )}
      {vencimento && (
        <ModalVencimentoBoleto
          boleto={vencimento}
          aoFechar={() => definirVencimento(null)}
          aoSalvar={() => {
            definirVencimento(null);
            void carregar();
          }}
        />
      )}
      <Modal
        aberto={Boolean(cancelar)}
        aoFechar={() => definirCancelar(null)}
        titulo="Cancelar boleto"
        tamanho="sm"
        rodape={
          <Botao
            variante="perigo"
            carregando={ocupado}
            onClick={() =>
              cancelar &&
              void executar(async () => {
                await servicoCobrancaApi.cancelarAsaas(cancelar.id);
                return 'Boleto cancelado';
              }, 'Erro ao cancelar')
            }
          >
            Cancelar boleto
          </Botao>
        }
      >
        {cancelar && (
          <div className="text-sm">
            <p className="font-medium text-texto">{cancelar.clienteNome}</p>
            <p className="text-texto-suave">
              {cancelar.descricao} · {formatarMoedaBrl(cancelar.valor)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
