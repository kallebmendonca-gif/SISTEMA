import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  Campo,
  CampoArquivo,
  CampoBuscaRemota,
  Filtros,
  formatarDataBr,
  formatarMoedaBrl,
  Modal,
  Selecao,
  Tabela,
  TituloSecao,
  useAviso,
  Bloco,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { FORMAS_RECEBIMENTO, opcoesCategorias, ROTULO_CATEGORIA } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, ItemExtrato, ParcelaExtrato, SituacaoExtrato, TipoLancamento } from '../tipos';

/** o OFX dos bancos brasileiros costuma vir em Windows-1252 */
async function lerArquivo(arquivo: File): Promise<string> {
  const bytes = await arquivo.arrayBuffer();
  const cabecalho = new TextDecoder('ascii').decode(bytes.slice(0, 400));
  const latino = /CHARSET:\s*(1252|ISO-8859-1)|ENCODING:\s*USASCII/i.test(cabecalho);
  return new TextDecoder(latino ? 'windows-1252' : 'utf-8').decode(bytes);
}

export interface PropriedadesAbaExtrato {
  configuracao: ConfiguracaoFinanceiro;
  situacao: SituacaoExtrato;
  aoMudar: () => void;
}

/** O extrato do banco importado e conferido com os lançamentos. */
export function AbaExtrato({ configuracao, situacao, aoMudar }: PropriedadesAbaExtrato) {
  const { notificar } = useAviso();
  const contas = configuracao.contas.filter((c) => c.ativo);
  const [conta, definirConta] = useState('');
  const [itens, definirItens] = useState<ItemExtrato[]>([]);
  const [podeEditar, definirPodeEditar] = useState(false);
  const [podeReceber, definirPodeReceber] = useState(false);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  // diálogos
  const [importar, definirImportar] = useState(false);
  const [arquivo, definirArquivo] = useState<File | null>(null);
  const [contaImportar, definirContaImportar] = useState(contas[0]?.id ?? contas[0]?.chave ?? '');
  const [conciliar, definirConciliar] = useState<ItemExtrato | null>(null);
  // a parcela procurada pelo cliente, quando o valor não é o de nenhuma
  const [achadas, definirAchadas] = useState<ParcelaExtrato[]>([]);
  const [procurada, definirProcurada] = useState<ParcelaExtrato | null>(null);
  const [forma, definirForma] = useState('pix');
  const [lancar, definirLancar] = useState<ItemExtrato | null>(null);
  const [categoria, definirCategoria] = useState('');
  const [centro, definirCentro] = useState('');
  const [descricao, definirDescricao] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const r = await servicoFinanceiroApi.listarExtrato(situacao, conta);
      definirItens(r.itens);
      definirPodeEditar(r.podeEditar);
      definirPodeReceber(r.podeReceber);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, [situacao, conta]);

  useEffect(() => {
    void carregar();
  }, [carregar, recarga]);

  async function executar(acao: () => Promise<unknown>, mensagem: string) {
    definirSalvando(true);
    definirErros({});
    try {
      await acao();
      notificar({ tom: 'sucesso', titulo: mensagem });
      definirImportar(false);
      definirConciliar(null);
      definirLancar(null);
      definirRecarga((n) => n + 1);
      aoMudar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  const dataConciliar = conciliar?.data ?? '';
  const buscarParcelas = useCallback(
    async (termo: string) => {
      const r = await servicoFinanceiroApi.buscarParcelas(termo, dataConciliar);
      definirAchadas(r);
      return r.map((t) => ({
        valor: t.id,
        rotulo: t.cliente,
        detalhe: `${t.descricao}${t.vencimento ? ` · vence ${formatarDataBr(t.vencimento)}` : ''} · ${formatarMoedaBrl(t.saldo)}`,
      }));
    },
    [dataConciliar],
  );
  const abrirConciliar = (x: ItemExtrato) => {
    definirAchadas([]);
    definirProcurada(null);
    definirForma('pix');
    definirConciliar(x);
  };

  const rotuloConta = (id: string) => configuracao.contas.find((c) => c.id === id)?.rotulo ?? id;
  const colunas = useMemo<ColunaTabela<ItemExtrato>[]>(
    () => [
      { id: 'data', cabecalho: 'Data', renderizar: (x) => <span className="tabular-nums">{formatarDataBr(x.data)}</span> },
      {
        id: 'descricao',
        cabecalho: 'Descrição',
        renderizar: (x) => (
          <div className="min-w-0">
            <p className="truncate text-texto">{x.descricao}</p>
            <p className="truncate text-xs text-texto-suave">
              {contas.length > 1 ? rotuloConta(x.conta) : ''}
              {x.lancamentoDescricao ? `${contas.length > 1 ? ' · ' : ''}${x.lancamentoDescricao}` : ''}
            </p>
          </div>
        ),
      },
      {
        id: 'valor',
        cabecalho: 'Valor',
        alinhamento: 'direita',
        renderizar: (x) => (
          <span className={`font-semibold tabular-nums ${x.valor > 0 ? 'text-sucesso' : 'text-perigo'}`}>{formatarMoedaBrl(x.valor)}</span>
        ),
      },
    ],
    [contas.length],
  );

  const tipoLancar: TipoLancamento = lancar && lancar.valor > 0 ? 'receita' : 'despesa';

  return (
    <div className="space-y-4">
      <Filtros
        recorte={
          contas.length > 1 && (
            <Selecao
              aria-label="Conta"
              className="w-full max-w-sm"
              valor={conta}
              aoMudar={definirConta}
              opcoes={[{ valor: '', rotulo: 'Todas as contas' }, ...contas.map((c) => ({ valor: c.id ?? c.chave, rotulo: c.rotulo }))]}
            />
          )
        }
        importar={
          podeEditar
            ? [
                {
                  id: 'ofx',
                  rotulo: 'Extrato do banco (OFX)',
                  icone: 'upload',
                  aoEscolher: () => {
                    definirArquivo(null);
                    definirErros({});
                    definirImportar(true);
                  },
                },
              ]
            : []
        }
      />

      <Tabela
        contagem={false}
        compacta
        dados={itens}
        colunas={colunas}
        obterChave={(x) => x.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => definirRecarga((n) => n + 1)}
        acoesLinha={
          podeEditar
            ? (x) => (
                <div className="flex items-center justify-end gap-1.5">
                  {x.situacao === 'pendente' ? (
                    <>
                      {(x.sugestoes.length > 0 || (podeReceber && x.valor > 0)) && (
                        <Botao variante="secundaria" tamanho="sm" icone="link" onClick={() => abrirConciliar(x)}>
                          Conciliar
                        </Botao>
                      )}
                      <Botao
                        variante="secundaria"
                        tamanho="sm"
                        icone="plus"
                        onClick={() => {
                          definirCategoria('');
                          definirCentro('');
                          definirDescricao(x.descricao);
                          definirErros({});
                          definirLancar(x);
                        }}
                      >
                        Lançar
                      </Botao>
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        disabled={salvando}
                        onClick={() => void executar(() => servicoFinanceiroApi.tratarExtrato(x.id, 'ignorar'), 'Item ignorado')}
                      >
                        Ignorar
                      </Botao>
                    </>
                  ) : (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      disabled={salvando}
                      onClick={() => void executar(() => servicoFinanceiroApi.tratarExtrato(x.id, 'desfazer'), x.daBaixa ? 'Pagamento excluído' : 'Item devolvido aos pendentes')}
                    >
                      {x.daBaixa ? 'Excluir pagamento' : 'Desfazer'}
                    </Botao>
                  )}
                </div>
              )
            : undefined
        }
        vazioTitulo={situacao === 'pendente' ? 'Nada a conciliar' : 'Nenhum item'}
      />

      <Modal
        aberto={importar}
        aoFechar={() => definirImportar(false)}
        titulo="Importar extrato"
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirImportar(false)}>
              Cancelar
            </Botao>
            <Botao
              icone="upload"
              carregando={salvando}
              disabled={!arquivo}
              onClick={() =>
                arquivo &&
                void executar(async () => {
                  const r = await servicoFinanceiroApi.importarExtrato(contaImportar, await lerArquivo(arquivo));
                  notificar({
                    tom: 'sucesso',
                    titulo: `${r.importados} importados · ${r.conciliados} conciliados${r.repetidos ? ` · ${r.repetidos} já estavam` : ''}`,
                  });
                }, 'Extrato importado')
              }
            >
              Importar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <Selecao
            rotulo="Conta"
            obrigatorio
            valor={contaImportar}
            aoMudar={definirContaImportar}
            opcoes={contas.map((c) => ({ valor: c.id ?? c.chave, rotulo: c.rotulo }))}
            erro={erros.conta}
          />
          <CampoArquivo
            rotulo="Arquivo OFX"
            aceita=".ofx,.OFX"
            maxBytes={5_000_000}
            obrigatorio
            valor={arquivo}
            aoMudar={definirArquivo}
            erro={erros.conteudo}
          />
        </div>
      </Modal>

      <Modal aberto={Boolean(conciliar)} aoFechar={() => definirConciliar(null)} titulo="Conciliar" tamanho="md">
        {conciliar && (
          <div className="space-y-5">
            <p className="text-sm">
              {formatarDataBr(conciliar.data)} · {conciliar.descricao} ·{' '}
              <span className="font-semibold tabular-nums">{formatarMoedaBrl(conciliar.valor)}</span>
            </p>
            {conciliar.sugestoes.length > 0 && (
              <section className="space-y-2">
                <TituloSecao>Lançamentos correspondentes</TituloSecao>
                <ul className="space-y-2">
                  {conciliar.sugestoes.map((l) => (
                    <Bloco key={l.id} como="li" disposicao="linha">
                      <div className="min-w-0">
                        <p className="truncate text-texto">{l.descricao}</p>
                        <p className="text-xs tabular-nums text-texto-suave">
                          {l.beneficiario ? `${l.beneficiario} · ` : ''}
                          {l.pagoEm ? `pago ${formatarDataBr(l.pagoEm)}` : `vence ${formatarDataBr(l.vencimento)}`}
                        </p>
                      </div>
                      <Botao
                        tamanho="sm"
                        carregando={salvando}
                        onClick={() =>
                          void executar(() => servicoFinanceiroApi.tratarExtrato(conciliar.id, 'conciliar', { lancamento_id: l.id }), 'Conciliado')
                        }
                      >
                        Conciliar
                      </Botao>
                    </Bloco>
                  ))}
                </ul>
              </section>
            )}
            {podeReceber && conciliar.valor > 0 && (
              <section className="space-y-3">
                <TituloSecao>Parcelas em aberto</TituloSecao>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  <CampoBuscaRemota
                    rotulo="Cliente"
                    placeholder="Nome ou CPF"
                    escolhido={procurada?.cliente ?? ''}
                    buscar={buscarParcelas}
                    aoEscolher={(o) => definirProcurada(achadas.find((t) => t.id === o?.valor) ?? null)}
                  />
                  <Selecao
                    rotulo="Forma"
                    valor={forma}
                    aoMudar={definirForma}
                    opcoes={['pix', 'boleto', 'cartao', 'dinheiro'].map((id) => ({ valor: id, rotulo: FORMAS_RECEBIMENTO[id] }))}
                  />
                </div>
                <ul className="space-y-2">
                  {(procurada ? [procurada] : conciliar.parcelas).map((t) => (
                    <Bloco key={t.id} como="li" disposicao="linha">
                      <div className="min-w-0">
                        <p className={`break-words text-texto ${t.nomeConfere ? 'font-semibold' : ''}`}>{t.cliente}</p>
                        <p className="text-xs tabular-nums text-texto-suave">
                          {t.pagador ? `Pagador: ${t.pagador} · ` : ''}
                          {t.descricao}
                          {t.vencimento ? ` · vence ${formatarDataBr(t.vencimento)}` : ''}
                          {t.saldo !== conciliar.valor ? ` · saldo ${formatarMoedaBrl(t.saldo)}` : ''}
                        </p>
                      </div>
                      <Botao
                        tamanho="sm"
                        carregando={salvando}
                        onClick={() =>
                          void executar(
                            () =>
                              servicoFinanceiroApi.tratarExtrato(conciliar.id, 'receber', {
                                titulo_id: t.id,
                                forma,
                                ...(t.saldo < conciliar.valor ? { acima_do_saldo: true } : {}),
                              }),
                            'Pagamento registrado',
                          )
                        }
                      >
                        {t.saldo < conciliar.valor ? 'Registrar acima do saldo' : t.saldo > conciliar.valor ? 'Registrar parcial' : 'Registrar'}
                      </Botao>
                    </Bloco>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </Modal>

      <Modal
        aberto={Boolean(lancar)}
        aoFechar={() => definirLancar(null)}
        titulo={tipoLancar === 'receita' ? 'Lançar receita' : 'Lançar despesa'}
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirLancar(null)}>
              Cancelar
            </Botao>
            <Botao
              carregando={salvando}
              onClick={() =>
                lancar &&
                void executar(
                  () => servicoFinanceiroApi.tratarExtrato(lancar.id, 'lancar', { categoria, ...(tipoLancar === 'despesa' ? { centro } : {}), descricao: descricao.trim() }),
                  'Lançamento criado',
                )
              }
            >
              Lançar
            </Botao>
          </>
        }
      >
        {lancar && (
          <div className="space-y-4">
            <p className="text-sm tabular-nums">
              {formatarDataBr(lancar.data)} · <span className="font-semibold">{formatarMoedaBrl(Math.abs(lancar.valor))}</span>
            </p>
            <Campo rotulo="Descrição" caixa="livre" maxCaracteres={200} valor={descricao} aoMudar={definirDescricao} erro={erros.descricao} />
            <Selecao
              rotulo={ROTULO_CATEGORIA[tipoLancar]}
              obrigatorio
              valor={categoria}
              aoMudar={definirCategoria}
              placeholder="Escolha"
              opcoes={opcoesCategorias(configuracao, tipoLancar)}
              erro={erros.categoria}
            />
            {tipoLancar === 'despesa' && (
              <Selecao
                rotulo="Centro de custo"
                obrigatorio
                valor={centro}
                aoMudar={definirCentro}
                placeholder="Escolha"
                opcoes={configuracao.centros.filter((c) => c.ativo).map((c) => ({ valor: c.id ?? c.chave, rotulo: c.rotulo }))}
                erro={erros.centro}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
