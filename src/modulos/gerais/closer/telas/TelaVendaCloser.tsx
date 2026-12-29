import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import {
  AreaTexto,
  Botao,
  BotaoPilula,
  CabecalhoCartao,
  Caixa,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  LinhaDoTempo,
  Modal,
  ModeloFicha,
  Progresso,
  Retrato,
  Selecao,
  formatarDataBr,
  mascararCpf,
  useAviso,
} from '../../../../design-system';
import { diasAtePrazo, textoPrazo } from '../../../../design-system/utilitarios/prazos';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { SetorProduto } from '../../../../nucleo/tipos';
import { Acervo } from '../../clientes/componentes/Acervo';
import { ModalEnviarDocumentos } from '../../clientes/componentes/ModalEnviarDocumentos';
import { ModalSenhaGov } from '../../clientes/componentes/ModalSenhaGov';
import { SenhaGovCadastro } from '../../clientes/componentes/SenhaGovCadastro';
import { ESTILO_SITUACAO_GOV, formatarDataHoraBr, formatarMoedaSimples, tituloAcaoHistorico } from '../../clientes/servicos/codigosClientes';
import { useFotoCliente } from '../../clientes/servicos/useFotoCliente';
import type { NivelGov, SituacaoGov } from '../../clientes/tipos';
import { DialogoCorrigir } from '../componentes/DialogoCorrigir';
import { DialogoEncaminhar } from '../componentes/DialogoEncaminhar';
import { TrilhaVenda } from '../componentes/TrilhaVenda';
import { prazoPosVenda, proximoPosVenda, rotuloOrigemLead } from '../servicos/codigosCloser';
import { ICONE_SETOR_PRODUTO, MOTIVO_DIVERSO, ROTULO_SETOR_PRODUTO, rotuloOrigemRetorno } from '../servicos/servicoProdutosApi';
import { ROTULO_ETAPA, alternativaDe, servicoVendasApi, type DetalheVenda, type EtapaVenda, type PastaVenda, type ProdutoVenda } from '../servicos/servicoVendasApi';

