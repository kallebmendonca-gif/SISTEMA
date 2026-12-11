import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  LinhaDoTempo,
  ModeloFicha,
  Selo,
  formatarDataBr,
  formatarMoedaBrl,
  useAviso,
} from '../../../../design-system';
import type { TomSemantico } from '../../../../design-system';
import {
  SePode,
  useEscopoPermissao,
  usePermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useContribuicoes } from '../../../../nucleo/modulos/pontos-extensao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import {
  calcularIdade,
  obterPendenciasCliente,
} from '../servicos/regrasClientes';
import { useFichaCliente } from '../servicos/useClientes';
import type { NivelGov, SituacaoGov } from '../tipos';

const ROTULO_NIVEL_GOV: Record<NivelGov, { rotulo: string; tom: TomSemantico }> = {
  ouro: { rotulo: 'Ouro', tom: 'sucesso' },
  prata: { rotulo: 'Prata', tom: 'info' },
  bronze: { rotulo: 'Bronze', tom: 'perigo' },
  nao_identificado: { rotulo: 'Não identificado', tom: 'neutro' },
};

const ROTULO_SITUACAO_GOV: Record<SituacaoGov, { rotulo: string; tom: TomSemantico }> = {
  aprovado: { rotulo: 'Aprovado', tom: 'sucesso' },
  aguardando: { rotulo: 'Aguardando', tom: 'alerta' },
  senha_incorreta: { rotulo: 'Senha incorreta', tom: 'perigo' },
  '2fa_ativo': { rotulo: '2FA ativo', tom: 'alerta' },
  conta_bronze: { rotulo: 'Conta Bronze', tom: 'perigo' },
};

const NOVOS_SERVICOS_OPCOES = [
  { id: 'defeso', rotulo: 'Seguro-Defeso', icone: 'waves', caminho: '/defeso/2028' },
  { id: 'previdenciario', rotulo: 'Previdenciário', icone: 'scale', caminho: '/previdenciario' },
  { id: 'recursos', rotulo: 'Recursos', icone: 'file-check', caminho: '/recursos' },
  { id: 'judicial', rotulo: 'Judicial', icone: 'gavel', caminho: '/judicial' },
  { id: 'closer', rotulo: 'Canal Closer', icone: 'handshake', caminho: '/closer' },
];

