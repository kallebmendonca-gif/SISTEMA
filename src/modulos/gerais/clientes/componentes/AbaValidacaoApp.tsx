import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Filtros,
  Selo,
  navegacaoNaFila,
  haQuanto,
} from "../../../../design-system";
import { useConfiguracao } from "../../../../nucleo/configuracao";
import { useNavegacao } from "../../../../nucleo/navegacao";
import { useEstadoGuardado } from "../../../../nucleo/navegacao/estadoGuardado";
import { ESTILO_SITUACAO_CADASTRO_APP, formatarDataHoraBr, rotuloSetorPedido } from "../servicos/codigosClientes";
import {
  useDetalheCadastroApp,
  useFilaValidacaoApp,
} from "../servicos/useClientes";
import type { CadastroApp, SituacaoCadastroApp } from "../tipos";
import { GradePessoas } from "./GradePessoas";
import { PainelAnaliseCadastroApp } from "./PainelAnaliseCadastroApp";

const ROTULO_ORIGEM_ENTRADA = {
  app: "Aplicativo",
  base: "Base",
  ficha: "Novo serviço",
} as const;

const ORDENS = [
  { valor: "antigos", rotulo: "Mais antigos primeiro" },
  { valor: "recentes", rotulo: "Mais recentes primeiro" },
  { valor: "nome", rotulo: "Nome" },
  { valor: "regiao", rotulo: "Região" },
  { valor: "enviadoPor", rotulo: "Enviado por" },
];

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** lista dos cadastros a validar; o escolhido abre no lugar dela, com endereço próprio (?cadastro=) */
export function AbaValidacaoApp({ abas }: { abas?: ReactNode }) {
  const { config } = useConfiguracao();
  const { buscaAtual, irPara, voltar, origem } = useNavegacao();

  const abertoId = useMemo(
    () => new URLSearchParams(buscaAtual).get("cadastro"),
    [buscaAtual],
  );
  const abrir = (id: string, substituir = false) =>
    irPara(`/clientes?aba=validacao&cadastro=${encodeURIComponent(id)}`, { substituir });
  /** quem veio da ficha volta para ela */
  const fechar = () => (origem ? voltar() : irPara("/clientes?aba=validacao"));

  const [busca, definirBusca] = useEstadoGuardado("validacao.busca", "");
  const [situacao, definirSituacao] = useEstadoGuardado<SituacaoCadastroApp | "todas">("validacao.situacao", "em_analise");
  const [regiaoId, definirRegiaoId] = useEstadoGuardado("validacao.regiaoId", "");
  const [enviadoPor, definirEnviadoPor] = useEstadoGuardado("validacao.enviadoPor", "");
  const [ordem, definirOrdem] = useEstadoGuardado("validacao.ordem", "antigos");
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

  const nomeRegiao = (c: CadastroApp) => c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId;

  const encontrados = useMemo(() => {
    const termo = semAcento(busca.trim());
    const digitos = busca.replace(/\D/g, "");
    if (!termo) return cadastros;
    return cadastros.filter(
      (c) =>
        semAcento(c.nome).includes(termo) ||
        (digitos.length >= 3 && c.cpf.replace(/\D/g, "").includes(digitos)),
    );
  }, [cadastros, busca]);

  const lista = useMemo(() => {
    const porTexto = (de: (c: CadastroApp) => string) => (a: CadastroApp, b: CadastroApp) => de(a).localeCompare(de(b), "pt-BR");
    const porChegada = (a: CadastroApp, b: CadastroApp) => new Date(a.recebidoEm).getTime() - new Date(b.recebidoEm).getTime();
    const comparar =
      ordem === "nome" ? porTexto((c) => c.nome)
      : ordem === "regiao" ? porTexto(nomeRegiao)
      : ordem === "enviadoPor" ? porTexto((c) => c.enviadoPorNome)
      : ordem === "recentes" ? (a: CadastroApp, b: CadastroApp) => porChegada(b, a)
      : porChegada;
    return [...encontrados].sort(comparar);
  }, [encontrados, ordem, mapaUnidades]); // eslint-disable-line react-hooks/exhaustive-deps

  const temFiltro = Boolean(busca || situacao !== "em_analise" || regiaoId || enviadoPor || ordem !== "antigos");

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
        rotuloVoltar={origem}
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
          definirOrdem("antigos");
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
        {
          id: "ordem",
          rotulo: "Ordem",
          valor: ordem,
          padrao: "antigos",
          aoMudar: (v) => definirOrdem(v || "antigos"),
          opcoes: ORDENS,
        },
      ]}
      />
      <GradePessoas
        itens={lista}
        carregando={carregando && cadastros.length === 0}
        erro={erro}
        aoTentarNovamente={recarregar}
        contagem={temFiltro}
        vazioTitulo={temFiltro ? "Nenhum cadastro encontrado" : "Nenhum cadastro para validar"}
        aoAbrir={(c) => abrir(c.id)}
        pessoa={(c) => ({
          nome: c.nome,
          apoio: c.cpf,
          foto: { tipo: "cadastro", id: c.id },
          tempo: <span title={formatarDataHoraBr(c.recebidoEm)}>{haQuanto(c.recebidoEm)}</span>,
          selos: (
            <>
              {/* na fila de sempre todos estão em análise: a situação só aparece quando o filtro muda isso */}
              {situacao !== "em_analise" && (
                <Selo tom={(ESTILO_SITUACAO_CADASTRO_APP[c.situacao] ?? ESTILO_SITUACAO_CADASTRO_APP.em_analise).tom}>
                  {(ESTILO_SITUACAO_CADASTRO_APP[c.situacao] ?? ESTILO_SITUACAO_CADASTRO_APP.em_analise).rotulo}
                </Selo>
              )}
              {c.versao > 1 && <Selo tom="alerta">Versão {c.versao}</Selo>}
              {/* depois de aprovado, todo cadastro tem cliente: só informa enquanto se decide */}
              {c.clienteExistenteId && c.situacao === "em_analise" && <Selo tom="neutro">Atualização</Selo>}
            </>
          ),
          dados: [
            { rotulo: "Serviço", valor: rotuloSetorPedido(c.servico?.modulo) },
            { rotulo: config.escritorio.rotulos.unidade ?? "Região", valor: nomeRegiao(c) },
            { rotulo: "Origem", valor: ROTULO_ORIGEM_ENTRADA[c.origem] },
            { rotulo: "Enviado por", valor: c.enviadoPorNome },
          ],
        })}
      />
    </div>
  );
}