const diaHora = (iso: string) => (iso.length >= 16 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}` : iso);
const nomeSetor = (s: string) => ROTULO_SETOR_PRODUTO[s as SetorProduto] ?? s;
const lista = (nomes: string[]) => [...new Set(nomes)].join(' · ');

/** o que o histórico conta além do título */
function detalheEvento(dados: Record<string, unknown> | null): string | undefined {
  if (!dados) return undefined;
  const texto = (v: unknown) => (typeof v === 'string' ? v : '');
  const partes = [
    texto(dados.de) && texto(dados.para) && `${texto(dados.de)} → ${texto(dados.para)}`,
    !texto(dados.de) && texto(dados.para),
    Array.isArray(dados.produtos) && dados.produtos.every((p) => typeof p === 'string') && dados.produtos.join(' · '),
    texto(dados.motivo),
    Array.isArray(dados.falta) && dados.falta.length > 0 && `Falta: ${dados.falta.join(' · ')}`,
  ];
  return partes.filter(Boolean).join('\n') || undefined;
}

type Dialogo = 'corrigir' | 'documentos' | 'senha' | 'pendencia' | 'devolver' | 'desqualificar';

/** Uma venda: o que foi vendido, com o que cada produto pede, e ao lado a pasta de quem precisa agir. */
export default function TelaVendaCloser() {
  const { id = '' } = useParametrosRota<{ id: string }>();
  const { voltar } = useNavegacao();
  const { config } = useConfiguracao();
  const [venda, definirVenda] = useState<DetalheVenda | null>(null);
  const [pasta, definirPasta] = useState<PastaVenda | null | undefined>();
  const [erro, definirErro] = useState<string | null>(null);
  const [envios, definirEnvios] = useState(0);
  const [dialogo, definirDialogo] = useState<Dialogo | null>(null);
  const [encaminhando, definirEncaminhando] = useState<string | null>(null);
  const foto = useFotoCliente(venda?.clienteId ? { tipo: 'cliente', id: venda.clienteId } : undefined, envios);
  const [focoAcervo, definirFocoAcervo] = useState<{ documentos: string[]; pedido: number } | null>(null);
  const veArquivos = usePermissao('clientes:cliente:ver');

  // a pasta é lida no servidor de arquivos: chega depois, sem segurar a tela
  const lerPasta = useCallback(async () => {
    try {
      definirPasta((await servicoVendasApi.pastas(id))[id] ?? null);
    } catch {
      definirPasta(null);
    }
  }, [id]);
  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirVenda(await servicoVendasApi.obter(id));
      void lerPasta();
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [id, lerPasta]);
  useEffect(() => {
    definirVenda(null);
    definirPasta(undefined);
    void carregar();
  }, [carregar]);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!venda) return <EstadoCarregando variante="ficha" />;

  const saiu = venda.situacao === 'desqualificada';
  const fechar = () => definirDialogo(null);
  const concluir = () => {
    fechar();
    void carregar();
  };

  return (
    <ModeloFicha
      titulo={venda.clienteNome}
      foto={
        venda.clienteId ? (
          <Retrato
            enderecos={foto}
            nome={venda.clienteNome}
            aoAbrir={() => definirFocoAcervo((f) => ({ documentos: ['FOTO 3X4'], pedido: (f?.pedido ?? 0) + 1 }))}
          />
        ) : undefined
      }
      dados={[
        { rotulo: 'CPF', valor: mascararCpf(venda.clienteCpf) },
        { rotulo: 'Região', valor: venda.regiaoNome },
        { rotulo: 'Assinatura', valor: diaHora(venda.assinadoEm) },
        { rotulo: 'Closer', valor: venda.closerNome },
        { rotulo: 'Origem do lead', valor: `${rotuloOrigemLead(venda.origemLead)}${venda.viaIa ? ' · IA' : ''}` },
      ]}
      aoVoltar={voltar}
      rotuloVoltar="Voltar"
    >
      <div className="closer-mesa">
        <section aria-label="Produtos">
          <ul>
            {venda.produtos.map((p, i) => (
              <Produto key={p.id} produto={p} anterior={p.alternativa ? venda.produtos[i - 1]?.nome : undefined} pasta={pasta} saiu={saiu} aoEncaminhar={() => definirEncaminhando(p.id)} />
            ))}
          </ul>
          {(venda.valor !== null || venda.observacoes || venda.podeCorrigir) && (
            <footer>
              {venda.observacoes && <p>{venda.observacoes}</p>}
              {venda.podeCorrigir && (
                <Botao variante="secundaria" tamanho="sm" icone="edit" onClick={() => definirDialogo('corrigir')}>
                  Corrigir produtos
                </Botao>
              )}
              {venda.valor !== null && (
                <dl>
                  <dt>Contrato</dt>
                  <dd>{formatarMoedaSimples(venda.valor)}</dd>
                </dl>
              )}
            </footer>
          )}
        </section>
        <PainelPasta venda={venda} pasta={pasta} prazoDias={config.closer.prazoPosVenda} aoAbrir={definirDialogo} aoMudar={carregar} />
      </div>

      {venda.clienteId && veArquivos && <Acervo key={envios} origem={{ tipo: 'cliente', id: venda.clienteId }} focar={focoAcervo} />}

      <Cartao>
        <CabecalhoCartao titulo="Histórico" />
        <CorpoCartao>
          {venda.historico.length === 0 ? (
            <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
          ) : (
            <LinhaDoTempo
              eventos={venda.historico.map((h) => ({
                id: h.id,
                titulo: tituloAcaoHistorico(h.acao),
                descricao: detalheEvento(h.dados),
                autor: h.autor ?? undefined,
                data: formatarDataHoraBr(h.em),
              }))}
            />
          )}
        </CorpoCartao>
      </Cartao>

      {encaminhando && (
        <DialogoEncaminhar
          itemId={encaminhando}
          alternativa={alternativaDe(venda.produtos, encaminhando)}
          aoFechar={() => definirEncaminhando(null)}
          aoEncaminhar={() => {
            definirEncaminhando(null);
            void carregar();
          }}
        />
      )}
      {dialogo === 'corrigir' && <DialogoCorrigir venda={venda} aoFechar={fechar} aoSalvar={concluir} />}
      {dialogo === 'documentos' && venda.clienteId && (
        <ModalEnviarDocumentos
          clienteId={venda.clienteId}
          subpastas={null}
          subpastaInicial=""
          aoFechar={fechar}
          aoEnviar={() => {
            definirEnvios((n) => n + 1);
            fechar();
            void lerPasta();
          }}
        />
      )}
      {dialogo === 'senha' && venda.clienteId && pasta && (
        <ModalSenhaGov
          clienteId={venda.clienteId}
          nivel={pasta.govNivel as NivelGov}
          situacao={pasta.govSituacao as SituacaoGov}
          aoFechar={fechar}
          aoSalvar={() => {
            fechar();
            void lerPasta();
          }}
        />
      )}
      {dialogo === 'pendencia' && <DialogoPendencia venda={venda} aoFechar={fechar} aoSalvar={concluir} />}
      {dialogo === 'devolver' && <DialogoDevolver venda={venda} aoFechar={fechar} aoSalvar={concluir} />}
      {dialogo === 'desqualificar' && <DialogoDesqualificar vendaId={venda.id} aoFechar={fechar} aoSalvar={concluir} />}
    </ModeloFicha>
  );
}

function Produto({ produto: p, anterior, pasta, saiu, aoEncaminhar }: { produto: ProdutoVenda; anterior?: string; pasta: PastaVenda | null | undefined; saiu: boolean; aoEncaminhar: () => void }) {
  const exige = pasta?.itens[p.id]?.exige ?? [];
  // no setor, a pasta já foi conferida; a alternativa mostra o que pede para não começar do zero
  const mostraPasta = !saiu && p.etapa !== 'setor' && p.etapa !== 'inviavel' && !p.dispensada;
  const parado = p.etapa === 'reserva' || p.etapa === 'inviavel';
  return (
    <li data-saiu={saiu || undefined} data-parado={parado || undefined} data-alternativa={anterior ? true : undefined}>
      <span className="nova-bola">
        <Icone nome={ICONE_SETOR_PRODUTO[p.setor as SetorProduto] ?? 'briefcase'} tamanho={17} />
      </span>
      <div className="nome">
        <h2>{p.nome}</h2>
        <small>{nomeSetor(p.setor)}</small>
        {p.etapa === 'reserva' && anterior && !p.dispensada && <small>Só se não for possível: {anterior}</small>}
        {p.encaminhado && <small>Vendido como {p.produtoNome}</small>}
      </div>
      {p.valor !== null && <span className="valor">{formatarMoedaSimples(p.valor)}</span>}
      {(p.etapa !== 'reserva' || p.dispensada) && <TrilhaVenda produto={p} saiu={saiu} />}
      {p.retorno && !saiu && (
        <blockquote>
          {p.retorno.motivo}
          <small>
            {rotuloOrigemRetorno(p.retorno.de)} · {formatarDataHoraBr(p.retorno.em)}
            {p.retorno.por && ` · ${p.retorno.por}`}
          </small>
        </blockquote>
      )}
      {mostraPasta && exige.length > 0 && (
        <ul className="exige" aria-label="Documentos que o produto pede">
          {exige.map((e) => (
            <li key={e.nome} data-situacao={e.situacao}>
              <Icone nome={e.situacao === 'ok' ? 'check' : e.situacao === 'nao_conferido' ? 'help' : 'file-plus'} tamanho={13} />
              {e.nome}
              {e.situacao === 'vencido' && ' (VENCIDO)'}
              {e.situacao === 'ausente' && <span className="sr-only">: falta</span>}
            </li>
          ))}
        </ul>
      )}
      {(p.podeEncaminhar || p.podeAlternativa) && !saiu && (
        <Botao variante="secundaria" tamanho="sm" icone={p.podeAlternativa ? 'ban' : 'arrow-left-right'} className="encaminhar" onClick={aoEncaminhar}>
          {p.podeAlternativa ? 'Não é possível' : 'Encaminhar a outro setor'}
        </Botao>
      )}
    </li>
  );
}

const PASSOS: EtapaVenda[] = ['pasta', 'controladoria', 'setor'];

/** A pasta, com a única ação que vale agora na base. */
function PainelPasta({
  venda,
  pasta,
  prazoDias,
  aoAbrir,
  aoMudar,
}: {
  venda: DetalheVenda;
  pasta: PastaVenda | null | undefined;
  prazoDias: number;
  aoAbrir: (d: Dialogo) => void;
  aoMudar: () => Promise<void>;
}) {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeEditarCliente = usePermissao('clientes:cliente:editar');
  const veCliente = usePermissao('clientes:cliente:ver');
  const veSenha = usePermissao('clientes:senhagov:ver');
  const [enviando, definirEnviando] = useState(false);

  const saiu = venda.situacao === 'desqualificada';
  const etapa = saiu ? null : (venda.situacao as EtapaVenda);
  // com produtos nos dois lados, quem completa e confere alterna; pela Controladoria, a conferência vem primeiro
  const { pathname } = useLocation();
  const [confere, definirConfere] = useState(pathname.startsWith('/controladoria'));
  const alterna = venda.podeValidar && venda.podeCompletar;
  const conferindo = venda.podeValidar && (!venda.podeCompletar || confere);
  // o que se executa agora: sem a alternativa à espera nem o que não foi possível
  const correm = venda.produtos.filter((p) => p.etapa !== 'reserva' && p.etapa !== 'inviavel');
  const naPasta = venda.produtos.filter((p) => p.etapa === 'pasta');
  const aConferir = venda.produtos.filter((p) => p.etapa === 'controladoria');
  const prontos = naPasta.filter((p) => pasta?.itens[p.id]?.completa);
  const exige = naPasta.concat(aConferir).flatMap((p) => pasta?.itens[p.id]?.exige ?? []);
  const unicos = [...new Map(exige.map((e) => [e.nome, e])).values()];
  const certos = unicos.filter((e) => e.situacao === 'ok').length;
  const prazo = etapa && etapa !== 'setor' ? prazoPosVenda(venda.assinadoEm, prazoDias) : null;
  const dias = prazo ? diasAtePrazo(prazo) : null;
  const gov = pasta && (ESTILO_SITUACAO_GOV[pasta.govSituacao as SituacaoGov] ?? ESTILO_SITUACAO_GOV.aguardando);
  const mexe = venda.podeCompletar && podeEditarCliente && Boolean(venda.clienteId);
  const titulo = saiu
    ? 'Desqualificada'
    : conferindo
      ? 'Conferir a pasta'
      : etapa === 'pasta'
        ? pasta && prontos.length === naPasta.length
          ? 'Pasta completa'
          : 'Completar a pasta'
        : etapa === 'controladoria'
          ? 'Na Controladoria'
          : lista(correm.map((p) => nomeSetor(p.setor)));

  async function agir(acao: () => Promise<void>, sucesso: string) {
    definirEnviando(true);
    try {
      await acao();
      notificar({ tom: 'sucesso', titulo: sucesso });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível gravar' });
    } finally {
      definirEnviando(false);
    }
    await aoMudar();
  }

  const destino = venda.caminho.pasta_completa === 'setor' ? lista(prontos.map((p) => nomeSetor(p.setor))) || ROTULO_ETAPA.setor : ROTULO_ETAPA[venda.caminho.pasta_completa];
  const base = saiu
    ? null
    : conferindo
      ? {
          rotulo: aConferir.length < correm.length && aConferir.length === 1 ? `Liberar ${aConferir[0].nome}` : 'Liberar',
          para: lista(aConferir.map((p) => nomeSetor(p.setor))),
          pronto: true,
          acao: () => agir(() => servicoVendasApi.liberar(venda.id), 'Venda liberada'),
        }
      : venda.podeCompletar
        ? {
            rotulo: prontos.length && prontos.length < naPasta.length ? `Seguir com ${lista(prontos.map((p) => p.nome))}` : 'Concluir a pasta',
            para: destino,
            pronto: prontos.length > 0,
            acao: () => agir(() => servicoVendasApi.completarPasta(venda.id, prontos.map((p) => p.id)), 'Pasta concluída'),
          }
        : null;

  return (
    <aside className="closer-pasta" aria-label="Pasta" data-saiu={saiu || undefined}>
      {/* a lingueta: em que ponto do caminho a venda está */}
      <ol aria-hidden="true">
        {PASSOS.map((s) => (
          <li key={s} data-atual={s === (conferindo ? 'controladoria' : etapa) || undefined} />
        ))}
      </ol>
      <div className="miolo">
        <h2>{titulo}</h2>
        {saiu ? (
          <div className="linhas">
            <p>{venda.motivo}</p>
            {venda.validadoEm && (
              <small>
                {formatarDataHoraBr(venda.validadoEm)}
                {venda.validadoPor && ` · ${venda.validadoPor}`}
              </small>
            )}
          </div>
        ) : (
          <>
            {prazo && dias !== null && (
              <div className="prazo" data-alerta={dias <= proximoPosVenda(prazoDias) || undefined}>
                <p>
                  <strong>{textoPrazo(dias)}</strong>
                  <small>{formatarDataBr(prazo)}</small>
                </p>
                <Progresso parte={1 - Math.max(0, dias) / prazoDias} rotulo="Prazo do pós-venda" />
              </div>
            )}
            <dl>
              <div>
                <dt>Documentos</dt>
                <dd>
                  {pasta === undefined
                    ? 'Lendo a pasta…'
                    : pasta === null
                      ? 'Não foi possível ler a pasta'
                      : unicos.length
                        ? `${certos} de ${unicos.length}`
                        : pasta.documentos
                          ? `${pasta.documentos} ${pasta.documentos === 1 ? 'arquivo' : 'arquivos'}`
                          : 'Nenhum'}
                  {pasta?.aviso && <small>{pasta.aviso}</small>}
                </dd>
              </div>
              <div>
                <dt>Senha Gov</dt>
                <dd data-alerta={(pasta && !pasta.senhaVale) || undefined}>
                  {gov?.rotulo ?? '—'}
                  {veSenha && venda.clienteId && pasta && <SenhaGovCadastro cliente={venda.clienteId} />}
                </dd>
              </div>
              {venda.pastaFechadaEm && etapa !== 'pasta' && (
                <div>
                  <dt>Pasta completa em</dt>
                  <dd>
                    {formatarDataHoraBr(venda.pastaFechadaEm)}
                    {venda.pastaFechadaPor && <small>{venda.pastaFechadaPor}</small>}
                  </dd>
                </div>
              )}
              {etapa === 'setor' && venda.validadoEm && (
                <div>
                  <dt>No setor desde</dt>
                  <dd>
                    {formatarDataHoraBr(venda.validadoEm)}
                    {venda.validadoPor && <small>{venda.validadoPor}</small>}
                  </dd>
                </div>
              )}
              {venda.pendencia && (
                <div className="inteira">
                  <dt>Pendência</dt>
                  <dd>{venda.pendencia}</dd>
                </div>
              )}
            </dl>
          </>
        )}
        <div className="acoes">
          {mexe && !(alterna && conferindo) && (
            <>
              <BotaoPilula tom="papel" icone="upload" onClick={() => aoAbrir('documentos')}>
                Enviar documentos
              </BotaoPilula>
              <BotaoPilula tom="vidro" icone="edit" onClick={() => irPara(`/clientes/${venda.clienteId}/editar`)}>
                Corrigir dados
              </BotaoPilula>
              <BotaoPilula tom="vidro" icone="key" disabled={!pasta} onClick={() => aoAbrir('senha')}>
                Trocar Senha Gov
              </BotaoPilula>
            </>
          )}
          {venda.podeCompletar && !conferindo && (
            <BotaoPilula tom="vidro" icone="message-circle" onClick={() => aoAbrir('pendencia')}>
              {venda.pendencia ? 'Editar pendência' : 'Anotar pendência'}
            </BotaoPilula>
          )}
          {alterna && (
            <BotaoPilula tom="vidro" icone={conferindo ? 'folder' : 'shield-check'} onClick={() => definirConfere(!conferindo)}>
              {conferindo ? 'Completar a pasta' : 'Conferir'}
            </BotaoPilula>
          )}
          {conferindo && (
            <BotaoPilula tom="vidro" icone="rotate-ccw" disabled={enviando} onClick={() => aoAbrir('devolver')}>
              Devolver
            </BotaoPilula>
          )}
          {veCliente && venda.clienteId && (
            <BotaoPilula tom="vidro" icone="user" onClick={() => irPara(`/clientes/${venda.clienteId}`)}>
              Ficha
            </BotaoPilula>
          )}
          {venda.podeDesqualificar && (
            <BotaoPilula tom="vidro" icone="ban" disabled={enviando} onClick={() => aoAbrir('desqualificar')}>
              Desqualificar
            </BotaoPilula>
          )}
        </div>
      </div>
      {base && (
        <button type="button" className="base" disabled={!base.pronto || enviando} aria-busy={enviando || undefined} onClick={() => void base.acao()}>
          <strong>{base.rotulo}</strong>
          <span>
            {base.para}
            <Icone nome="arrow-right" tamanho={18} />
          </span>
        </button>
      )}
    </aside>
  );
}

interface PropriedadesDialogo {
  aoFechar: () => void;
  aoSalvar: () => void;
}

/** grava e trata o erro de campo, igual nos três diálogos */
function useGravar(aoSalvar: () => void) {
  const { notificar } = useAviso();
  const [enviando, definirEnviando] = useState(false);
  const [erros, definirErros] = useState<Record<string, string>>({});
  async function gravar(acao: () => Promise<void>, sucesso: string) {
    definirEnviando(true);
    try {
      await acao();
      notificar({ tom: 'sucesso', titulo: sucesso });
      aoSalvar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      else notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível gravar' });
    } finally {
      definirEnviando(false);
    }
  }
  return { enviando, erros, definirErros, gravar };
}

function DialogoPendencia({ venda, aoFechar, aoSalvar }: PropriedadesDialogo & { venda: DetalheVenda }) {
  const [texto, definirTexto] = useState(venda.pendencia ?? '');
  const { enviando, erros, gravar } = useGravar(aoSalvar);
  return (
    <Modal
      aberto
      aoFechar={() => !enviando && aoFechar()}
      titulo="Pendência"
      tamanho="sm"
      rodape={
        <Botao carregando={enviando} onClick={() => void gravar(() => servicoVendasApi.anotar(venda.id, texto.trim()), 'Pendência salva')}>
          Salvar
        </Botao>
      }
    >
      <AreaTexto rotulo="O que falta" caixa="livre" linhas={3} maxCaracteres={500} disabled={enviando} valor={texto} aoMudar={definirTexto} erro={erros.pendencia} />
    </Modal>
  );
}

function DialogoDevolver({ venda, aoFechar, aoSalvar }: PropriedadesDialogo & { venda: DetalheVenda }) {
  const itens = venda.produtos.filter((p) => p.etapa === 'controladoria');
  const [marcados, definirMarcados] = useState(itens.map((p) => p.id));
  const [motivo, definirMotivo] = useState('');
  const { enviando, erros, definirErros, gravar } = useGravar(aoSalvar);
  function devolver() {
    if (motivo.trim().length < 3) {
      definirErros({ motivo: 'Informe o que falta.' });
      return;
    }
    void gravar(() => servicoVendasApi.devolver(venda.id, marcados, motivo.trim()), 'Pasta devolvida');
  }
  return (
    <Modal
      aberto
      aoFechar={() => !enviando && aoFechar()}
      titulo="Devolver ao Sucesso do Cliente"
      tamanho="sm"
      rodape={
        <Botao carregando={enviando} disabled={!marcados.length} onClick={devolver}>
          Devolver
        </Botao>
      }
    >
      <div className="space-y-4">
        {itens.length > 1 && (
          <div className="grid gap-2" role="group" aria-label="Produtos">
            {itens.map((p) => (
              <Caixa key={p.id} rotulo={p.nome} marcado={marcados.includes(p.id)} desabilitado={enviando} aoMudar={(m) => definirMarcados((a) => (m ? [...a, p.id] : a.filter((x) => x !== p.id)))} />
            ))}
          </div>
        )}
        <AreaTexto
          rotulo="O que falta"
          obrigatorio
          caixa="livre"
          linhas={3}
          maxCaracteres={500}
          disabled={enviando}
          valor={motivo}
          aoMudar={(v) => {
            definirMotivo(v);
            definirErros({});
          }}
          erro={erros.motivo}
        />
      </div>
    </Modal>
  );
}

function DialogoDesqualificar({ vendaId, aoFechar, aoSalvar }: PropriedadesDialogo & { vendaId: string }) {
  const { config } = useConfiguracao();
  const [motivo, definirMotivo] = useState('');
  const [detalhe, definirDetalhe] = useState('');
  const { enviando, erros, definirErros, gravar } = useGravar(aoSalvar);
  const diverso = motivo === MOTIVO_DIVERSO.id;
  function desqualificar() {
    if (!motivo) definirErros({ motivo: 'Escolha o motivo.' });
    else if (diverso && detalhe.trim().length < 3) definirErros({ detalhe: 'Informe o motivo.' });
    else void gravar(() => servicoVendasApi.desqualificar(vendaId, motivo, detalhe.trim()), 'Venda desqualificada');
  }
  return (
    <Modal
      aberto
      aoFechar={() => !enviando && aoFechar()}
      titulo="Desqualificar venda"
      tamanho="sm"
      rodape={
        <Botao variante="perigo" carregando={enviando} onClick={desqualificar}>
          Desqualificar
        </Botao>
      }
    >
      <div className="space-y-4">
        <Selecao
          rotulo="Motivo"
          obrigatorio
          placeholder="Escolha"
          disabled={enviando}
          valor={motivo}
          aoMudar={(v) => {
            definirMotivo(v);
            definirErros({});
          }}
          opcoes={[...config.closer.motivosDesqualificacao.filter((m) => m.ativo).map((m) => ({ valor: m.id, rotulo: m.rotulo })), { valor: MOTIVO_DIVERSO.id, rotulo: MOTIVO_DIVERSO.rotulo }]}
          erro={erros.motivo}
        />
        <AreaTexto
          rotulo="Detalhe"
          obrigatorio={diverso}
          caixa="livre"
          maxCaracteres={500}
          disabled={enviando}
          valor={detalhe}
          aoMudar={(v) => {
            definirDetalhe(v);
            definirErros({});
          }}
          erro={erros.detalhe}
        />
      </div>
    </Modal>
  );
}