export default function TelaFichaCliente() {
  const { clienteId } = useParametrosRota<{ clienteId: string }>();
  const {
    cliente,
    acervo,
    historico,
    resumoFinanceiro,
    carregando,
    erro,
    recarregar,
    revelarSenhaGov,
  } = useFichaCliente(clienteId);

  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();

  const escopoVer = useEscopoPermissao('clientes:cliente:ver');
  const podeVerSenhaGov = usePermissao('clientes:senhagov:ver');
  const escopoSenhaGov = useEscopoPermissao('clientes:senhagov:ver');

  const contribuicoesServicos = useContribuicoes('cliente.servicos');

  const [senhaVisivel, definirSenhaVisivel] = useState<string | null>(null);
  const [revelandoSenha, definirRevelandoSenha] = useState(false);
  const [menuNovoServico, definirMenuNovoServico] = useState(false);
  const menuServicoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function aoClicarFora(ev: MouseEvent) {
      if (
        menuServicoRef.current &&
        !menuServicoRef.current.contains(ev.target as Node)
      ) {
        definirMenuNovoServico(false);
      }
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, []);

  const servicosCliente = useMemo(() => {
    if (resumoFinanceiro.servicosAtivos.length === 0) return [];
    const ativos = new Set(resumoFinanceiro.servicosAtivos);
    return contribuicoesServicos.filter((s) => ativos.has(s.moduloId));
  }, [contribuicoesServicos, resumoFinanceiro.servicosAtivos]);

  const saldoTotalServicos = useMemo(() => {
    const somaContribuicoes = servicosCliente.reduce(
      (acc, s) => acc + (s.saldoRemanescente ?? 0),
      0,
    );
    return resumoFinanceiro.saldoRemanescente > 0
      ? resumoFinanceiro.saldoRemanescente
      : somaContribuicoes;
  }, [servicosCliente, resumoFinanceiro.saldoRemanescente]);

  const acervoPorServico = useMemo(() => {
    const grupos: Record<string, typeof acervo> = {};
    for (const arq of acervo) {
      if (!grupos[arq.servico]) grupos[arq.servico] = [];
      grupos[arq.servico].push(arq);
    }
    return Object.entries(grupos);
  }, [acervo]);

  if (carregando) {
    return <EstadoCarregando variante="ficha" quantidade={4} />;
  }

  if (erro) {
    return <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />;
  }

  if (!cliente) {
    return (
      <EstadoVazio
        icone="user"
        titulo="Cliente não encontrado"
        acao={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() => irPara('/clientes')}
          >
            Voltar
          </Botao>
        }
      />
    );
  }

  const foraDoEscopo =
    escopoVer === 'minhas-unidades' &&
    usuario &&
    !usuario.unidades.includes(cliente.regiaoId);

  if (foraDoEscopo) {
    return (
      <EstadoVazio
        icone="shield"
        titulo="Cliente fora das suas regiões"
        acao={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() => irPara('/clientes')}
          >
            Voltar
          </Botao>
        }
      />
    );
  }

  const podeMostrarSenhaAqui =
    podeVerSenhaGov &&
    (escopoSenhaGov === 'todas' ||
      (escopoSenhaGov === 'minhas-unidades' &&
        Boolean(usuario?.unidades.includes(cliente.regiaoId))));

  const nomeRegiao =
    config.unidades.find((u) => u.id === cliente.regiaoId)?.nome ??
    cliente.regiaoId;
  const idade = calcularIdade(cliente.nascimento);
  const pendencias = obterPendenciasCliente(cliente, saldoTotalServicos);
  const telefoneDigitos = cliente.telefone.replace(/\D/g, '');
  const linkWhatsapp = `https://wa.me/55${telefoneDigitos}`;

  async function alternarSenhaGov() {
    if (senhaVisivel) {
      definirSenhaVisivel(null);
      return;
    }
    definirRevelandoSenha(true);
    try {
      const senha = await revelarSenhaGov();
      definirSenhaVisivel(senha);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao consultar Senha Gov',
      });
    } finally {
      definirRevelandoSenha(false);
    }
  }

  return (
    <ModeloFicha
      titulo={cliente.nome}
      metadados={[
        `CPF ${cliente.cpf}`,
        ...(idade !== null ? [`${idade} anos`] : []),
        ...(cliente.endereco.cidade
          ? [
              `${cliente.endereco.cidade}${cliente.endereco.uf ? `/${cliente.endereco.uf}` : ''}`,
            ]
          : []),
        `${nomeRegiao}${cliente.localidade ? ` · ${cliente.localidade}` : ''}`,
      ]}
      aoVoltar={() => irPara('/clientes')}
      rotuloVoltar="Clientes"
      selos={
        <>
          <Selo
            tom={cliente.situacao === 'ativo' ? 'sucesso' : 'neutro'}
            icone={cliente.situacao === 'ativo' ? 'check' : 'ban'}
          >
            {cliente.situacao === 'ativo' ? 'Ativo' : 'Inativo'}
          </Selo>
          {pendencias.includes('sem_senha_gov') && (
            <Selo tom="alerta" icone="key">
              Sem Senha Gov
            </Selo>
          )}
          {pendencias.includes('conta_bronze') && (
            <Selo tom="perigo" icone="alert">
              Conta Bronze
            </Selo>
          )}
          {pendencias.includes('saldo_devedor') && (
            <Selo tom="alerta" icone="wallet">
              Saldo devedor
            </Selo>
          )}
        </>
      }
      acoes={
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={linkWhatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-botao items-center gap-2 rounded-padrao border border-borda-forte bg-superficie px-3 text-sm font-medium text-texto hover:bg-superficie-elevada transition-colors cursor-pointer"
          >
            <Icone nome="message-circle" tamanho={16} className="text-sucesso" />
            <span className="tabular-nums">{cliente.telefone}</span>
          </a>

          <SePode permissao="clientes:cliente:editar">
            <Botao
              variante="secundaria"
              icone="edit"
              onClick={() => irPara(`/clientes/${cliente.id}/editar`)}
            >
              Editar
            </Botao>
          </SePode>

          <div ref={menuServicoRef} className="relative">
            <Botao
              variante="primaria"
              icone="plus"
              iconeDireita="chevron-down"
              onClick={() => definirMenuNovoServico((v) => !v)}
            >
              Novo serviço
            </Botao>
            {menuNovoServico && (
              <div className="absolute right-0 top-full mt-1.5 z-30 w-52 rounded-lg border border-borda-forte bg-superficie py-1.5">
                {NOVOS_SERVICOS_OPCOES.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => {
                      definirMenuNovoServico(false);
                      notificar({
                        tom: 'info',
                        titulo: `${op.rotulo} — ${cliente.nome}`,
                      });
                      irPara(op.caminho);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-texto hover:bg-superficie-elevada transition-colors cursor-pointer"
                  >
                    <Icone nome={op.icone} tamanho={15} className="text-texto-suave" />
                    <span>{op.rotulo}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      }
    >
      {/* Serviços (via ponto de extensão cliente.servicos) */}
      <Cartao>
        <CabecalhoCartao
          titulo="Serviços"
          acoes={
            <Selo tom="neutro" icone="layers">
              {servicosCliente.length}
            </Selo>
          }
        />
        <CorpoCartao>
          {servicosCliente.length === 0 ? (
            <EstadoVazio icone="layers" titulo="Nenhum serviço vinculado" />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {servicosCliente.map((serv) => (
                <button
                  key={serv.id}
                  type="button"
                  onClick={() => irPara(serv.caminho)}
                  className="flex items-start justify-between gap-3 rounded-padrao border border-borda bg-superficie p-4 text-left hover:bg-superficie-elevada/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-padrao bg-superficie-elevada text-texto">
                      <Icone nome={serv.icone} tamanho={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs text-texto-suave">{serv.modulo}</p>
                      <p className="text-sm font-semibold text-texto truncate">
                        {serv.titulo}
                      </p>
                      <p className="mt-1 text-xs text-texto-suave tabular-nums">
                        Atualizado em {formatarDataBr(serv.atualizadoEm)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <Selo tom={serv.tom}>{serv.situacao}</Selo>
                    {typeof serv.saldoRemanescente === 'number' &&
                      serv.saldoRemanescente > 0 && (
                        <span className="text-xs font-medium text-alerta tabular-nums">
                          {formatarMoedaBrl(serv.saldoRemanescente)}
                        </span>
                      )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </CorpoCartao>
      </Cartao>

      {/* Grid principal: Dados da pessoa + Senha Gov & Financeiro */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Cartao className="lg:col-span-2">
          <CabecalhoCartao
            titulo="Dados da pessoa"
            acoes={
              <SePode permissao="clientes:cliente:editar">
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  icone="edit"
                  onClick={() => irPara(`/clientes/${cliente.id}/editar`)}
                >
                  Editar
                </Botao>
              </SePode>
            }
          />
          <CorpoCartao>
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-texto-suave">CPF</dt>
                <dd className="mt-0.5 font-medium text-texto tabular-nums">
                  {cliente.cpf}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">RG</dt>
                <dd className="mt-0.5 text-texto">{cliente.rg ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Nascimento</dt>
                <dd className="mt-0.5 text-texto tabular-nums">
                  {cliente.nascimento ? formatarDataBr(cliente.nascimento) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Sexo</dt>
                <dd className="mt-0.5 text-texto capitalize">
                  {cliente.sexo ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Estado civil</dt>
                <dd className="mt-0.5 text-texto">{cliente.estadoCivil ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Naturalidade</dt>
                <dd className="mt-0.5 text-texto">{cliente.naturalidade ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Nome da mãe</dt>
                <dd className="mt-0.5 text-texto">{cliente.nomeMae ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Nome do pai</dt>
                <dd className="mt-0.5 text-texto">{cliente.nomePai ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Escolaridade</dt>
                <dd className="mt-0.5 text-texto">
                  {cliente.escolaridade ?? '—'}
                  {cliente.alfabetizado === false ? ' (Não alfabetizado)' : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Telefone</dt>
                <dd className="mt-0.5 text-texto tabular-nums">
                  {cliente.telefone}
                  {cliente.telefone2 ? ` · ${cliente.telefone2}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">E-mail</dt>
                <dd className="mt-0.5 text-texto">{cliente.email ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Origem</dt>
                <dd className="mt-0.5 text-texto">{cliente.origem ?? '—'}</dd>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 border-t border-borda pt-3">
                <dt className="text-xs text-texto-suave">Endereço</dt>
                <dd className="mt-0.5 text-texto">
                  {[
                    cliente.endereco.logradouro,
                    cliente.endereco.numero,
                    cliente.endereco.complemento,
                    cliente.endereco.bairro,
                    cliente.endereco.cidade && cliente.endereco.uf
                      ? `${cliente.endereco.cidade}/${cliente.endereco.uf}`
                      : cliente.endereco.cidade,
                    cliente.endereco.cep ? `CEP ${cliente.endereco.cep}` : undefined,
                  ]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </dd>
              </div>
            </dl>
          </CorpoCartao>
        </Cartao>

        <div className="space-y-5">
          {/* Senha Gov */}
          <Cartao>
            <CabecalhoCartao titulo="Senha Gov" />
            <CorpoCartao className="space-y-4">
              {!cliente.senhaGov?.definida ? (
                <Selo tom="alerta" icone="key">
                  Sem Senha Gov
                </Selo>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    <Selo tom={ROTULO_NIVEL_GOV[cliente.senhaGov.nivel].tom}>
                      Nível {ROTULO_NIVEL_GOV[cliente.senhaGov.nivel].rotulo}
                    </Selo>
                    <Selo tom={ROTULO_SITUACAO_GOV[cliente.senhaGov.situacao].tom}>
                      {ROTULO_SITUACAO_GOV[cliente.senhaGov.situacao].rotulo}
                    </Selo>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-padrao border border-borda bg-superficie-elevada/60 px-3 py-2.5">
                    <span className="font-mono text-sm text-texto">
                      {senhaVisivel ?? '••••••••••••'}
                    </span>
                    {podeMostrarSenhaAqui && (
                      <Botao
                        variante="secundaria"
                        tamanho="sm"
                        icone={senhaVisivel ? 'eye-off' : 'eye'}
                        carregando={revelandoSenha}
                        onClick={() => void alternarSenhaGov()}
                      >
                        {senhaVisivel ? 'Ocultar' : 'Mostrar'}
                      </Botao>
                    )}
                  </div>
                </>
              )}
            </CorpoCartao>
          </Cartao>

          {/* Situação financeira */}
          <Cartao>
            <CabecalhoCartao
              titulo="Situação financeira"
              acoes={
                <Selo
                  tom={saldoTotalServicos > 0 ? 'alerta' : 'sucesso'}
                  icone={saldoTotalServicos > 0 ? 'wallet' : 'check'}
                >
                  {saldoTotalServicos > 0 ? 'Em aberto' : 'Em dia'}
                </Selo>
              }
            />
            <CorpoCartao>
              <p className="text-xs text-texto-suave">Saldo remanescente</p>
              <p className="mt-1 font-titulo text-2xl font-semibold text-texto tabular-nums">
                {formatarMoedaBrl(saldoTotalServicos)}
              </p>
            </CorpoCartao>
          </Cartao>
        </div>
      </div>

      {/* Acervo e Linha do tempo */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Cartao>
          <CabecalhoCartao
            titulo="Acervo"
            acoes={
              <Selo tom="neutro" icone="folder">
                {acervo.length} arquivos
              </Selo>
            }
          />
          <CorpoCartao className="space-y-4">
            <div className="flex items-center gap-2 rounded-padrao border border-borda bg-superficie-elevada/50 px-3 py-2 text-xs font-mono text-texto">
              <Icone nome="folder" tamanho={14} className="shrink-0 text-texto-suave" />
              <span className="truncate">{cliente.pasta}</span>
            </div>

            {acervoPorServico.length === 0 ? (
              <p className="text-sm text-texto-suave">Nenhum arquivo encontrado</p>
            ) : (
              <div className="space-y-4">
                {acervoPorServico.map(([servico, arquivos]) => (
                  <div key={servico} className="space-y-1.5">
                    <p className="text-xs font-medium uppercase tracking-wide text-texto-suave">
                      {servico}
                    </p>
                    <ul className="divide-y divide-borda rounded-padrao border border-borda">
                      {arquivos.map((arq) => (
                        <li
                          key={arq.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Icone
                              nome="file-text"
                              tamanho={15}
                              className="shrink-0 text-texto-suave"
                            />
                            <span className="truncate text-texto">
                              {arq.nomeArquivo}
                            </span>
                          </div>
                          <span className="shrink-0 text-xs text-texto-suave tabular-nums">
                            {formatarDataBr(arq.atualizadoEm)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </CorpoCartao>
        </Cartao>

        <Cartao>
          <CabecalhoCartao titulo="Linha do tempo" />
          <CorpoCartao>
            <LinhaDoTempo eventos={historico} />
          </CorpoCartao>
        </Cartao>
      </div>
    </ModeloFicha>
  );
}
