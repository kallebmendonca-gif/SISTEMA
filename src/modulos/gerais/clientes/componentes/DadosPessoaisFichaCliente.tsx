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
                rotulo="Cidade / UF"
                valor={
                  cliente.endereco?.cidade
                    ? `${cliente.endereco.cidade}${cliente.endereco.uf ? ` / ${cliente.endereco.uf}` : ''}`
                    : cliente.endereco?.uf
                }
              />
            </dl>
          </CorpoCartao>
        </Cartao>
      </Coluna>
      <Coluna>
        <Cartao>
          <CabecalhoCartao titulo="Vínculo" />
          <CorpoCartao>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-texto-suave">Pasta</dt>
                <dd className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="min-w-0 font-mono text-xs text-texto wrap-break-word">
                    {cliente.pastaServidor || '—'}
                  </span>
                  {cliente.pastaServidor && (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="copy"
                      onClick={() =>
                        aoCopiar(cliente.pastaServidor ?? '', 'Pasta copiada')
                      }
                    >
                      Copiar
                    </Botao>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Origem</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-texto">
                  <Selo tom={ESTILO_ORIGEM[cliente.origem].tom}>
                    {ESTILO_ORIGEM[cliente.origem].rotulo}
                  </Selo>
                  {cliente.indicadoPorNome &&
                    (permissaoVerEquipe && cliente.indicadoPorId ? (
                      <button
                        type="button"
                        className="text-left text-primaria hover:underline cursor-pointer"
                        onClick={() =>
                          aoAbrirIndicador(cliente.indicadoPorId ?? '')
                        }
                      >
                        {cliente.indicadoPorNome}
                      </button>
                    ) : (
                      <span>{cliente.indicadoPorNome}</span>
                    ))}
                  {/* a indicação pode ser anterior ao cadastro (reserva pelo Express) */}
                  {cliente.indicadoEm && cliente.indicadoEm.slice(0, 10) !== cliente.criadoEm?.slice(0, 10) && (
                    <span className="text-texto-suave">em {formatarDataIsoBr(cliente.indicadoEm)}</span>
                  )}
                </dd>
              </div>
              <CampoDado rotulo="Canal" valor={ROTULO_CANAL[cliente.canal]} />
              <CampoDado
                rotulo="Cadastrado em"
                valor={formatarDataIsoBr(cliente.criadoEm)}
                tabular
              />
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
                  Alterar
                </Botao>
              ) : undefined
            }
          />
          <CorpoCartao>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-texto-suave">Nível</span>
                <Selo tom={estNivelGov.tom}>{estNivelGov.rotulo}</Selo>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-texto-suave">Situação</span>
                <Selo tom={estSitGov.tom}>{estSitGov.rotulo}</Selo>
              </div>

              {podeVerSenha && (
                <div className="pt-2 border-t border-borda space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-padrao bg-superficie-elevada px-3 py-2">
                    <span className="font-mono text-sm text-texto truncate">
                      {senhaVisivel ?? '••••••••••'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {senhaVisivel && (
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="copy"
                          aria-label="Copiar senha"
                          onClick={() =>
                            aoCopiar(senhaVisivel, 'Senha copiada')
                          }
                        >
                          Copiar
                        </Botao>
                      )}
                      <Botao
                        variante="secundaria"
                        tamanho="sm"
                        icone={senhaVisivel ? 'eye-off' : 'eye'}
                        carregando={revelandoSenha}
                        onClick={aoAlternarSenha}
                      >
                        {senhaVisivel ? 'Ocultar' : 'Revelar'}
                      </Botao>
                    </div>
                  </div>
                </div>
              )}
            </div>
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
