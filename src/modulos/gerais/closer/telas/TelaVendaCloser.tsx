import { useEffect, useState } from "react";
import {
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  AreaTexto,
  LinhaDoTempo,
  Modal,
  Selecao,
  Selo,
  useAviso,
} from "../../../../design-system";
import { useConfiguracao } from "../../../../nucleo/configuracao";
import { useUsuarioAtual } from "../../../../nucleo/acessos";
import { SenhaGovCadastro } from "../../clientes/componentes/SenhaGovCadastro";
import { ESTILO_SITUACAO_GOV } from "../../clientes/servicos/codigosClientes";
import { ErroApi } from "../../../../nucleo/servicos/api/clienteApi";
import { useNavegacao, useParametrosRota } from "../../../../nucleo/navegacao";
import {
  formatarDataHoraBr,
  formatarMoedaSimples,
} from "../../clientes/servicos/codigosClientes";
import { rotuloOrigemLead } from "../servicos/codigosCloser";
import { MOTIVO_DIVERSO, ROTULO_SETOR_PRODUTO } from "../servicos/servicoProdutosApi";
import type { SetorProduto } from "../../../../nucleo/tipos";
import {
  SITUACOES_VENDA,
  servicoVendasApi,
  type DetalheVenda,
} from "../servicos/servicoVendasApi";

const formatarCpf = (cpf: string) =>
  cpf.length === 11
    ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`
    : cpf;
const diaHora = (iso: string) =>
  iso.length >= 16
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}`
    : iso;

const ROTULO_ACAO: Record<string, string> = {
  registrar_venda: "Venda registrada",
  qualificar: "Qualificada",
  desqualificar: "Desqualificada",
};

