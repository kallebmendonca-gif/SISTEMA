import { useEffect, useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Caixa,
  Cartao,
  CorpoCartao,
  EstadoVazio,
  Icone,
  Modal,
  Selo,
  useAviso,
} from '../../../../design-system';
import type { TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { checklistCompleto } from '../servicos/regrasClientes';
import type {
  ArquivoCadastroApp,
  CadastroApp,
  Cliente,
  SituacaoCadastroApp,
  SituacaoGov,
} from '../tipos';

const SELO_GOV: Record<SituacaoGov, { rotulo: string; tom: TomSemantico }> = {
  aprovado: { rotulo: 'Aprovado', tom: 'sucesso' },
  aguardando: { rotulo: 'Aguardando', tom: 'alerta' },
  senha_incorreta: { rotulo: 'Senha incorreta', tom: 'perigo' },
  '2fa_ativo': { rotulo: '2FA ativo', tom: 'alerta' },
  conta_bronze: { rotulo: 'Conta Bronze', tom: 'perigo' },
};

const SELO_SITUACAO_APP: Record<
  SituacaoCadastroApp,
  { rotulo: string; tom: TomSemantico }
> = {
  em_analise: { rotulo: 'Em análise', tom: 'info' },
  aprovado: { rotulo: 'Aprovado', tom: 'sucesso' },
  devolvido: { rotulo: 'Devolvido', tom: 'alerta' },
  encerrado: { rotulo: 'Encerrado', tom: 'neutro' },
};

function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  const dd = String(data.getDate()).padStart(2, '0');
  const mm = String(data.getMonth() + 1).padStart(2, '0');
  const yyyy = data.getFullYear();
  const hh = String(data.getHours()).padStart(2, '0');
  const min = String(data.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export interface PropriedadesPainelAnalise {
  cadastro: CadastroApp;
  processando: boolean;
  aoVoltar: () => void;
  aoAtualizarChecklist: (
    cadastroId: string,
    checklist: CadastroApp['checklist'],
  ) => Promise<CadastroApp>;
  aoAprovar: (cadastroId: string) => Promise<void>;
  aoDevolver: (cadastroId: string, observacao: string) => Promise<void>;
  aoEncerrar: (cadastroId: string, motivo: string) => Promise<void>;
  aoReenviar: (cadastroId: string) => Promise<void>;
  obterClienteExistente: (clienteId: string) => Promise<Cliente | null>;
}

export function PainelAnaliseCadastroApp({
  cadastro,
  processando,
  aoVoltar,
  aoAtualizarChecklist,
  aoAprovar,
  aoDevolver,
  aoEncerrar,
  aoReenviar,
  obterClienteExistente,
}: PropriedadesPainelAnalise) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [arquivoSelecionado, definirArquivoSelecionado] =
    useState<ArquivoCadastroApp>(cadastro.arquivos[0]);
  const [clienteExistente, definirClienteExistente] = useState<Cliente | null>(
    null,
  );
  const [reproduzindoVideo, definirReproduzindoVideo] = useState(false);
  const [segundosVideo, definirSegundosVideo] = useState(0);

  const [modalDevolver, definirModalDevolver] = useState(false);
  const [textoDevolucao, definirTextoDevolucao] = useState('');
  const [erroDevolucao, definirErroDevolucao] = useState('');

  const [modalEncerrar, definirModalEncerrar] = useState(false);
  const [textoEncerramento, definirTextoEncerramento] = useState('');
  const [erroEncerramento, definirErroEncerramento] = useState('');

  useEffect(() => {
    definirArquivoSelecionado(cadastro.arquivos[0]);
    definirReproduzindoVideo(false);
    definirSegundosVideo(0);
  }, [cadastro.id]);

  useEffect(() => {
    if (!cadastro.clienteExistenteId) {
      definirClienteExistente(null);
      return;
    }
    let ativo = true;
    void obterClienteExistente(cadastro.clienteExistenteId).then((cli) => {
      if (ativo) definirClienteExistente(cli);
    });
    return () => {
      ativo = false;
    };
  }, [cadastro.clienteExistenteId, obterClienteExistente]);

  useEffect(() => {
    if (!reproduzindoVideo) return;
    const timer = window.setInterval(() => {
      definirSegundosVideo((s) => {
        if (s >= 18) {
          definirReproduzindoVideo(false);
          return 0;
        }
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [reproduzindoVideo]);

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  const emAnalise = cadastro.situacao === 'em_analise';
  const prontoParaAprovar = checklistCompleto(cadastro.checklist);
  const marcados = cadastro.checklist.filter((c) => c.marcado).length;

  async function alternarItemChecklist(itemId: string, marcado: boolean) {
    if (!emAnalise) return;
    const proximo = cadastro.checklist.map((item) =>
      item.id === itemId ? { ...item, marcado } : item,
    );
    await aoAtualizarChecklist(cadastro.id, proximo);
  }

  async function marcarTodosChecklist() {
    if (!emAnalise) return;
    const todosMarcados = prontoParaAprovar;
    const proximo = cadastro.checklist.map((item) => ({
      ...item,
      marcado: !todosMarcados,
    }));
    await aoAtualizarChecklist(cadastro.id, proximo);
  }

  async function confirmarDevolucao() {
    if (!textoDevolucao.trim()) {
      definirErroDevolucao('Informe o que deve ser corrigido');
      return;
    }
    definirErroDevolucao('');
    await aoDevolver(cadastro.id, textoDevolucao.trim());
    definirModalDevolver(false);
    definirTextoDevolucao('');
  }

  async function confirmarEncerramento() {
    if (!textoEncerramento.trim()) {
      definirErroEncerramento('Informe o motivo do encerramento');
      return;
    }
    definirErroEncerramento('');
    await aoEncerrar(cadastro.id, textoEncerramento.trim());
    definirModalEncerrar(false);
    definirTextoEncerramento('');
  }

  const camposComparacao = useMemo(() => {
    if (!clienteExistente) return [];
    const endAtual = [
      clienteExistente.endereco.logradouro,
      clienteExistente.endereco.numero,
      clienteExistente.endereco.cidade,
    ]
      .filter(Boolean)
      .join(', ');
    const endEnviado = [
      cadastro.dados.endereco?.logradouro,
      cadastro.dados.endereco?.numero,
      cadastro.dados.endereco?.cidade,
    ]
      .filter(Boolean)
      .join(', ');

    return [
      { rotulo: 'Nome', atual: clienteExistente.nome, enviado: cadastro.dados.nome ?? '—' },
      { rotulo: 'Telefone', atual: clienteExistente.telefone, enviado: cadastro.dados.telefone ?? '—' },
      {
        rotulo: 'Região',
        atual: mapaUnidades[clienteExistente.regiaoId] ?? clienteExistente.regiaoId,
        enviado: mapaUnidades[cadastro.regiaoId] ?? cadastro.regiaoId,
      },
      {
        rotulo: 'Localidade',
        atual: clienteExistente.localidade ?? '—',
        enviado: cadastro.dados.localidade ?? '—',
      },
      { rotulo: 'Endereço', atual: endAtual || '—', enviado: endEnviado || '—' },
    ];
  }, [clienteExistente, cadastro, mapaUnidades]);

  const situacaoGov = cadastro.dados.senhaGov?.situacao ?? 'aguardando';

  return (
    <div className="space-y-5">
      {/* Cabeçalho da análise */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borda bg-superficie px-5 py-4">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="arrow-left"
            onClick={aoVoltar}
          >
            Fila
          </Botao>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-titulo text-lg font-semibold text-texto truncate">
                {cadastro.dados.nome ?? 'Cadastro APP'}
              </h2>
              <Selo tom={SELO_SITUACAO_APP[cadastro.situacao].tom}>
                {SELO_SITUACAO_APP[cadastro.situacao].rotulo}
              </Selo>
              <Selo tom={cadastro.versao > 1 ? 'marca' : 'neutro'}>
                {cadastro.versao}º envio
              </Selo>
            </div>
            <p className="mt-0.5 text-xs text-texto-suave tabular-nums">
              CPF {cadastro.dados.cpf ?? '—'} · {cadastro.funcionarioNome} ·{' '}
              {formatarDataHora(cadastro.recebidoEm)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cadastro.situacao === 'devolvido' && (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="rotate-ccw"
              carregando={processando}
              onClick={() => void aoReenviar(cadastro.id)}
            >
              Simular reenvio
            </Botao>
          )}
          {cadastro.situacao === 'aprovado' && cadastro.clienteExistenteId && (
            <Botao
              variante="secundaria"
              tamanho="sm"
              iconeDireita="arrow-right"
              onClick={() => irPara(`/clientes/${cadastro.clienteExistenteId}`)}
            >
              Abrir ficha
            </Botao>
          )}
        </div>
      </div>

      {/* Alerta de CPF já cadastrado */}
      {clienteExistente && emAnalise && (
        <div
          role="alert"
          className="rounded-lg border border-alerta bg-alerta-suave p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-alerta">
              <Icone nome="alert" tamanho={16} />
              <span>CPF já cadastrado — aprovação atualizará o cadastro existente</span>
            </div>
            <Botao
              variante="secundaria"
              tamanho="sm"
              iconeDireita="arrow-right"
              onClick={() => irPara(`/clientes/${clienteExistente.id}`)}
            >
              Abrir ficha atual
            </Botao>
          </div>

          <div className="overflow-x-auto rounded-padrao border border-borda bg-superficie">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-borda bg-superficie-elevada text-texto-suave">
                <tr>
                  <th className="px-3 py-2 font-medium">Campo</th>
                  <th className="px-3 py-2 font-medium">Atual</th>
                  <th className="px-3 py-2 font-medium">Enviado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {camposComparacao.map((linha) => {
                  const diferente = linha.atual !== linha.enviado;
                  return (
                    <tr
                      key={linha.rotulo}
                      className={diferente ? 'bg-alerta-suave/40' : ''}
                    >
                      <td className="px-3 py-2 font-medium text-texto-suave">
                        {linha.rotulo}
                      </td>
                      <td className="px-3 py-2 text-texto">{linha.atual}</td>
                      <td className="px-3 py-2 font-medium text-texto">
                        {linha.enviado}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Observação de devolução / motivo encerramento */}
      {cadastro.observacaoDevolucao && (
        <div className="rounded-padrao border border-alerta bg-alerta-suave px-4 py-3 text-sm text-texto">
          <span className="font-semibold text-alerta">Devolução: </span>
          {cadastro.observacaoDevolucao}
        </div>
      )}
      {cadastro.motivoEncerramento && (
        <div className="rounded-padrao border border-borda-forte bg-superficie-elevada px-4 py-3 text-sm text-texto">
          <span className="font-semibold text-texto">Encerramento: </span>
          {cadastro.motivoEncerramento}
        </div>
      )}

      {/* Três colunas lado a lado: Dados enviados | Documentos | Checklist */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Coluna 1: Dados enviados */}
        <Cartao className="xl:col-span-4">
          <CabecalhoCartao titulo="Dados enviados" />
          <CorpoCartao>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-texto-suave">Nome</dt>
                <dd className="mt-0.5 font-medium text-texto">
                  {cadastro.dados.nome ?? '—'}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs text-texto-suave">CPF</dt>
                  <dd className="mt-0.5 tabular-nums text-texto">
                    {cadastro.dados.cpf ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-texto-suave">Telefone</dt>
                  <dd className="mt-0.5 tabular-nums text-texto">
                    {cadastro.dados.telefone ?? '—'}
                  </dd>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs text-texto-suave">
                    {config.escritorio.rotulos.unidade ?? 'Região'}
                  </dt>
                  <dd className="mt-0.5 text-texto">
                    {mapaUnidades[cadastro.regiaoId] ?? cadastro.regiaoId}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-texto-suave">Localidade</dt>
                  <dd className="mt-0.5 text-texto">
                    {cadastro.dados.localidade ?? '—'}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Endereço</dt>
                <dd className="mt-0.5 text-texto">
                  {[
                    cadastro.dados.endereco?.logradouro,
                    cadastro.dados.endereco?.numero,
                    cadastro.dados.endereco?.bairro,
                    cadastro.dados.endereco?.cidade,
                    cadastro.dados.endereco?.uf,
                  ]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </dd>
              </div>
              <div className="border-t border-borda pt-3">
                <dt className="text-xs text-texto-suave">Gov.br</dt>
                <dd className="mt-1.5 flex flex-wrap gap-2">
                  <Selo tom={SELO_GOV[situacaoGov].tom}>
                    {SELO_GOV[situacaoGov].rotulo}
                  </Selo>
                  {cadastro.dados.senhaGov?.nivel && (
                    <Selo tom="neutro" icone="key">
                      {cadastro.dados.senhaGov.nivel}
                    </Selo>
                  )}
                </dd>
              </div>
              <div className="border-t border-borda pt-3 grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs text-texto-suave">Funcionário</dt>
                  <dd className="mt-0.5 text-texto">
                    {cadastro.funcionarioNome}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-texto-suave">Recebido em</dt>
                  <dd className="mt-0.5 text-texto tabular-nums">
                    {formatarDataHora(cadastro.recebidoEm)}
                  </dd>
                </div>
              </div>
            </dl>
          </CorpoCartao>
        </Cartao>

        {/* Coluna 2: Documentos + Visualizador */}
        <Cartao className="xl:col-span-5">
          <CabecalhoCartao
            titulo="Documentos"
            acoes={
              <Selo
                tom={
                  cadastro.arquivos.every((a) => a.situacao === 'recebido')
                    ? 'sucesso'
                    : 'alerta'
                }
                icone="file-text"
              >
                {cadastro.arquivos.filter((a) => a.situacao === 'recebido').length}{' '}
                de {cadastro.arquivos.length}
              </Selo>
            }
          />
          <CorpoCartao className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {cadastro.arquivos.map((arq) => {
                const ativo = arquivoSelecionado?.tipo === arq.tipo;
                const faltando = arq.situacao === 'faltando';
                return (
                  <button
                    key={arq.tipo}
                    type="button"
                    onClick={() => {
                      definirArquivoSelecionado(arq);
                      definirReproduzindoVideo(false);
                    }}
                    className={[
                      'flex flex-col items-start gap-1 rounded-padrao border p-2.5 text-left transition-colors cursor-pointer',
                      ativo
                        ? 'border-primaria bg-superficie-elevada'
                        : 'border-borda bg-superficie hover:bg-superficie-elevada/60',
                    ].join(' ')}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <Icone
                        nome={
                          arq.categoria === 'video'
                            ? 'video'
                            : arq.categoria === 'imagem'
                              ? 'user'
                              : 'file-text'
                        }
                        tamanho={14}
                        className={
                          faltando ? 'text-perigo' : 'text-texto-suave'
                        }
                      />
                      <span
                        className={
                          faltando
                            ? 'text-xs font-medium text-perigo'
                            : 'text-xs text-sucesso'
                        }
                      >
                        {faltando ? 'Faltando' : 'OK'}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-texto truncate w-full">
                      {arq.tipo}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Área do visualizador */}
            <div className="rounded-padrao border border-borda bg-fundo p-4">
              {!arquivoSelecionado ||
              arquivoSelecionado.situacao === 'faltando' ? (
                <EstadoVazio
                  icone="file-text"
                  titulo={`${arquivoSelecionado?.tipo ?? 'Arquivo'} não enviado`}
                />
              ) : arquivoSelecionado.categoria === 'imagem' &&
                arquivoSelecionado.url ? (
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={arquivoSelecionado.url}
                    alt={arquivoSelecionado.tipo}
                    className="max-h-72 rounded-padrao border border-borda object-cover"
                  />
                  <span className="text-xs text-texto-suave">
                    {arquivoSelecionado.nomeArquivo}
                  </span>
                </div>
              ) : arquivoSelecionado.categoria === 'video' &&
                arquivoSelecionado.url ? (
                <div className="space-y-3">
                  <div className="relative overflow-hidden rounded-padrao border border-borda bg-superficie">
                    <img
                      src={arquivoSelecionado.url}
                      alt="Vídeo de aceite"
                      className="aspect-video w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => definirReproduzindoVideo((v) => !v)}
                      aria-label={
                        reproduzindoVideo ? 'Pausar vídeo' : 'Reproduzir vídeo'
                      }
                      className="absolute inset-0 flex items-center justify-center bg-texto/25 hover:bg-texto/35 transition-colors cursor-pointer"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primaria text-primaria-texto">
                        <Icone
                          nome={reproduzindoVideo ? 'pause' : 'play'}
                          tamanho={20}
                        />
                      </span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs text-texto-suave">
                    <div className="flex items-center gap-2">
                      <Botao
                        variante="secundaria"
                        tamanho="sm"
                        icone={reproduzindoVideo ? 'pause' : 'play'}
                        onClick={() => definirReproduzindoVideo((v) => !v)}
                      >
                        {reproduzindoVideo ? 'Pausar' : 'Reproduzir'}
                      </Botao>
                      <span className="tabular-nums">
                        00:{String(segundosVideo).padStart(2, '0')} / 00:18
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Icone nome="volume" tamanho={14} />
                      <span>{arquivoSelecionado.nomeArquivo}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-padrao border border-borda bg-superficie p-4">
                  <div className="flex items-center justify-between border-b border-borda pb-2.5">
                    <div className="flex items-center gap-2">
                      <Icone
                        nome="file-text"
                        tamanho={16}
                        className="text-primaria"
                      />
                      <span className="text-sm font-semibold text-texto">
                        {arquivoSelecionado.tipo}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-texto-suave">
                      {arquivoSelecionado.nomeArquivo}
                    </span>
                  </div>
                  <div className="space-y-2 text-xs text-texto-suave">
                    <p>
                      <span className="font-medium text-texto">Titular:</span>{' '}
                      {cadastro.dados.nome}
                    </p>
                    <p>
                      <span className="font-medium text-texto">CPF:</span>{' '}
                      <span className="tabular-nums">{cadastro.dados.cpf}</span>
                    </p>
                    <p>
                      <span className="font-medium text-texto">Cidade:</span>{' '}
                      {cadastro.dados.endereco?.cidade ?? '—'}/
                      {cadastro.dados.endereco?.uf ?? 'PA'}
                    </p>
                    <div className="mt-4 border-t border-dashed border-borda-forte pt-3 flex items-center justify-between">
                      <span>Documento digitalizado · APP de Campo</span>
                      <Selo tom="sucesso" icone="check">
                        Legível
                      </Selo>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CorpoCartao>
        </Cartao>

        {/* Coluna 3: Checklist + Ações */}
        <Cartao className="xl:col-span-3 flex flex-col">
          <CabecalhoCartao
            titulo="Checklist"
            acoes={
              <Selo tom={prontoParaAprovar ? 'sucesso' : 'neutro'}>
                {marcados}/{cadastro.checklist.length}
              </Selo>
            }
          />
          <CorpoCartao className="flex flex-1 flex-col justify-between gap-5">
            <div className="space-y-3">
              {emAnalise && (
                <div className="flex justify-end">
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    onClick={() => void marcarTodosChecklist()}
                  >
                    {prontoParaAprovar ? 'Desmarcar todos' : 'Marcar todos'}
                  </Botao>
                </div>
              )}

              <div className="space-y-2.5">
                {cadastro.checklist.map((item) => (
                  <Caixa
                    key={item.id}
                    rotulo={item.rotulo}
                    marcado={item.marcado}
                    desabilitado={!emAnalise}
                    aoMudar={(m) => void alternarItemChecklist(item.id, m)}
                  />
                ))}
              </div>
            </div>

            {emAnalise && (
              <div className="space-y-2 border-t border-borda pt-4">
                <Botao
                  variante="primaria"
                  icone="check"
                  className="w-full"
                  carregando={processando}
                  disabled={!prontoParaAprovar}
                  onClick={() => {
                    void aoAprovar(cadastro.id).catch((e) =>
                      notificar({
                        tom: 'perigo',
                        titulo:
                          e instanceof Error ? e.message : 'Erro ao aprovar',
                      }),
                    );
                  }}
                >
                  Aprovar
                </Botao>
                <div className="grid grid-cols-2 gap-2">
                  <Botao
                    variante="secundaria"
                    icone="rotate-ccw"
                    className="w-full"
                    disabled={processando}
                    onClick={() => definirModalDevolver(true)}
                  >
                    Devolver
                  </Botao>
                  <Botao
                    variante="perigo"
                    icone="ban"
                    className="w-full"
                    disabled={processando}
                    onClick={() => definirModalEncerrar(true)}
                  >
                    Encerrar
                  </Botao>
                </div>
              </div>
            )}
          </CorpoCartao>
        </Cartao>
      </div>

      {/* Modal Devolver */}
      <Modal
        aberto={modalDevolver}
        aoFechar={() => {
          definirModalDevolver(false);
          definirErroDevolucao('');
        }}
        titulo="Devolver cadastro"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalDevolver(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={processando}
              onClick={() => void confirmarDevolucao()}
            >
              Devolver
            </Botao>
          </>
        }
      >
        <div className="space-y-2">
          <label
            htmlFor="obs-devolucao"
            className="text-sm font-medium text-texto"
          >
            O que deve ser corrigido <span className="text-perigo">*</span>
          </label>
          <textarea
            id="obs-devolucao"
            rows={4}
            value={textoDevolucao}
            onChange={(e) => {
              definirTextoDevolucao(e.target.value);
              if (erroDevolucao) definirErroDevolucao('');
            }}
            placeholder="Descreva o ajuste necessário"
            className="w-full rounded-padrao border border-borda-forte bg-superficie p-3 text-sm text-texto placeholder:text-texto-suave/70 focus:outline-none focus:ring-2 focus:ring-primaria"
          />
          {erroDevolucao && (
            <p role="alert" className="text-xs text-perigo">
              {erroDevolucao}
            </p>
          )}
        </div>
      </Modal>

      {/* Modal Encerrar */}
      <Modal
        aberto={modalEncerrar}
        aoFechar={() => {
          definirModalEncerrar(false);
          definirErroEncerramento('');
        }}
        titulo="Encerrar cadastro"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalEncerrar(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              carregando={processando}
              onClick={() => void confirmarEncerramento()}
            >
              Encerrar
            </Botao>
          </>
        }
      >
        <div className="space-y-2">
          <label
            htmlFor="motivo-encerramento"
            className="text-sm font-medium text-texto"
          >
            Motivo do encerramento <span className="text-perigo">*</span>
          </label>
          <textarea
            id="motivo-encerramento"
            rows={4}
            value={textoEncerramento}
            onChange={(e) => {
              definirTextoEncerramento(e.target.value);
              if (erroEncerramento) definirErroEncerramento('');
            }}
            placeholder="Informe o motivo"
            className="w-full rounded-padrao border border-borda-forte bg-superficie p-3 text-sm text-texto placeholder:text-texto-suave/70 focus:outline-none focus:ring-2 focus:ring-primaria"
          />
          {erroEncerramento && (
            <p role="alert" className="text-xs text-perigo">
              {erroEncerramento}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
