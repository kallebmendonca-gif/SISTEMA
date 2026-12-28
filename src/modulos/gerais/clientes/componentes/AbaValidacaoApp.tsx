import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Filtros,
  Selo,
  Tabela,
  navegacaoNaFila,
  haQuanto,
} from "../../../../design-system";
import type { ColunaTabela } from "../../../../design-system";
import { useConfiguracao } from "../../../../nucleo/configuracao";
import { useNavegacao } from "../../../../nucleo/navegacao";
import { useEstadoGuardado } from "../../../../nucleo/navegacao/estadoGuardado";
import { ESTILO_SITUACAO_CADASTRO_APP, formatarDataHoraBr, rotuloSetorPedido } from "../servicos/codigosClientes";
import {
  useDetalheCadastroApp,
  useFilaValidacaoApp,
} from "../servicos/useClientes";
import type { CadastroApp, SituacaoCadastroApp } from "../tipos";
import { PainelAnaliseCadastroApp } from "./PainelAnaliseCadastroApp";

const ROTULO_ORIGEM_ENTRADA = {
  app: "Aplicativo",
  base: "Base",
  ficha: "Novo serviço",
} as const;

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** lista dos cadastros a validar; o escolhido abre no lugar dela, com endereço próprio (?cadastro=) */
export function AbaValidacaoApp({ abas }: { abas?: ReactNode }) {
  const { config } = useConfiguracao();
  const { buscaAtual, irPara } = useNavegacao();

  const abertoId = useMemo(
    () => new URLSearchParams(buscaAtual).get("cadastro"),
    [buscaAtual],
  );
  const abrir = (id: string, substituir = false) =>
    irPara(`/clientes?aba=validacao&cadastro=${encodeURIComponent(id)}`, { substituir });
  const fechar = () => irPara("/clientes?aba=validacao");

  const [busca, definirBusca] = useEstadoGuardado("validacao.busca", "");
  const [situacao, definirSituacao] = useEstadoGuardado<SituacaoCadastroApp | "todas">("validacao.situacao", "em_analise");
  const [regiaoId, definirRegiaoId] = useEstadoGuardado("validacao.regiaoId", "");
  const [enviadoPor, definirEnviadoPor] = useEstadoGuardado("validacao.enviadoPor", "");
  const [mapaFuncionarios, definirMapaFuncionarios] = useState<
    Record<string, string>
  >({});

  const {
    cadastros,
    carregando,
    erro,
    processandoId,
    recarregar,
    aprovar,
    devolver,
    encerrar,
  } = useFilaValidacaoApp({ situacao, regiaoId, enviadoPor });

  const {
    cadastro: detalheCadastro,
    carregando: carregandoDetalhe,
    erro: erroDetalhe,
    recarregar: recarregarDetalhe,
    recarregarSilencioso: recarregarDetalheSilencioso,
  } = useDetalheCadastroApp(abertoId);

  useEffect(() => {
    if (cadastros.length === 0) return;
    definirMapaFuncionarios((atual) => {
      let mudou = false;
      const proximo = { ...atual };
      for (const c of cadastros) {
        if (c.enviadoPorId && proximo[c.enviadoPorId] !== c.enviadoPorNome) {
          proximo[c.enviadoPorId] = c.enviadoPorNome;
          mudou = true;
        }
      }
      return mudou ? proximo : atual;
    });
  }, [cadastros]);

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  const funcionarios = useMemo(
    () =>
      Object.entries(mapaFuncionarios)
        .map(([valor, rotulo]) => ({ valor, rotulo }))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR")),
    [mapaFuncionarios],
  );

  const lista = useMemo(() => {
    const termo = semAcento(busca.trim());
    const digitos = busca.replace(/\D/g, "");
    if (!termo) return cadastros;
    return cadastros.filter(
      (c) =>
        semAcento(c.nome).includes(termo) ||
        (digitos.length >= 3 && c.cpf.replace(/\D/g, "").includes(digitos)),
    );
  }, [cadastros, busca]);

  const nomeRegiao = (c: CadastroApp) => c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId;

  const colunas: ColunaTabela<CadastroApp>[] = [
    {
      id: "nome",
      cabecalho: "Nome",
      ordenavel: true,
      valorOrdenacao: (c) => c.nome,
      renderizar: (c) => (
        <span className="block">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {c.nome}
            {c.versao > 1 && <Selo tom="alerta">Versão {c.versao}</Selo>}
            {/* depois de aprovado, todo cadastro tem cliente: só informa enquanto se decide */}
            {c.clienteExistenteId && c.situacao === "em_analise" && <Selo tom="neutro">Atualização</Selo>}
          </span>
          <span className="block text-xs font-normal tabular-nums text-texto-suave">{c.cpf}</span>
          {/* no celular, o que as colunas escondidas mostram */}
          <span className="block text-xs font-normal text-texto-suave md:hidden">
            {[nomeRegiao(c), rotuloSetorPedido(c.servico?.modulo), ROTULO_ORIGEM_ENTRADA[c.origem]].join(" · ")}
          </span>
          <span className="block text-xs font-normal text-texto-suave md:hidden">{c.enviadoPorNome}</span>
        </span>
      ),
    },
    {
      id: "regiao",
      cabecalho: config.escritorio.rotulos.unidade ?? "Região",
      ordenavel: true,
      valorOrdenacao: nomeRegiao,
      classeCabecalho: "hidden md:table-cell",
      classeCelula: "hidden md:table-cell",
      renderizar: nomeRegiao,
    },
    {
      id: "servico",
      cabecalho: "Serviço",
      classeCabecalho: "hidden md:table-cell",
      classeCelula: "hidden md:table-cell",
      renderizar: (c) => rotuloSetorPedido(c.servico?.modulo),
    },
    {
      id: "origem",
      cabecalho: "Origem",
      classeCabecalho: "hidden lg:table-cell",
      classeCelula: "hidden lg:table-cell",
      renderizar: (c) => ROTULO_ORIGEM_ENTRADA[c.origem],
    },
    {
      id: "enviadoPor",
      cabecalho: "Enviado por",
      ordenavel: true,
      valorOrdenacao: (c) => c.enviadoPorNome,
      classeCabecalho: "hidden md:table-cell",
      classeCelula: "hidden md:table-cell",
      renderizar: (c) => c.enviadoPorNome,
    },
    {
      id: "recebido",
      cabecalho: "Recebido",
      ordenavel: true,
      valorOrdenacao: (c) => -new Date(c.recebidoEm).getTime(),
      classeCelula: "whitespace-nowrap tabular-nums",
      renderizar: (c) => <span title={formatarDataHoraBr(c.recebidoEm)}>{haQuanto(c.recebidoEm)}</span>,
    },
  ];
  // na fila de sempre todos estão em análise: a coluna só aparece quando o filtro muda isso
  if (situacao !== "em_analise") {
    colunas.push({
      id: "situacao",
      cabecalho: "Situação",
      renderizar: (c) => {
        const sit = ESTILO_SITUACAO_CADASTRO_APP[c.situacao] ?? ESTILO_SITUACAO_CADASTRO_APP.em_analise;
        return <Selo tom={sit.tom}>{sit.rotulo}</Selo>;
      },
    });
  }

  const temFiltro = Boolean(busca || situacao !== "em_analise" || regiaoId || enviadoPor);

  if (abertoId) {
    return (
      <PainelAnaliseCadastroApp
        navegacao={navegacaoNaFila(lista, abertoId, (id) => abrir(id, true))}
        ocultarSituacao={detalheCadastro?.situacao === "em_analise"}
        cadastro={detalheCadastro}
        carregando={carregandoDetalhe}
        erro={erroDetalhe}
        aoTentarNovamente={recarregarDetalhe}
        processando={processandoId === abertoId}
        aoVoltar={fechar}
        aoAprovar={async (opcoes) => {
          const res = await aprovar(abertoId, opcoes);
          await recarregarDetalheSilencioso();
          return res;
        }}
        aoDevolver={async (texto, checklist) => {
          const res = await devolver(abertoId, texto, checklist);
          await recarregarDetalheSilencioso();
          return res;
        }}
        aoEncerrar={async (texto) => {
          const res = await encerrar(abertoId, texto);
          await recarregarDetalheSilencioso();
          return res;
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {abas}
      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Buscar por nome ou CPF"
        temFiltroAtivo={temFiltro}
        aoLimpar={() => {
          definirBusca("");
          definirSituacao("em_analise");
          definirRegiaoId("");
          definirEnviadoPor("");
        }}
      selecoes={[
        {
          id: "situacao",
          rotulo: "Situação",
          valor: situacao,
          padrao: "em_analise",
          aoMudar: (v) =>
            definirSituacao(
              (v || "todas") as SituacaoCadastroApp | "todas",
            ),
          opcoes: [
            { valor: "em_analise", rotulo: "Em análise" },
            { valor: "devolvido", rotulo: "Devolvidos" },
            { valor: "aprovado", rotulo: "Aprovados" },
            { valor: "encerrado", rotulo: "Encerrados" },
            { valor: "todas", rotulo: "Todas" },
          ],
        },
        {
          id: "regiao",
          rotulo: `Todas as ${config.escritorio.rotulos.unidades ?? "regiões"}`,
          valor: regiaoId,
          aoMudar: definirRegiaoId,
          opcoes: config.unidades.map((u) => ({
            valor: u.id,
            rotulo: u.nome,
          })),
        },
        {
          id: "funcionario",
          rotulo: "Todos os funcionários",
          valor: enviadoPor,
          aoMudar: definirEnviadoPor,
          opcoes: funcionarios,
        },
      ]}
      />
      <Tabela
        dados={lista}
        colunas={colunas}
        obterChave={(c) => c.id}
        itensPorPagina={50}
        carregando={carregando && cadastros.length === 0}
        erro={erro}
        aoTentarNovamente={recarregar}
        aoClicarLinha={(c) => abrir(c.id)}
        contagem={temFiltro}
        vazioTitulo={temFiltro ? "Nenhum cadastro encontrado" : "Nenhum cadastro para validar"}
        compacta
      />
    </div>
  );
}
