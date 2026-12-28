import {
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  Selo,
  Coluna,
  Colunas,
} from '../../../../design-system';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_ORIGEM,
  ESTILO_SITUACAO_GOV,
  ROTULO_CANAL,
  formatarDataIsoBr,
  pastaRepeteCliente,
  rotuloEscolaridade,
  rotuloEstadoCivil,
  rotuloSexo,
} from '../servicos/codigosClientes';
import type { Cliente } from '../tipos';

export interface PropriedadesDadosPessoaisFichaCliente {
  cliente: Cliente;
  permissaoVerEquipe: boolean;
  podeEditar: boolean;
  aoEditar: () => void;
  podeVerSenha: boolean;
  senhaVisivel: string | null;
  revelandoSenha: boolean;
  aoCopiar: (texto: string, mensagem: string) => void;
  aoAbrirIndicador: (id: string) => void;
  aoAbrirModalSenha: () => void;
  aoAlternarSenha: () => void;
}

export function DadosPessoaisFichaCliente({
  cliente,
  permissaoVerEquipe,
  podeEditar,
  aoEditar,
  podeVerSenha,
  senhaVisivel,
  revelandoSenha,
  aoCopiar,
  aoAbrirIndicador,
  aoAbrirModalSenha,
  aoAlternarSenha,
}: PropriedadesDadosPessoaisFichaCliente) {
  const nivelGov = cliente.senhaGov?.nivel ?? 'nao_identificado';
  const situacaoGov = cliente.senhaGov?.situacao ?? 'aguardando';
  const estNivelGov = ESTILO_NIVEL_GOV[nivelGov];
  const estSitGov = ESTILO_SITUACAO_GOV[situacaoGov];

  return (
    <Colunas>
      <Coluna peso={2}>
        <Cartao>
          <CabecalhoCartao
            titulo="Identificação"
            acoes={
              podeEditar && (
                <Botao variante="secundaria" tamanho="sm" icone="edit" onClick={aoEditar}>
                  Editar
                </Botao>
              )
            }
          />
          <CorpoCartao>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <CampoDado rotulo="RG" valor={cliente.rg} />
              <CampoDado
                rotulo="Data de nascimento"
                valor={
                  cliente.nascimento
                    ? formatarDataIsoBr(cliente.nascimento)
                    : undefined
                }
                tabular
              />
              <CampoDado rotulo="Sexo" valor={rotuloSexo(cliente.sexo)} />
              <CampoDado
                rotulo="Estado civil"
                valor={rotuloEstadoCivil(cliente.estadoCivil)}
              />
              <CampoDado rotulo="Naturalidade" valor={cliente.naturalidade} />
              <CampoDado rotulo="Nome da mãe" valor={cliente.nomeMae} />
              <CampoDado rotulo="Nome do pai" valor={cliente.nomePai} />
              <CampoDado
                rotulo="Escolaridade"
                valor={rotuloEscolaridade(cliente.escolaridade)}
              />
            </dl>
          </CorpoCartao>
        </Cartao>

        <Cartao>
          <CabecalhoCartao titulo="Contato e endereço" />
          <CorpoCartao>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <CampoDado rotulo="Telefone" valor={cliente.telefone} tabular />
              <CampoDado
                rotulo="Telefone secundário"
                valor={cliente.telefone2}
                tabular
              />
              <CampoDado rotulo="E-mail" valor={cliente.email} />
              <CampoDado rotulo="CEP" valor={cliente.endereco?.cep} tabular />
              <CampoDado
                rotulo="Logradouro"
                valor={
                  cliente.endereco?.logradouro
                    ? `${cliente.endereco.logradouro}${cliente.endereco.numero ? `, ${cliente.endereco.numero}` : ''}${cliente.endereco.complemento ? ` · ${cliente.endereco.complemento}` : ''}`
                    : undefined
                }
                larguraTotal
              />
              <CampoDado rotulo="Bairro" valor={cliente.endereco?.bairro} />
              <CampoDado
                rotulo="Município"
                valor={[cliente.endereco?.uf, cliente.endereco?.cidade].filter(Boolean).join(' - ')}
              />
            </dl>
          </CorpoCartao>
        </Cartao>
      </Coluna>
      <Coluna>
        <Cartao>
          <CabecalhoCartao titulo="Vínculo" />
          <CorpoCartao>
            <dl className="grid gap-4 text-sm">
              <CampoDado rotulo="Origem" valor={ESTILO_ORIGEM[cliente.origem].rotulo} />
              {cliente.indicadoPorNome && (
                <div>
                  <dt className="text-xs text-texto-suave">Indicado por</dt>
                  <dd className="mt-0.5 text-sm text-texto">
                    {permissaoVerEquipe && cliente.indicadoPorId ? (
                      <button
                        type="button"
                        className="cursor-pointer text-left underline decoration-borda-forte underline-offset-4 hover:decoration-texto"
                        onClick={() => aoAbrirIndicador(cliente.indicadoPorId ?? '')}
                      >
                        {cliente.indicadoPorNome}
                      </button>
                    ) : (
                      cliente.indicadoPorNome
                    )}
                    {/* a indicação pode ser anterior ao cadastro (reserva pelo Express) */}
                    {cliente.indicadoEm && cliente.indicadoEm.slice(0, 10) !== cliente.criadoEm?.slice(0, 10) && (
                      <span className="text-texto-suave tabular-nums"> em {formatarDataIsoBr(cliente.indicadoEm)}</span>
                    )}
                  </dd>
                </div>
              )}
              <CampoDado rotulo="Canal" valor={ROTULO_CANAL[cliente.canal]} />
              <CampoDado rotulo="Cadastrado em" valor={formatarDataIsoBr(cliente.criadoEm)} tabular />
              {/* o nome e o CPF já estão no alto da ficha: a pasta só aparece quando o nome dela é outro */}
              {cliente.pastaServidor && !pastaRepeteCliente(cliente.pastaServidor, cliente.nome, cliente.cpf) && <CampoDado rotulo="Pasta" valor={cliente.pastaServidor} />}
              {cliente.obs && (
                <CampoDado rotulo="Observações" valor={cliente.obs} />
              )}
            </dl>
          </CorpoCartao>
        </Cartao>

        <Cartao>
          <CabecalhoCartao
            titulo="Senha Gov"
            acoes={
              podeEditar ? (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="edit"
                  onClick={aoAbrirModalSenha}
                >
                  Editar
                </Botao>
              ) : undefined
            }
          />
          <CorpoCartao>
            <dl className="grid gap-4 text-sm">
              {podeVerSenha && (
                <div>
                  <dt className="text-xs text-texto-suave">Senha</dt>
                  <dd className="mt-1 flex items-center gap-1 rounded-padrao bg-superficie-elevada py-2 pr-2 pl-3">
                    <span className="min-w-0 flex-1 font-mono text-base break-all text-texto">{senhaVisivel ?? '••••••••••'}</span>
                    {senhaVisivel && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="copy"
                        apenasIcone
                        aria-label="Copiar senha"
                        title="Copiar senha"
                        onClick={() => aoCopiar(senhaVisivel, 'Senha copiada')}
                      />
                    )}
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone={senhaVisivel ? 'eye-off' : 'eye'}
                      apenasIcone
                      aria-label={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'}
                      title={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'}
                      carregando={revelandoSenha}
                      onClick={aoAlternarSenha}
                    />
                  </dd>
                </div>
              )}
              {/* a cor só aparece quando a conta impede o trabalho */}
              <div>
                <dt className="text-xs text-texto-suave">Situação</dt>
                <dd className="mt-0.5 text-sm text-texto">
                  {situacaoGov === 'aprovado' ? estSitGov.rotulo : <Selo tom={estSitGov.tom}>{estSitGov.rotulo}</Selo>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Nível</dt>
                <dd className="mt-0.5 text-sm text-texto">
                  {nivelGov === 'ouro' || nivelGov === 'prata' ? estNivelGov.rotulo : <Selo tom={estNivelGov.tom}>{estNivelGov.rotulo}</Selo>}
                </dd>
              </div>
            </dl>
          </CorpoCartao>
        </Cartao>
      </Coluna>
    </Colunas>
  );
}

function CampoDado({
  rotulo,
  valor,
  tabular,
  larguraTotal,
}: {
  rotulo: string;
  valor?: string;
  tabular?: boolean;
  larguraTotal?: boolean;
}) {
  return (
    <div className={larguraTotal ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs text-texto-suave">{rotulo}</dt>
      <dd
        className={`mt-0.5 text-sm text-texto ${tabular ? 'tabular-nums' : ''}`}
      >
        {valor && valor.trim() ? valor : '—'}
      </dd>
    </div>
  );
}
