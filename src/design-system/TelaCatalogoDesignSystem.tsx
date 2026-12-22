import { useState } from 'react';
import {
  Abas,
  Alternador,
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  CampoEndereco,
  Cartao,
  CorpoCartao,
  ENDERECO_VAZIO,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Filtros,
  Gaveta,
  GradeKpis,
  Grafico,
  Kpi,
  LinhaDoTempo,
  LogoEscritorio,
  Modal,
  QuadroVinculo,
  Selecao,
  SelecaoUf,
  Selo,
  Tabela,
  formatarMoedaBrl,
  useAviso,
  Mensagem,
  Bloco,
  TabelaLivre,
  TituloSecao,
  Colunas,
  Coluna,
  Opcao,
  BotaoLink,
} from './index';
import type {
  ColunaTabela,
  EstadoVinculoVisual,
  ValorEndereco,
} from './index';
import {
  BarraDecisao,
  CabecalhoDestaque,
  CartaoDestaque,
  ColunaFila,
  DadoRotulado,
  ItemConferencia,
  ItemFila,
  MarcaSituacao,
  PainelMarca,
  Pilula,
  TituloPainelMarca,
  filaNoTopo,
} from './index';
import { useConfiguracao } from '../nucleo/configuracao';

interface LinhaDemo {
  id: string;
  nome: string;
  unidade: string;
  valor: number;
  status: 'Liberado' | 'Em análise' | 'Indeferido';
}

const LINHAS_TABELA: LinhaDemo[] = [
  { id: '1', nome: 'Antônio Carlos dos Santos', unidade: 'Região 8', valor: 1412, status: 'Liberado' },
  { id: '2', nome: 'Maria de Fátima Oliveira', unidade: 'Região 5', valor: 2824, status: 'Em análise' },
  { id: '3', nome: 'José Ribamar Ferreira', unidade: 'Região 2', valor: 1412, status: 'Liberado' },
  { id: '4', nome: 'Francisca das Chagas Lima', unidade: 'Região 8', valor: 4236, status: 'Indeferido' },
  { id: '5', nome: 'Sebastião Gomes Pereira', unidade: 'Região 5', valor: 1412, status: 'Em análise' },
];

const DADOS_BARRAS = [
  { rotulo: 'Jan', defeso: 42, previdenciario: 28 },
  { rotulo: 'Fev', defeso: 56, previdenciario: 34 },
  { rotulo: 'Mar', defeso: 71, previdenciario: 39 },
  { rotulo: 'Abr', defeso: 64, previdenciario: 45 },
];

const DADOS_ROSCA = [
  { rotulo: 'Liberado', valor: 54 },
  { rotulo: 'Em análise', valor: 29 },
  { rotulo: 'Pendente', valor: 12 },
  { rotulo: 'Indeferido', valor: 5 },
];

const AMOSTRAS_TOKENS = [
  { nome: 'Primária', classe: 'bg-primaria text-primaria-texto' },
  { nome: 'Marca', classe: 'bg-marca text-primaria-texto' },
  { nome: 'Sucesso', classe: 'bg-sucesso text-primaria-texto' },
  { nome: 'Alerta', classe: 'bg-alerta text-primaria-texto' },
  { nome: 'Perigo', classe: 'bg-perigo text-primaria-texto' },
  { nome: 'Info', classe: 'bg-info text-primaria-texto' },
  { nome: 'Superfície', classe: 'bg-superficie text-texto border border-borda-forte' },
  { nome: 'Elevada', classe: 'bg-superficie-elevada text-texto border border-borda' },
];

