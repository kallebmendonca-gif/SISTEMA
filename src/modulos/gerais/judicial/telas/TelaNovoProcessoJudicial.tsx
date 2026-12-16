import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  SeletorTipoAcao,
  VALOR_OUTRO_TIPO_ACAO,
} from '../componentes/SeletorTipoAcao';
import {
  converterMoedaParaNumero,
  formatarCpfBr,
  hojeIsoLocal,
  mascararCnj,
  POLOS_JUDICIAL,
  validarCnjOpcional,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  ConfiguracaoJudicial,
  OpcaoAdvogado,
  OpcaoClienteBusca,
  PoloJudicial,
} from '../tipos';

export default function TelaNovoProcessoJudicial() {
  const { irPara, buscaAtual } = useNavegacao();
  // vindo de Processos encontrados: os dados das publicações e do DataJud
  const encontrado = new URLSearchParams(buscaAtual).get('encontrado') ?? '';
  const [clienteSugeridoId, definirClienteSugeridoId] = useState('');
  const { notificar } = useAviso();

  const [config, definirConfig] = useState<ConfiguracaoJudicial | null>(null);
  const [advogados, definirAdvogados] = useState<OpcaoAdvogado[]>([]);

  const [buscaCliente, definirBuscaCliente] = useState('');
  const [clientes, definirClientes] = useState<OpcaoClienteBusca[]>([]);
  const [clienteSelecionado, definirClienteSelecionado] =
    useState<OpcaoClienteBusca | null>(null);
  const [origemServicoId, definirOrigemServicoId] = useState('');

  const [numero, definirNumero] = useState('');
  const [tipoAcaoId, definirTipoAcaoId] = useState('');
  const [novoTipoRotulo, definirNovoTipoRotulo] = useState('');
  const [polo, definirPolo] = useState<PoloJudicial>('autor');
  const [parteContraria, definirParteContraria] = useState('INSS');
  const [vara, definirVara] = useState('');
  const [comarca, definirComarca] = useState('');
  const [tribunal, definirTribunal] = useState('TRF1');
  const [distribuidoEm, definirDistribuidoEm] = useState('');
  const [advogadoId, definirAdvogadoId] = useState('');
  const [valorCausa, definirValorCausa] = useState('');
  const [faseId, definirFaseId] = useState('');
  const [observacoes, definirObservacoes] = useState('');

  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    void Promise.all([
      servicoJudicialApi.obterConfiguracao(),
      servicoJudicialApi.listarAdvogados(),
      servicoJudicialApi.buscarClientes(''),
    ]).then(([c, a, cli]) => {
      definirConfig(c);
      definirAdvogados(a);
      definirClientes(cli);
      const primeiraFase = c.fases.find((f) => f.ativo && f.id);
      if (primeiraFase?.id) definirFaseId(primeiraFase.id);
    });
  }, []);

  useEffect(() => {
    if (!/^\d{20}$/.test(encontrado)) return;
    void servicoJudicialApi
      .obterEncontrado(encontrado)
      .then((e) => {
        definirNumero(mascararCnj(e.numero));
        if (e.tribunal) definirTribunal(e.tribunal);
        if (e.vara) definirVara(e.vara);
        if (e.distribuidoEm) definirDistribuidoEm(e.distribuidoEm);
        definirPolo(e.polo);
        if (e.parteContraria) definirParteContraria(e.parteContraria);
        if (e.cliente) {
          definirClienteSugeridoId(e.cliente.id);
          definirBuscaCliente(e.cliente.nome);
        } else if (e.autores[0]) definirBuscaCliente(e.autores[0]);
      })
      .catch(() => undefined);
  }, [encontrado]);

  useEffect(() => {
    void servicoJudicialApi.buscarClientes(buscaCliente).then((lista) => {
      definirClientes(lista);
      const sugerido = clienteSugeridoId ? lista.find((c) => c.id === clienteSugeridoId) : undefined;
      if (sugerido) {
        definirClienteSelecionado(sugerido);
        definirComarca(sugerido.localidadeNome ?? '');
        definirClienteSugeridoId('');
      }
    });
  }, [buscaCliente, clienteSugeridoId]);

  if (!config) return <EstadoCarregando />;

  async function salvar() {
    const e: Record<string, string> = {};
    if (!clienteSelecionado) e.clienteId = 'Selecione o cliente.';
    const erroCnj = validarCnjOpcional(numero);
    if (erroCnj) e.numero = erroCnj;
    if (!tipoAcaoId) e.tipoAcaoId = 'Escolha o tipo de ação.';
    if (tipoAcaoId === VALOR_OUTRO_TIPO_ACAO && !novoTipoRotulo.trim()) {
      e.tipoAcaoId = 'Informe o novo tipo de ação.';
    }
    if (!parteContraria.trim()) e.parteContraria = 'Informe a parte contrária.';
    if (!faseId) e.faseId = 'Escolha a fase.';
    if (Object.keys(e).length > 0) {
      definirErros(e);
      return;
    }

    definirSalvando(true);
    try {
      const { processoId } = await servicoJudicialApi.criarProcesso({
        clienteId: clienteSelecionado!.id,
        origemServicoId: origemServicoId || null,
        numero: numero.trim() || null,
        tipoAcaoId:
          tipoAcaoId === VALOR_OUTRO_TIPO_ACAO ? '' : tipoAcaoId,
        tipoAcaoNovoRotulo:
          tipoAcaoId === VALOR_OUTRO_TIPO_ACAO
            ? novoTipoRotulo.trim()
            : undefined,
        polo,
        parteContraria: parteContraria.trim(),
        vara,
        comarca,
        tribunal,
        distribuidoEm: distribuidoEm || null,
        advogadoId: advogadoId || null,
        valorCausa: converterMoedaParaNumero(valorCausa),
        faseId,
        faseDesde: hojeIsoLocal(),
        observacoes,
      });
      notificar({ tom: 'sucesso', titulo: 'Processo cadastrado' });
      irPara(`/judicial/${processoId}`);
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao cadastrar processo',
      });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Novo processo"
        trilha={['Início', 'Judicial', 'Novo processo']}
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

      <Cartao>
        <CabecalhoCartao titulo="Cliente" />
        <CorpoCartao className="space-y-4">
          {clienteSelecionado ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primaria/40 bg-primaria-suave/40 px-4 py-3">
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium text-texto">
                  {clienteSelecionado.nome}
                </p>
                <p className="text-xs tabular-nums text-texto-suave">
                  {formatarCpfBr(clienteSelecionado.cpf)} ·{' '}
                  {clienteSelecionado.regiaoNome}
                  {clienteSelecionado.localidadeNome
                    ? ` · ${clienteSelecionado.localidadeNome}`
                    : ''}
                </p>
              </div>
              <Botao
                variante="secundaria"
                tamanho="sm"
                onClick={() => {
                  definirClienteSelecionado(null);
                  definirOrigemServicoId('');
                }}
              >
                Trocar cliente
              </Botao>
            </div>
          ) : (
            <div className="space-y-3">
              <Campo
                tipo="busca"
                rotulo="Buscar cliente existente"
                obrigatorio
                placeholder="Nome ou CPF"
                valor={buscaCliente}
                aoMudar={definirBuscaCliente}
                erro={erros.clienteId || undefined}
              />
              <ul className="divide-y divide-borda rounded-lg border border-borda max-h-56 overflow-y-auto">
                {clientes.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-texto-suave">
                    Nenhum cliente encontrado
                  </li>
                ) : (
                  clientes.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => {
                          definirClienteSelecionado(c);
                          definirOrigemServicoId('');
                          definirComarca(c.localidadeNome ?? '');
                          definirErros((e) => ({ ...e, clienteId: '' }));
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-superficie-elevada cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-texto">
                            {c.nome}
                          </p>
                          <p className="text-xs tabular-nums text-texto-suave">
                            {formatarCpfBr(c.cpf)} · {c.regiaoNome}
                          </p>
                        </div>
                        <Selo tom="neutro" semIcone>
                          Selecionar
                        </Selo>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}

          {clienteSelecionado && (
            <Selecao
              rotulo="Serviço de origem"
              placeholder="Cadastro direto"
              valor={origemServicoId}
              aoMudar={definirOrigemServicoId}
              opcoes={clienteSelecionado.servicosOrigem.map((s) => ({
                valor: s.id,
                rotulo: s.rotulo,
              }))}
            />
          )}
        </CorpoCartao>
      </Cartao>

      <Cartao>
        <CabecalhoCartao titulo="Dados do processo" />
        <CorpoCartao className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo
              rotulo="Número CNJ"
              caixa="livre"
              placeholder="0000000-00.0000.0.00.0000"
              disabled={salvando}
              valor={numero}
              aoMudar={(v) => {
                definirNumero(mascararCnj(v));
                definirErros((e) => ({ ...e, numero: '' }));
              }}
              erro={erros.numero || undefined}
            />

            <SeletorTipoAcao
              tipos={config.tiposAcao}
              tipoAcaoId={tipoAcaoId}
              novoRotulo={novoTipoRotulo}
              desabilitado={salvando}
              aoMudarTipo={(v) => {
                definirTipoAcaoId(v);
                definirErros((e) => ({ ...e, tipoAcaoId: '' }));
              }}
              aoMudarNovoRotulo={(v) => {
                definirNovoTipoRotulo(v);
                definirErros((e) => ({ ...e, tipoAcaoId: '' }));
              }}
              erro={erros.tipoAcaoId || undefined}
            />

            <Selecao
              rotulo="Polo"
              obrigatorio
              disabled={salvando}
              valor={polo}
              aoMudar={(v) => definirPolo(v as PoloJudicial)}
              opcoes={Object.entries(POLOS_JUDICIAL).map(([valor, rotulo]) => ({
                valor,
                rotulo,
              }))}
            />

            <Campo
              rotulo="Parte contrária"
              obrigatorio
              placeholder="INSS"
              disabled={salvando}
              valor={parteContraria}
              aoMudar={(v) => {
                definirParteContraria(v);
                definirErros((e) => ({ ...e, parteContraria: '' }));
              }}
              erro={erros.parteContraria || undefined}
            />

            <Campo
              rotulo="Vara"
              placeholder="Ex.: 2ª Vara Federal"
              disabled={salvando}
              valor={vara}
              aoMudar={definirVara}
            />

            <Campo
              rotulo="Comarca / Subseção"
              placeholder="Comarca ou Subseção Judiciária"
              disabled={salvando}
              valor={comarca}
              aoMudar={definirComarca}
            />

            <Campo
              rotulo="Tribunal"
              placeholder="Ex.: TRF1"
              disabled={salvando}
              valor={tribunal}
              aoMudar={definirTribunal}
            />

            <Campo
              rotulo="Distribuído em"
              tipo="data"
              disabled={salvando}
              valor={distribuidoEm}
              aoMudar={definirDistribuidoEm}
            />

            <Selecao
              rotulo="Advogado responsável"
              placeholder="Selecione"
              disabled={salvando}
              valor={advogadoId}
              aoMudar={definirAdvogadoId}
              opcoes={advogados.map((a) => ({ valor: a.id, rotulo: a.nome }))}
            />

            <Campo
              rotulo="Valor da causa"
              tipo="moeda"
              disabled={salvando}
              valor={valorCausa}
              aoMudar={definirValorCausa}
            />

            <Selecao
              rotulo="Fase"
              obrigatorio
              className="sm:col-span-2"
              disabled={salvando}
              valor={faseId}
              aoMudar={(v) => {
                definirFaseId(v);
                definirErros((e) => ({ ...e, faseId: '' }));
              }}
              opcoes={config.fases
                .filter((f) => f.ativo && f.id)
                .map((f) => ({ valor: f.id!, rotulo: f.rotulo }))}
              erro={erros.faseId || undefined}
            />
          </div>

          <AreaTexto
            rotulo="Observações"
            caixa="livre"
            linhas={3}
            maxCaracteres={3000}
            placeholder="Anotações do processo"
            disabled={salvando}
            valor={observacoes}
            aoMudar={definirObservacoes}
          />
        </CorpoCartao>
      </Cartao>

      <div className="flex items-center justify-end gap-2">
        <Botao variante="secundaria" onClick={() => irPara('/judicial')}>
          Cancelar
        </Botao>
        <Botao
          variante="primaria"
          icone="save"
          carregando={salvando}
          onClick={() => void salvar()}
        >
          Cadastrar processo
        </Botao>
      </div>
    </div>
  );
}
