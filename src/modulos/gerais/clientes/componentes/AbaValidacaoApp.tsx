import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  ColunaFila,
  DestaqueVazio,
  Filtros,
  ItemFila,
  PainelMarca,
  TituloPainelMarca,
  filaNoTopo,
  tempoDesde,
} from "../../../../design-system";
import { useConfiguracao } from "../../../../nucleo/configuracao";
import { useNavegacao } from "../../../../nucleo/navegacao";
import { ESTILO_SITUACAO_CADASTRO_APP } from "../servicos/codigosClientes";
import {
  useDetalheCadastroApp,
  useFilaValidacaoApp,
} from "../servicos/useClientes";
import type { CadastroApp, SituacaoCadastroApp } from "../tipos";
import { PainelAnaliseCadastroApp } from "./PainelAnaliseCadastroApp";

const ROTULO_ORIGEM_ENTRADA = {
  app: "APP",
  base: "Base",
  ficha: "Novo serviço",
  closer: "Closer",
} as const;

export function AbaValidacaoApp({ abas }: { abas?: ReactNode }) {
  const { config } = useConfiguracao();
  const { buscaAtual, irPara } = useNavegacao();

  const cadastroUrl = useMemo(
    () => new URLSearchParams(buscaAtual).get("cadastro"),
    [buscaAtual],
  );

  const [situacao, definirSituacao] = useState<SituacaoCadastroApp | "todas">(
    "em_analise",
  );
  const [regiaoId, definirRegiaoId] = useState("");
  const [enviadoPor, definirEnviadoPor] = useState("");
  const [abertoId, definirAbertoId] = useState<string | null>(
    () => cadastroUrl,
  );
  const [mapaFuncionarios, definirMapaFuncionarios] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    if (cadastroUrl) {
      definirAbertoId(cadastroUrl);
    }
  }, [cadastroUrl]);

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

  const mapaCadastrosPorId = useMemo(
    () => Object.fromEntries(cadastros.map((c) => [c.id, c])),
    [cadastros],
  );

  const funcionarios = useMemo(
    () =>
      Object.entries(mapaFuncionarios)
        .map(([valor, rotulo]) => ({ valor, rotulo }))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR")),
    [mapaFuncionarios],
  );

  function fecharPainel() {
    definirAbertoId(null);
    if (cadastroUrl) {
      irPara("/clientes?aba=validacao", { substituir: true });
    }
  }

  // tela larga: a fila fica ao lado e o primeiro da fila já abre
  useEffect(() => {
    if (abertoId || cadastros.length === 0) return;
    if (window.matchMedia("(min-width: 1024px)").matches)
      definirAbertoId(cadastros[0].id);
  }, [abertoId, cadastros]);

  const ROTULO_FILA: Record<string, string> = {
    em_analise: "Em análise",
    devolvido: "Devolvidos",
    aprovado: "Aprovados",
    encerrado: "Encerrados",
    todas: "Todos",
  };
  const titulo = (
    <TituloPainelMarca contagem={carregando ? undefined : cadastros.length}>
      {ROTULO_FILA[situacao] ?? "Fila"}
    </TituloPainelMarca>
  );
  const acoes = (
    <Filtros
          temFiltroAtivo={Boolean(
            situacao !== "em_analise" || regiaoId || enviadoPor,
          )}
          aoLimpar={() => {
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
  );

  const noTopo = filaNoTopo(cadastros.length);
  const fila = (
    <ColunaFila ocultarNoCelular={Boolean(abertoId)} emGrade={noTopo}>
      {carregando && cadastros.length === 0 && (
        <p className="px-3 py-6 text-center text-sm text-texto-suave">Carregando…</p>
      )}
      {erro && (
        <button
          type="button"
          onClick={recarregar}
          className="w-full rounded-xl px-3 py-6 text-center text-sm text-texto-suave hover:bg-superficie cursor-pointer"
        >
          {erro}
        </button>
      )}
      {cadastros.map((c) => {
        const sit = ESTILO_SITUACAO_CADASTRO_APP[c.situacao] ?? ESTILO_SITUACAO_CADASTRO_APP.em_analise;
        const apoio = [
          c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId,
          tempoDesde(c.recebidoEm),
          c.versao > 1 ? `v${c.versao}` : "",
          c.clienteExistenteId ? "Atualização" : "",
          c.origem !== "app" ? ROTULO_ORIGEM_ENTRADA[c.origem] : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <ItemFila
            key={c.id}
            nome={c.nome}
            apoio={apoio}
            // com o filtro numa situação só, ela já está no título
            pilula={situacao === "todas" ? sit.rotulo : undefined}
            tomPilula={sit.tom}
            ativo={c.id === abertoId}
            aoClicar={() => definirAbertoId(c.id)}
          />
        );
      })}
    </ColunaFila>
  );

  if (abertoId) {
    return (
      <PainelAnaliseCadastroApp
        abas={abas}
        titulo={titulo}
        acoes={acoes}
        fila={fila}
        filaNoTopo={noTopo}
        ocultarSituacao={situacao !== "todas"}
        cadastro={detalheCadastro}
        carregando={carregandoDetalhe}
        erro={erroDetalhe}
        aoTentarNovamente={recarregarDetalhe}
        processando={processandoId === abertoId}
        aoVoltar={fecharPainel}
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
    <PainelMarca abas={abas} titulo={titulo} acoes={acoes} lateral={fila} lateralNoTopo={noTopo}>
      {!carregando && !erro && cadastros.length === 0 && <DestaqueVazio titulo="Nenhum cadastro na fila" />}
    </PainelMarca>
  );
}