export default function TelaCatalogoDesignSystem() {
  const { tema, modo, alternarModo } = useConfiguracao();
  const { notificar } = useAviso();

  const [abaDemo, definirAbaDemo] = useState('todos');
  const [nomeTexto, definirNomeTexto] = useState('JOÃO DA SILVA');
  const [textoLivre, definirTextoLivre] = useState('Consultor Jurídico');
  const [cpf, definirCpf] = useState('529.982.247-25');
  const [rg, definirRg] = useState('12345678X');
  const [email, definirEmail] = useState('ana@escritorio.com.br');
  const [pix, definirPix] = useState('ChaveAleatoria-AbC123');
  const [telefone, definirTelefone] = useState('(91) 98877-6655');
  const [data, definirData] = useState('2024-05-10');
  const [moeda, definirMoeda] = useState('R$ 1.412,00');
  const [numero, definirNumero] = useState('12');
  const [observacao, definirObservacao] = useState('');
  const [ufDemo, definirUfDemo] = useState('PA');
  const [enderecoDemo, definirEnderecoDemo] =
    useState<ValorEndereco>(ENDERECO_VAZIO);
  const [selecao, definirSelecao] = useState('regiao-8');
  const [caixaMarcada, definirCaixaMarcada] = useState(true);
  const [alternadorLigado, definirAlternadorLigado] = useState(true);
  const [buscaTabela, definirBuscaTabela] = useState('');
  const [filtroStatus, definirFiltroStatus] = useState('');
  const [selecionados, definirSelecionados] = useState<string[]>(['1']);
  const [modalAberto, definirModalAberto] = useState(false);
  const [gavetaAberta, definirGavetaAberta] = useState(false);
  const [estadoVinculoDemo, definirEstadoVinculoDemo] =
    useState<EstadoVinculoVisual>('ativo');

  const linhasFiltradas = LINHAS_TABELA.filter((l) => {
    const buscaOk =
      !buscaTabela ||
      l.nome.toLowerCase().includes(buscaTabela.toLowerCase()) ||
      l.unidade.toLowerCase().includes(buscaTabela.toLowerCase());
    const statusOk = !filtroStatus || l.status === filtroStatus;
    return buscaOk && statusOk;
  });

  const colunas: ColunaTabela<LinhaDemo>[] = [
    {
      id: 'nome',
      cabecalho: 'Cliente',
      ordenavel: true,
      valorOrdenacao: (l) => l.nome,
      renderizar: (l) => <span className="font-medium text-texto">{l.nome}</span>,
    },
    {
      id: 'unidade',
      cabecalho: 'Unidade',
      ordenavel: true,
      valorOrdenacao: (l) => l.unidade,
      renderizar: (l) => l.unidade,
    },
    {
      id: 'valor',
      cabecalho: 'Valor',
      alinhamento: 'direita',
      ordenavel: true,
      valorOrdenacao: (l) => l.valor,
      renderizar: (l) => formatarMoedaBrl(l.valor),
    },
    {
      id: 'status',
      cabecalho: 'Situação',
      renderizar: (l) => (
        <Selo
          tom={
            l.status === 'Liberado'
              ? 'sucesso'
              : l.status === 'Em análise'
                ? 'info'
                : 'perigo'
          }
          icone={
            l.status === 'Liberado'
              ? 'check'
              : l.status === 'Em análise'
                ? 'clock'
                : 'x-circle'
          }
        >
          {l.status}
        </Selo>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <CabecalhoPagina
        titulo="Design System"
        trilha={['Design System']}
        acoes={
          <div className="flex flex-wrap items-center gap-2.5">
            <Botao
              variante="secundaria"
              icone={modo === 'escuro' ? 'sun' : 'moon'}
              onClick={alternarModo}
            >
              {modo === 'escuro' ? 'Modo claro' : 'Modo escuro'}
            </Botao>
          </div>
        }
      />

      {/* Identidade e tokens ativos */}
      <Cartao>
        <CabecalhoCartao
          titulo="Identidade e tokens semânticos ativos"
          descricao={`Escritório: ${tema.nomeEscritorio} · Raio: ${tema.raio} · Densidade: ${tema.densidade}`}
          acoes={<LogoEscritorio logo={tema.logo} className="h-9 w-9" />}
        />
        <CorpoCartao className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {AMOSTRAS_TOKENS.map((amostra) => (
              <div
                key={amostra.nome}
                className={`rounded-padrao px-3 py-4 text-center text-xs font-medium ${amostra.classe}`}
              >
                {amostra.nome}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-9">
            {[
              { rotulo: 'S1', classe: 'bg-serie-1' },
              { rotulo: 'S2', classe: 'bg-serie-2' },
              { rotulo: 'S3', classe: 'bg-serie-3' },
              { rotulo: 'S4', classe: 'bg-serie-4' },
              { rotulo: 'S5', classe: 'bg-serie-5' },
              { rotulo: 'S6', classe: 'bg-serie-6' },
              { rotulo: 'S7', classe: 'bg-serie-7' },
              { rotulo: 'S8', classe: 'bg-serie-8' },
            ].map((serie) => (
              <div
                key={serie.rotulo}
                className={`rounded-sm py-2 text-center text-xs font-mono text-primaria-texto ${serie.classe}`}
              >
                {serie.rotulo}
              </div>
            ))}
            <div className="rounded-sm py-2 text-center text-xs font-mono text-texto bg-serie-neutra">
              Neutra
            </div>
          </div>
        </CorpoCartao>
      </Cartao>

      {/* Botoes e Selos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Cartao>
          <CabecalhoCartao
            titulo="Botão"
            descricao="Variantes semânticas, tamanhos, ícones e estado de carregamento."
          />
          <CorpoCartao className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Botao variante="primaria">Primária</Botao>
              <Botao variante="secundaria">Secundária</Botao>
              <Botao variante="fantasma">Fantasma</Botao>
              <Botao variante="perigo" icone="x-circle">
                Perigo
              </Botao>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Botao tamanho="sm" icone="plus">
                Pequeno
              </Botao>
              <Botao tamanho="md" icone="check">
                Padrão
              </Botao>
              <Botao tamanho="lg" iconeDireita="arrow-right">
                Grande
              </Botao>
              <Botao carregando>Carregando</Botao>
              <Botao disabled>Desabilitado</Botao>
            </div>
          </CorpoCartao>
        </Cartao>

        <Cartao>
          <CabecalhoCartao
            titulo="Selo (tons de negócio)"
            descricao="O texto diz a situação e a cor reforça; ícone só quando acrescenta algo."
          />
          <CorpoCartao className="flex flex-wrap gap-2.5">
            <Selo tom="neutro">Neutro</Selo>
            <Selo tom="info">Em análise</Selo>
            <Selo tom="sucesso">Liberado</Selo>
            <Selo tom="alerta">Pendente</Selo>
            <Selo tom="perigo">Indeferido</Selo>
            <Selo tom="marca" icone="award">Campanha ativa</Selo>
          </CorpoCartao>
        </Cartao>
      </div>

      {/* Campos, AreaTexto, SelecaoUf, CampoEndereco, Selecao, Caixa, Alternador */}
      <Cartao>
        <CabecalhoCartao titulo="Entradas de formulário" />
        <CorpoCartao className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Campo
              rotulo="Nome completo"
              tipo="nome"
              valor={nomeTexto}
              aoMudar={definirNomeTexto}
              obrigatorio
            />
            <Campo
              rotulo="Texto (caixa livre)"
              tipo="texto"
              caixa="livre"
              valor={textoLivre}
              aoMudar={definirTextoLivre}
            />
            <Campo
              rotulo="CPF"
              tipo="cpf"
              valor={cpf}
              aoMudar={definirCpf}
            />
            <Campo
              rotulo="RG"
              tipo="rg"
              valor={rg}
              aoMudar={definirRg}
            />
            <Campo
              rotulo="E-mail"
              tipo="email"
              valor={email}
              aoMudar={definirEmail}
            />
            <Campo
              rotulo="Chave Pix"
              tipo="pix"
              valor={pix}
              aoMudar={definirPix}
            />
            <Campo
              rotulo="Telefone"
              tipo="telefone"
              valor={telefone}
              aoMudar={definirTelefone}
            />
            <Campo
              rotulo="Data de requerimento"
              tipo="data"
              valor={data}
              aoMudar={definirData}
            />
            <Campo
              rotulo="Valor do benefício"
              tipo="moeda"
              valor={moeda}
              aoMudar={definirMoeda}
            />
            <Campo
              rotulo="Parcelas"
              tipo="numero"
              valor={numero}
              aoMudar={definirNumero}
              erro="Exemplo de erro"
            />
            <SelecaoUf
              rotulo="UF"
              valor={ufDemo}
              aoMudar={definirUfDemo}
            />
            <Selecao
              rotulo="Unidade"
              valor={selecao}
              aoMudar={definirSelecao}
              opcoes={[
                { valor: 'sede', rotulo: 'Sede Administrativa' },
                { valor: 'regiao-8', rotulo: 'Região 8' },
                { valor: 'regiao-5', rotulo: 'Região 5' },
              ]}
            />
          </div>

          <AreaTexto
            rotulo="Observações"
            linhas={2}
            valor={observacao}
            aoMudar={definirObservacao}
            placeholder="Digite observações"
          />

          <div className="space-y-3 border-t border-borda pt-5">
            <h3 className="text-sm font-semibold text-texto">Endereço</h3>
            <CampoEndereco
              valor={enderecoDemo}
              aoMudar={definirEnderecoDemo}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-borda pt-5 sm:grid-cols-2 items-center">
            <Caixa
              rotulo="Confirmar documentação conferida"
              marcado={caixaMarcada}
              aoMudar={definirCaixaMarcada}
            />
            <Alternador
              rotulo="Notificar por e-mail"
              ligado={alternadorLigado}
              aoMudar={definirAlternadorLigado}
            />
          </div>
        </CorpoCartao>
      </Cartao>

      {/* KPIs */}
      <Colunas>
        <Coluna>
          <Cartao>
            <CabecalhoCartao titulo="Mensagem" />
            <CorpoCartao className="space-y-2">
              <Mensagem tom="perigo">Não foi possível salvar</Mensagem>
              <Mensagem acao={<Botao variante="secundaria" tamanho="sm">Ver</Botao>}>3 cadastros com pendência</Mensagem>
              <Mensagem tom="info">Em edição no APP</Mensagem>
              <Mensagem tom="sucesso">Senha emitida</Mensagem>
              <Mensagem tom="neutro">Este CPF já é cliente</Mensagem>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Cadastro">
                <Opcao role="radio" selecionada>Geral</Opcao>
                <Opcao role="radio" selecionada={false}>Closer</Opcao>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Opcao forma="pilula" selecionada>Aprovar</Opcao>
                <Opcao forma="pilula" selecionada={false}>Reprovar</Opcao>
                <BotaoLink href="#" variante="secundaria" tamanho="sm" icone="external-link">Abrir</BotaoLink>
              </div>
            </CorpoCartao>
          </Cartao>
        </Coluna>
        <Coluna>
          <Cartao>
            <CabecalhoCartao titulo="Bloco e tabela livre" />
            <CorpoCartao className="space-y-3">
              <TituloSecao>Contas</TituloSecao>
              <Bloco disposicao="linha">
                Conta principal
                <Selo tom="sucesso">Ativa</Selo>
              </Bloco>
              <Bloco disposicao="linha" inativo>
                Conta antiga
                <Selo tom="neutro">Inativa</Selo>
              </Bloco>
              <TabelaLivre>
                <thead>
                  <tr>
                    <th>Parcela</th>
                    <th>Vence</th>
                    <th className="text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  <tr>
                    <td>1</td>
                    <td>10/01/2027</td>
                    <td className="text-right">R$ 450,00</td>
                  </tr>
                  <tr className="font-semibold">
                    <td colSpan={2}>Total</td>
                    <td className="text-right">R$ 450,00</td>
                  </tr>
                </tbody>
              </TabelaLivre>
            </CorpoCartao>
          </Cartao>
        </Coluna>
      </Colunas>

      <GradeKpis>
        <Kpi rotulo="Clientes ativos" valor="1.284" variacao="+8,4%" tom="sucesso" />
        <Kpi rotulo="Em validação" valor="42" variacao="SLA 24h" tom="alerta" />
        <Kpi rotulo="Recebimentos do mês" valor="R$ 184.200" variacao="+12,1%" tom="marca" />
        <Kpi rotulo="Indeferidos" valor="19" variacao="-3,2%" tom="perigo" critico />
      </GradeKpis>

      {/* Abas, Filtros e Tabela */}
      <div className="space-y-4">
        <Abas
          ativa={abaDemo}
          aoSelecionar={definirAbaDemo}
          itens={[
            { id: 'todos', rotulo: 'Todos', icone: 'layers', contador: LINHAS_TABELA.length },
            { id: 'liberados', rotulo: 'Liberados', icone: 'check-circle', contador: 2 },
            { id: 'pendentes', rotulo: 'Em análise', icone: 'clock', contador: 2 },
          ]}
        />

        <Filtros
          busca={buscaTabela}
          aoMudarBusca={definirBuscaTabela}
          placeholderBusca="Filtrar demonstração da tabela..."
          temFiltroAtivo={Boolean(buscaTabela || filtroStatus)}
          aoLimpar={() => {
            definirBuscaTabela('');
            definirFiltroStatus('');
          }}
          selecoes={[
            {
              id: 'status',
              rotulo: 'Todas as situações',
              valor: filtroStatus,
              aoMudar: definirFiltroStatus,
              opcoes: [
                { valor: 'Liberado', rotulo: 'Liberado' },
                { valor: 'Em análise', rotulo: 'Em análise' },
                { valor: 'Indeferido', rotulo: 'Indeferido' },
              ],
            },
          ]}
        />

        <Tabela
          dados={linhasFiltradas}
          colunas={colunas}
          obterChave={(l) => l.id}
          itensPorPagina={4}
          selecionavel
          selecionados={selecionados}
          aoMudarSelecao={definirSelecionados}
          acoesLinha={(l) => (
            <Botao
              variante="fantasma"
              tamanho="sm"
              icone="eye"
              onClick={() =>
                notificar({
                  tom: 'info',
                  titulo: `Registro selecionado: ${l.nome}`,
                  descricao: `${l.unidade} · ${l.status}`,
                })
              }
            >
              Inspecionar
            </Botao>
          )}
        />
      </div>

      {/* Graficos */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Grafico
          tipo="barras"
          titulo="Gráfico de barras"
          descricao="Séries --serie-1 e --serie-2"
          dados={DADOS_BARRAS}
          series={[
            { chave: 'defeso', rotulo: 'Defeso', indiceCor: 1 },
            { chave: 'previdenciario', rotulo: 'Previdenciário', indiceCor: 2 },
          ]}
        />
        <Grafico
          tipo="linhas"
          titulo="Gráfico de linhas"
          descricao="Evolução mensal"
          dados={DADOS_BARRAS}
          series={[
            { chave: 'defeso', rotulo: 'Defeso', indiceCor: 1 },
            { chave: 'previdenciario', rotulo: 'Previdenciário', indiceCor: 3 },
          ]}
        />
        <Grafico
          tipo="rosca"
          titulo="Gráfico de rosca"
          descricao="Distribuição por situação"
          dados={DADOS_ROSCA}
          series={[{ chave: 'valor', rotulo: 'Total', indiceCor: 1 }]}
        />
      </div>

      {/* QuadroVinculo e LinhaDoTempo */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <QuadroVinculo
            titulo="Vínculo interativo (Ativo / Desativado)"
            descricao="Bloco usado na ficha única da equipe em RH."
            icone="key"
            estado={estadoVinculoDemo}
            podeAlterar
            aoAlternar={(ligar) =>
              definirEstadoVinculoDemo(ligar ? 'ativo' : 'desativado')
            }
          >
            <p className="text-sm text-texto-suave">
              Conteúdo do vínculo visível quando ligado. Use o alternador no
              canto superior direito para testar a transição.
            </p>
          </QuadroVinculo>

          <QuadroVinculo
            titulo="Vínculo pendente"
            descricao="Exemplo de integração aguardando provisionamento externo."
            icone="server"
            estado="pendente"
          >
            <p className="text-sm text-texto-suave">
              Aguardando criação de credencial no servidor-adv.
            </p>
          </QuadroVinculo>
        </div>

        <Cartao>
          <CabecalhoCartao
            titulo="Linha do tempo"
            descricao="Histórico cronológico de eventos e auditoria."
          />
          <CorpoCartao>
            <LinhaDoTempo
              eventos={[
                {
                  id: 'e1',
                  titulo: 'Benefício liberado',
                  descricao: 'Comprovante recebido e parcelas geradas na Cobrança.',
                  data: '11/12/2026 10:15',
                  autor: 'Saulo Ferreira',
                  tom: 'sucesso',
                  icone: 'check',
                },
                {
                  id: 'e2',
                  titulo: 'Documentação enviada pelo APP',
                  descricao: '4 arquivos sincronizados na pasta do cliente.',
                  data: '09/12/2026 15:40',
                  autor: 'Renata Lopes',
                  tom: 'info',
                  icone: 'folder',
                },
                {
                  id: 'e3',
                  titulo: 'Pendência de assinatura sinalizada',
                  descricao: 'Aguardando reenvio de procuração legível.',
                  data: '07/12/2026 09:05',
                  autor: 'Camila Andrade',
                  tom: 'alerta',
                  icone: 'alerta',
                },
              ]}
            />
          </CorpoCartao>
        </Cartao>
      </div>

      {/* Painel da marca: fila e item aberto (Validação, Express) */}
      <DemoPainelMarca />

      {/* Modal, Gaveta e Avisos */}
      <Cartao>
        <CabecalhoCartao
          titulo="Sobreposições e notificações"
          descricao="Modal, Gaveta e Aviso (toast) com fechamento por ESC e acessibilidade."
        />
        <CorpoCartao className="flex flex-wrap gap-2.5">
          <Botao variante="primaria" onClick={() => definirModalAberto(true)}>
            Abrir Modal
          </Botao>
          <Botao variante="secundaria" onClick={() => definirGavetaAberta(true)}>
            Abrir Gaveta
          </Botao>
          <Botao
            variante="secundaria"
            icone="check-circle"
            onClick={() =>
              notificar({
                tom: 'sucesso',
                titulo: 'Alteração salva com sucesso',
                descricao: 'Os dados foram atualizados na camada de serviços.',
              })
            }
          >
            Aviso Sucesso
          </Botao>
          <Botao
            variante="secundaria"
            icone="alerta"
            onClick={() =>
              notificar({
                tom: 'alerta',
                titulo: 'Atenção ao prazo da campanha',
                descricao: 'Restam 3 dias para validação das unidades.',
              })
            }
          >
            Aviso Alerta
          </Botao>
          <Botao
            variante="perigo"
            icone="x-circle"
            onClick={() =>
              notificar({
                tom: 'perigo',
                titulo: 'Falha ao sincronizar documento',
                descricao: 'Verifique a conexão com o servidor de arquivos.',
              })
            }
          >
            Aviso Erro
          </Botao>
        </CorpoCartao>
      </Cartao>

      {/* Estados: Vazio, Carregando, Erro */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <EstadoVazio
          titulo="Estado vazio"
          descricao="Usado quando uma busca ou listagem não retorna registros."
          acao={<Botao variante="secundaria" tamanho="sm">Limpar filtros</Botao>}
        />
        <EstadoCarregando variante="linhas" quantidade={4} />
        <EstadoErro
          mensagem="Simulação de falha na leitura do serviço para demonstrar o estado de erro."
          aoTentarNovamente={() =>
            notificar({
              tom: 'info',
              titulo: 'Nova tentativa acionada',
            })
          }
        />
      </div>

      <Modal
        aberto={modalAberto}
        aoFechar={() => definirModalAberto(false)}
        titulo="Confirmação de ação"
        descricao="Exemplo de modal acessível com fechamento via tecla ESC."
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirModalAberto(false)}>
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              onClick={() => {
                definirModalAberto(false);
                notificar({ tom: 'sucesso', titulo: 'Ação confirmada no modal' });
              }}
            >
              Confirmar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">
          Todos os modais seguem os tokens semânticos de superfície, borda e
          contraste definidos pelo tema ativo.
        </p>
      </Modal>

      <Gaveta
        aberto={gavetaAberta}
        aoFechar={() => definirGavetaAberta(false)}
        titulo="Detalhes rápidos"
        descricao="Gaveta lateral para visualização sem perder o contexto da lista."
      >
        <p className="text-sm text-texto-suave">
          Ideal para fichas resumidas de clientes, histórico de encaminhamentos
          e conferência de documentos.
        </p>
      </Gaveta>
    </div>
  );
}

const FILA_DEMO = [
  { id: '1', nome: 'MARIA DAS GRAÇAS LIMA', apoio: 'Bragança · 2 h', pilula: 'Em análise' },
  { id: '2', nome: 'JOÃO PEDRO SANTOS', apoio: 'Augusto Corrêa · 1 dia · v2', pilula: 'Em análise' },
  { id: '3', nome: 'ANA CLÁUDIA FERREIRA', apoio: 'Viseu · 3 dias', pilula: 'Devolvido' },
];

function DemoPainelMarca() {
  const [ativo, definirAtivo] = useState('1');
  const [aba, definirAba] = useState('formulario');
  const [marcas, definirMarcas] = useState<Record<string, 'aprovado' | 'reprovado' | 'pendente'>>({
    doc: 'aprovado',
    video: 'pendente',
    contrato: 'reprovado',
  });
  const item = FILA_DEMO.find((f) => f.id === ativo) ?? FILA_DEMO[0];
  const caixas = [
    { id: 'doc', rotulo: 'Documento de identificação' },
    { id: 'video', rotulo: 'Vídeo' },
    { id: 'contrato', rotulo: 'Contrato' },
  ];
  const aprovados = Object.values(marcas).filter((m) => m === 'aprovado').length;
  const reprovados = Object.values(marcas).filter((m) => m === 'reprovado').length;
  function marcar(id: string, m: 'aprovado' | 'reprovado') {
    definirMarcas((a) => ({ ...a, [id]: a[id] === m ? 'pendente' : m }));
  }

  return (
    <div className="@container">
      <PainelMarca
        abas={
          <Abas
            ativa={aba}
            aoSelecionar={definirAba}
            itens={[
              { id: 'formulario', rotulo: 'Formulário', icone: 'file-text', contador: 3 },
              { id: 'express', rotulo: 'Express', icone: 'link', contador: 1 },
            ]}
          />
        }
        titulo={<TituloPainelMarca contagem={FILA_DEMO.length}>Em análise</TituloPainelMarca>}
        acoes={<Botao variante="secundaria" tamanho="sm" icone="filter">Filtros</Botao>}
        lateral={
          <ColunaFila emGrade={filaNoTopo(FILA_DEMO.length)}>
            {FILA_DEMO.map((f) => (
              <ItemFila key={f.id} nome={f.nome} apoio={f.apoio} pilula={f.pilula} ativo={f.id === ativo} aoClicar={() => definirAtivo(f.id)} />
            ))}
          </ColunaFila>
        }
        lateralNoTopo={filaNoTopo(FILA_DEMO.length)}
      >
        <CartaoDestaque>
          <CabecalhoDestaque
            rotulo="Cadastro"
            titulo={item.nome}
            pilulas={<Pilula>{item.pilula}</Pilula>}
            apoio="000.000.000-00 · Bragança"
            dados={
              <>
                <DadoRotulado rotulo="Enviado por" valor="Kalleb Mendonça" detalhe="13/12/2026 17:23" avatar="Kalleb Mendonça" />
                <DadoRotulado rotulo="Gov.br" valor="Ouro · Aprovada" detalhe="Senha informada" />
              </>
            }
          />
          <Mensagem>Reenviar o vídeo com áudio</Mensagem>
          <div className="space-y-2">
            {caixas.map((c) => {
              const m = marcas[c.id];
              return (
                <ItemConferencia
                  key={c.id}
                  titulo={c.rotulo}
                  situacao={m}
                  acoes={
                    <div className="flex gap-2">
                      {m !== 'reprovado' && (
                        <Botao variante="secundaria" icone="x" onClick={() => marcar(c.id, 'reprovado')}>
                          Reprovar
                        </Botao>
                      )}
                      {m !== 'aprovado' && (
                        <Botao variante="primaria" icone="check" onClick={() => marcar(c.id, 'aprovado')}>
                          Aprovar
                        </Botao>
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>
          <BarraDecisao
            placar={[]}
            esquerda={
              <Botao variante="secundaria" tamanho="lg" icone="archive">
                Encerrar
              </Botao>
            }
          >
            {(reprovados > 0 || aprovados === caixas.length) && (
              <Botao variante="primaria" tamanho="lg" icone={reprovados ? 'rotate-ccw' : 'check'}>
                {reprovados ? 'Devolver' : 'Aprovar'}
              </Botao>
            )}
          </BarraDecisao>
        </CartaoDestaque>
      </PainelMarca>
    </div>
  );
}