/** Uma venda: o que o closer lançou e o caminho dela depois da qualificação. */
export default function TelaVendaCloser() {
  const { id } = useParametrosRota<{ id: string }>();
  const { irPara, voltar } = useNavegacao();
  const [venda, definirVenda] = useState<DetalheVenda | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const { notificar } = useAviso();
  const [enviando, definirEnviando] = useState(false);
  const [desqualificando, definirDesqualificando] = useState(false);
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const [motivo, definirMotivo] = useState("");
  const [detalhe, definirDetalhe] = useState("");
  const [errosMotivo, definirErrosMotivo] = useState<Record<string, string>>({});
  const opcoesMotivo = [
    ...config.closer.motivosDesqualificacao.filter((m) => m.ativo).map((m) => ({ valor: m.id, rotulo: m.rotulo })),
    { valor: MOTIVO_DIVERSO.id, rotulo: MOTIVO_DIVERSO.rotulo },
  ];
  const diverso = motivo === MOTIVO_DIVERSO.id;

  async function qualificar() {
    if (!venda) return;
    definirEnviando(true);
    try {
      await servicoVendasApi.qualificar(venda.id);
      notificar({ tom: "sucesso", titulo: "Venda qualificada" });
      await carregar();
    } catch (e) {
      notificar({
        tom: "perigo",
        titulo: e instanceof Error ? e.message : "Não foi possível qualificar",
      });
    } finally {
      definirEnviando(false);
    }
  }

  async function desqualificar() {
    if (!venda) return;
    const faltas: Record<string, string> = {};
    if (!motivo) faltas.motivo = "Escolha o motivo.";
    else if (diverso && detalhe.trim().length < 3) faltas.detalhe = "Informe o motivo.";
    if (Object.keys(faltas).length) {
      definirErrosMotivo(faltas);
      return;
    }
    definirEnviando(true);
    try {
      await servicoVendasApi.desqualificar(venda.id, motivo, detalhe.trim());
      notificar({ tom: "sucesso", titulo: "Venda desqualificada" });
      definirDesqualificando(false);
      definirMotivo("");
      definirDetalhe("");
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErrosMotivo(e.campos);
      else
        notificar({
          tom: "perigo",
          titulo: e instanceof Error ? e.message : "Não foi possível desqualificar",
        });
    } finally {
      definirEnviando(false);
    }
  }

  async function carregar() {
    definirErro(null);
    try {
      definirVenda(await servicoVendasApi.obter(id ?? ""));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : "Erro ao carregar");
    }
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (erro)
    return (
      <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
    );
  if (!venda) return <EstadoCarregando variante="ficha" />;

  const sit = SITUACOES_VENDA[venda.situacao];
  const govSituacao =
    ESTILO_SITUACAO_GOV[venda.pasta.govSituacao as keyof typeof ESTILO_SITUACAO_GOV] ?? ESTILO_SITUACAO_GOV.aguardando;
  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={venda.clienteNome}
        trilha={["Início", "Canal Closer", venda.clienteNome]}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
              Voltar
            </Botao>
            {venda.clienteId && (
              <Botao
                variante="secundaria"
                icone="user"
                onClick={() => irPara(`/clientes/${venda.clienteId}`)}
              >
                Ficha
              </Botao>
            )}
            {venda.podeDesqualificar && (
              <Botao
                variante="secundaria"
                icone="x"
                disabled={enviando}
                onClick={() => definirDesqualificando(true)}
              >
                Desqualificar
              </Botao>
            )}
            {venda.podeQualificar && (
              <Botao
                icone="check"
                carregando={enviando}
                onClick={() => void qualificar()}
              >
                Qualificar
              </Botao>
            )}
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-texto-suave">
        <span className="tabular-nums">{formatarCpf(venda.clienteCpf)}</span>
        <Selo tom={sit.tom}>{sit.rotulo}</Selo>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Cartao>
            <CabecalhoCartao titulo="Venda" />
            <CorpoCartao>
              <ul className="mb-4 divide-y divide-borda border-b border-borda text-sm">
                {venda.produtos.map((p) => (
                  <li
                    key={p.produto}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-texto">{p.produtoNome}</p>
                      <p className="text-xs text-texto-suave">
                        {p.servicoSetor ??
                          ROTULO_SETOR_PRODUTO[p.setor as SetorProduto] ??
                          p.setor}
                        {p.servicoSituacao && ` · ${p.servicoSituacao}`}
                      </p>
                    </div>
                    {p.valor !== null && (
                      <span className="whitespace-nowrap tabular-nums text-texto">
                        {formatarMoedaSimples(p.valor)}
                      </span>
                    )}
                  </li>
                ))}
                {venda.produtos.length > 1 && venda.valor !== null && (
                  <li className="flex justify-between gap-3 py-2.5 font-semibold text-texto">
                    <span>Total</span>
                    <span className="tabular-nums">
                      {formatarMoedaSimples(venda.valor)}
                    </span>
                  </li>
                )}
              </ul>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <Dado rotulo="Closer" valor={venda.closerNome} />
                <Dado rotulo="Assinatura" valor={diaHora(venda.assinadoEm)} />
                <div>
                  <dt className="text-xs text-texto-suave">Origem do lead</dt>
                  <dd className="mt-0.5 inline-flex items-center gap-1 text-texto">
                    {rotuloOrigemLead(venda.origemLead)}
                    {venda.viaIa && (
                      <span className="inline-flex items-center gap-0.5 text-xs text-primaria">
                        <Icone nome="sparkles" tamanho={12} /> IA
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
              {venda.observacoes && (
                <p className="mt-4 whitespace-pre-line border-t border-borda pt-3 text-sm text-texto">
                  {venda.observacoes}
                </p>
              )}
            </CorpoCartao>
          </Cartao>

          {venda.entradaId && (
            <Cartao>
              <CabecalhoCartao titulo="Pasta" />
              <CorpoCartao>
                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  <Dado
                    rotulo="Documentos"
                    valor={
                      venda.pasta.documentos
                        ? `${venda.pasta.documentos} ${venda.pasta.documentos === 1 ? "arquivo" : "arquivos"}`
                        : "Não enviados"
                    }
                  />
                  <div>
                    <dt className="text-xs text-texto-suave">Senha Gov</dt>
                    <dd className="mt-0.5 text-texto">
                      <SenhaGovCadastro
                        cadastro={{
                          id: venda.entradaId,
                          escritorioId: usuario?.escritorioId ?? "",
                          temSenhaGov: venda.pasta.senhaGov,
                        }}
                      />
                    </dd>
                  </div>
                  {venda.pasta.senhaGov && (
                    <div>
                      <dt className="text-xs text-texto-suave">Situação da Senha Gov</dt>
                      <dd className="mt-0.5">
                        <Selo tom={govSituacao.tom}>{govSituacao.rotulo}</Selo>
                      </dd>
                    </div>
                  )}
                </dl>
              </CorpoCartao>
            </Cartao>
          )}

          {venda.situacao !== "pendente" && (
            <Cartao>
              <CabecalhoCartao titulo="Andamento" />
              <CorpoCartao>
                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  {venda.validadoEm && (
                    <Dado
                      rotulo="Em"
                      valor={formatarDataHoraBr(venda.validadoEm)}
                    />
                  )}
                  {venda.validadoPor && (
                    <Dado rotulo="Por" valor={venda.validadoPor} />
                  )}
                </dl>
                {venda.situacao === "desqualificada" && venda.motivo && (
                  <p className="mt-4 border-t border-borda pt-3 text-sm text-perigo">
                    {venda.motivo}
                  </p>
                )}
              </CorpoCartao>
            </Cartao>
          )}
        </div>

        <Cartao>
          <CabecalhoCartao titulo="Histórico" />
          <CorpoCartao>
            {venda.historico.length === 0 ? (
              <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
            ) : (
              <LinhaDoTempo
                eventos={venda.historico.map((h) => ({
                  id: h.id,
                  titulo: ROTULO_ACAO[h.acao] ?? h.acao,
                  autor: h.autor ?? undefined,
                  data: formatarDataHoraBr(h.em),
                }))}
              />
            )}
          </CorpoCartao>
        </Cartao>
      </div>
      <Modal
        aberto={desqualificando}
        aoFechar={() => !enviando && definirDesqualificando(false)}
        titulo="Desqualificar venda"
        tamanho="sm"
        rodape={
          <Botao
            variante="perigo"
            carregando={enviando}
            onClick={() => void desqualificar()}
          >
            Desqualificar
          </Botao>
        }
      >
        <div className="space-y-4">
          <Selecao
            rotulo="Motivo"
            obrigatorio
            placeholder="Escolha"
            valor={motivo}
            aoMudar={(v) => {
              definirMotivo(v);
              definirErrosMotivo({});
            }}
            opcoes={opcoesMotivo}
            erro={errosMotivo.motivo}
          />
          <AreaTexto
            rotulo="Detalhe"
            obrigatorio={diverso}
            caixa="livre"
            maxCaracteres={500}
            valor={detalhe}
            aoMudar={(v) => {
              definirDetalhe(v);
              definirErrosMotivo((atual) => ({ ...atual, detalhe: "" }));
            }}
            erro={errosMotivo.detalhe || undefined}
          />
        </div>
      </Modal>
    </div>
  );
}

function Dado({
  rotulo,
  valor,
}: {
  rotulo: string;
  valor: string | null | undefined;
}) {
  return (
    <div>
      <dt className="text-xs text-texto-suave">{rotulo}</dt>
      <dd className="mt-0.5 text-texto">{valor || "—"}</dd>
    </div>
  );
}
