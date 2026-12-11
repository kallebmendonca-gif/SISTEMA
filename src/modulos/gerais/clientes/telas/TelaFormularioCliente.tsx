import { useEffect, useMemo, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  Icone,
  Selecao,
  useAviso,
} from '../../../../design-system';
import {
  useEscopoPermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import {
  limparCpf,
  validarCpf,
  validarDadosCliente,
  type ErrosFormularioCliente,
} from '../servicos/regrasClientes';
import {
  useAcoesCliente,
  useConfiguracaoClientes,
  useFichaCliente,
} from '../servicos/useClientes';
import type {
  Cliente,
  DadosFormularioCliente,
  NivelGov,
  SituacaoGov,
} from '../tipos';

const OPCAO_OUTRA_LOCALIDADE = '__outra__';

function criarEstadoVazio(regiaoPadrao: string): DadosFormularioCliente {
  return {
    cpf: '',
    nome: '',
    rg: '',
    sexo: undefined,
    nascimento: '',
    estadoCivil: '',
    naturalidade: '',
    nomeMae: '',
    nomePai: '',
    alfabetizado: true,
    escolaridade: '',
    telefone: '',
    telefone2: '',
    email: '',
    endereco: {
      cep: '',
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: '',
      uf: '',
    },
    regiaoId: regiaoPadrao,
    localidade: '',
    origem: '',
    situacao: 'ativo',
    senhaGovTexto: '',
    senhaGovNivel: undefined,
    senhaGovSituacao: undefined,
  };
}

export default function TelaFormularioCliente() {
  const { clienteId } = useParametrosRota<{ clienteId?: string }>();
  const modoEdicao = Boolean(clienteId);

  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('clientes:cliente:ver');

  const { cliente: clienteExistente, carregando: carregandoFicha, erro: erroFicha } =
    useFichaCliente(modoEdicao ? clienteId : undefined);
  const { configClientes } = useConfiguracaoClientes();
  const { buscarPorCpf, criarCliente, atualizarCliente, consultarCep } =
    useAcoesCliente();

  const unidadesDisponiveis = useMemo(() => {
    if (escopo === 'minhas-unidades' && usuario) {
      return config.unidades.filter((u) => usuario.unidades.includes(u.id));
    }
    return config.unidades;
  }, [config.unidades, escopo, usuario]);

  const regiaoInicial = unidadesDisponiveis[0]?.id ?? '';

  const [form, definirForm] = useState<DadosFormularioCliente>(() =>
    criarEstadoVazio(regiaoInicial),
  );
  const [outraLocalidade, definirOutraLocalidade] = useState(false);
  const [localidadeCustom, definirLocalidadeCustom] = useState('');
  const [erros, definirErros] = useState<ErrosFormularioCliente>({});
  const [cpfDuplicado, definirCpfDuplicado] = useState<Cliente | null>(null);
  const [buscandoCep, definirBuscandoCep] = useState(false);
  const [salvando, definirSalvando] = useState(false);

  // Carregar dados em modo edição
  useEffect(() => {
    if (!modoEdicao || !clienteExistente) return;
    const localidadesRegiao =
      configClientes?.localidadesPorRegiao[clienteExistente.regiaoId] ?? [];
    const loc = clienteExistente.localidade ?? '';
    const ehCustom = Boolean(loc && !localidadesRegiao.includes(loc));
    definirOutraLocalidade(ehCustom);
    definirLocalidadeCustom(ehCustom ? loc : '');

    definirForm({
      cpf: clienteExistente.cpf,
      nome: clienteExistente.nome,
      rg: clienteExistente.rg ?? '',
      sexo: clienteExistente.sexo,
      nascimento: clienteExistente.nascimento ?? '',
      estadoCivil: clienteExistente.estadoCivil ?? '',
      naturalidade: clienteExistente.naturalidade ?? '',
      nomeMae: clienteExistente.nomeMae ?? '',
      nomePai: clienteExistente.nomePai ?? '',
      alfabetizado: clienteExistente.alfabetizado ?? true,
      escolaridade: clienteExistente.escolaridade ?? '',
      telefone: clienteExistente.telefone,
      telefone2: clienteExistente.telefone2 ?? '',
      email: clienteExistente.email ?? '',
      endereco: {
        cep: clienteExistente.endereco.cep ?? '',
        logradouro: clienteExistente.endereco.logradouro ?? '',
        numero: clienteExistente.endereco.numero ?? '',
        complemento: clienteExistente.endereco.complemento ?? '',
        bairro: clienteExistente.endereco.bairro ?? '',
        cidade: clienteExistente.endereco.cidade ?? '',
        uf: clienteExistente.endereco.uf ?? '',
      },
      regiaoId: clienteExistente.regiaoId,
      localidade: loc,
      origem: clienteExistente.origem ?? '',
      situacao: clienteExistente.situacao,
      senhaGovTexto: '',
      senhaGovNivel: clienteExistente.senhaGov?.nivel,
      senhaGovSituacao: clienteExistente.senhaGov?.situacao,
    });
  }, [modoEdicao, clienteExistente, configClientes]);

  // Checar duplicidade de CPF ao completar 11 dígitos válidos
  useEffect(() => {
    const digitos = limparCpf(form.cpf);
    if (digitos.length < 11) {
      definirCpfDuplicado(null);
      return;
    }
    if (!validarCpf(digitos)) {
      definirCpfDuplicado(null);
      definirErros((prev) => ({ ...prev, cpf: 'CPF inválido' }));
      return;
    }

    definirErros((prev) => ({ ...prev, cpf: undefined }));
    let ativo = true;
    void buscarPorCpf(digitos).then((encontrado) => {
      if (!ativo) return;
      if (encontrado && encontrado.id !== clienteId) {
        definirCpfDuplicado(encontrado);
        definirErros((prev) => ({ ...prev, cpf: 'CPF já cadastrado' }));
      } else {
        definirCpfDuplicado(null);
      }
    });
    return () => {
      ativo = false;
    };
  }, [form.cpf, buscarPorCpf, clienteId]);

  // Bloqueio imediato de Conta Bronze
  useEffect(() => {
    if (form.senhaGovNivel === 'bronze') {
      definirErros((prev) => ({
        ...prev,
        senhaGovNivel:
          'Conta Bronze não aceita — elevar para Prata ou Ouro',
      }));
    } else {
      definirErros((prev) => ({ ...prev, senhaGovNivel: undefined }));
    }
  }, [form.senhaGovNivel]);

  const localidadesDaRegiao = useMemo(
    () => configClientes?.localidadesPorRegiao[form.regiaoId] ?? [],
    [configClientes, form.regiaoId],
  );

  async function lidarBuscaCep(cepValor: string) {
    const digitos = cepValor.replace(/\D/g, '');
    if (digitos.length !== 8) return;
    definirBuscandoCep(true);
    try {
      const res = await consultarCep(digitos);
      if (res) {
        definirForm((prev) => ({
          ...prev,
          endereco: {
            ...prev.endereco,
            cep: res.cep,
            logradouro: res.logradouro,
            bairro: res.bairro,
            cidade: res.cidade,
            uf: res.uf,
          },
        }));
      }
    } finally {
      definirBuscandoCep(false);
    }
  }

  function prepararPayload(): DadosFormularioCliente {
    return {
      ...form,
      localidade: outraLocalidade ? localidadeCustom.trim() : form.localidade,
    };
  }

  async function salvarFormulario(continuarCadastrando: boolean) {
    const payload = prepararPayload();
    const errosEncontrados = validarDadosCliente(payload, {
      cpfDuplicado: Boolean(cpfDuplicado),
    });
    definirErros(errosEncontrados);
    if (Object.keys(errosEncontrados).length > 0) {
      return;
    }

    definirSalvando(true);
    try {
      if (modoEdicao && clienteId) {
        const atualizado = await atualizarCliente(clienteId, payload);
        notificar({ tom: 'sucesso', titulo: 'Cliente atualizado' });
        irPara(`/clientes/${atualizado.id}`);
      } else {
        const criado = await criarCliente(payload);
        notificar({ tom: 'sucesso', titulo: 'Cliente cadastrado' });
        if (continuarCadastrando) {
          const regiaoPreservada = payload.regiaoId;
          const localidadePreservada = payload.localidade ?? '';
          const proximo = criarEstadoVazio(regiaoPreservada);
          proximo.localidade = localidadePreservada;
          definirForm(proximo);
          definirCpfDuplicado(null);
          definirErros({});
        } else {
          irPara(`/clientes/${criado.id}`);
        }
      }
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao salvar cliente',
      });
    } finally {
      definirSalvando(false);
    }
  }

  if (modoEdicao && carregandoFicha) {
    return <EstadoCarregando variante="ficha" quantidade={3} />;
  }

  if (modoEdicao && erroFicha) {
    return <EstadoErro mensagem={erroFicha} />;
  }

  const bloqueadoPorBronze = form.senhaGovNivel === 'bronze';

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void salvarFormulario(false);
      }}
      noValidate
    >
      <CabecalhoPagina
        titulo={modoEdicao ? 'Editar cliente' : 'Cadastrar cliente'}
        trilha={[
          'Clientes',
          modoEdicao ? clienteExistente?.nome ?? 'Editar' : 'Novo',
        ]}
        acoes={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() =>
              irPara(modoEdicao && clienteId ? `/clientes/${clienteId}` : '/clientes')
            }
          >
            Voltar
          </Botao>
        }
      />

      {/* Identificação */}
      <Cartao>
        <CabecalhoCartao titulo="Identificação" />
        <CorpoCartao className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Campo
              rotulo="CPF"
              tipo="cpf"
              valor={form.cpf}
              aoMudar={(v) => definirForm((p) => ({ ...p, cpf: v }))}
              obrigatorio
              erro={erros.cpf}
            />
            <div className="md:col-span-2">
              <Campo
                rotulo="Nome completo"
                valor={form.nome}
                aoMudar={(v) => {
                  definirForm((p) => ({ ...p, nome: v }));
                  if (erros.nome) definirErros((e) => ({ ...e, nome: undefined }));
                }}
                placeholder="Nome completo do cliente"
                obrigatorio
                erro={erros.nome}
              />
            </div>
          </div>

          {cpfDuplicado && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-padrao border border-alerta bg-alerta-suave px-4 py-3 text-sm"
            >
              <div className="flex items-center gap-2 text-alerta font-medium">
                <Icone nome="alert" tamanho={16} />
                <span>
                  CPF já cadastrado: {cpfDuplicado.nome} ({cpfDuplicado.cpf})
                </span>
              </div>
              <Botao
                variante="secundaria"
                tamanho="sm"
                iconeDireita="arrow-right"
                onClick={() => irPara(`/clientes/${cpfDuplicado.id}`)}
              >
                Abrir ficha
              </Botao>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Campo
              rotulo="RG"
              valor={form.rg ?? ''}
              aoMudar={(v) => definirForm((p) => ({ ...p, rg: v }))}
              placeholder="Número / órgão"
            />
            {modoEdicao && (
              <Selecao
                rotulo="Situação"
                valor={form.situacao}
                aoMudar={(v) =>
                  definirForm((p) => ({
                    ...p,
                    situacao: v as 'ativo' | 'inativo',
                  }))
                }
                opcoes={[
                  { valor: 'ativo', rotulo: 'Ativo' },
                  { valor: 'inativo', rotulo: 'Inativo' },
                ]}
              />
            )}
          </div>
        </CorpoCartao>
      </Cartao>

      {/* Dados pessoais */}
      <Cartao>
        <CabecalhoCartao titulo="Dados pessoais" />
        <CorpoCartao className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Selecao
            rotulo="Sexo"
            valor={form.sexo ?? ''}
            aoMudar={(v) =>
              definirForm((p) => ({
                ...p,
                sexo: (v || undefined) as 'feminino' | 'masculino' | undefined,
              }))
            }
            placeholder="Selecione"
            opcoes={[
              { valor: 'feminino', rotulo: 'Feminino' },
              { valor: 'masculino', rotulo: 'Masculino' },
            ]}
          />
          <Campo
            rotulo="Data de nascimento"
            tipo="data"
            valor={form.nascimento ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, nascimento: v }))}
          />
          <Selecao
            rotulo="Estado civil"
            valor={form.estadoCivil ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, estadoCivil: v }))}
            placeholder="Selecione"
            opcoes={[
              { valor: 'Solteiro(a)', rotulo: 'Solteiro(a)' },
              { valor: 'Casado(a)', rotulo: 'Casado(a)' },
              { valor: 'União estável', rotulo: 'União estável' },
              { valor: 'Divorciado(a)', rotulo: 'Divorciado(a)' },
              { valor: 'Viúvo(a)', rotulo: 'Viúvo(a)' },
            ]}
          />
          <Campo
            rotulo="Naturalidade"
            valor={form.naturalidade ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, naturalidade: v }))}
            placeholder="Cidade - UF"
          />
          <Campo
            rotulo="Nome da mãe"
            valor={form.nomeMae ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, nomeMae: v }))}
          />
          <Campo
            rotulo="Nome do pai"
            valor={form.nomePai ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, nomePai: v }))}
          />
          <Selecao
            rotulo="Escolaridade"
            valor={form.escolaridade ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, escolaridade: v }))}
            placeholder="Selecione"
            opcoes={[
              { valor: 'Sem escolaridade', rotulo: 'Sem escolaridade' },
              { valor: 'Fundamental incompleto', rotulo: 'Fundamental incompleto' },
              { valor: 'Fundamental completo', rotulo: 'Fundamental completo' },
              { valor: 'Médio incompleto', rotulo: 'Médio incompleto' },
              { valor: 'Médio completo', rotulo: 'Médio completo' },
              { valor: 'Superior', rotulo: 'Superior' },
            ]}
          />
          <div className="flex items-end pb-1">
            <Alternador
              rotulo="Alfabetizado"
              ligado={Boolean(form.alfabetizado)}
              aoMudar={(v) => definirForm((p) => ({ ...p, alfabetizado: v }))}
            />
          </div>
        </CorpoCartao>
      </Cartao>

      {/* Contato */}
      <Cartao>
        <CabecalhoCartao titulo="Contato" />
        <CorpoCartao className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Campo
            rotulo="Telefone"
            tipo="telefone"
            valor={form.telefone}
            aoMudar={(v) => {
              definirForm((p) => ({ ...p, telefone: v }));
              if (erros.telefone)
                definirErros((e) => ({ ...e, telefone: undefined }));
            }}
            obrigatorio
            erro={erros.telefone}
          />
          <Campo
            rotulo="Telefone secundário"
            tipo="telefone"
            valor={form.telefone2 ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, telefone2: v }))}
          />
          <Campo
            rotulo="E-mail"
            valor={form.email ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, email: v }))}
            placeholder="nome@email.com"
          />
        </CorpoCartao>
      </Cartao>

      {/* Endereço */}
      <Cartao>
        <CabecalhoCartao titulo="Endereço" />
        <CorpoCartao className="grid grid-cols-1 gap-4 md:grid-cols-6">
          <div className="md:col-span-2">
            <Campo
              rotulo="CEP"
              tipo="cep"
              valor={form.endereco.cep ?? ''}
              aoMudar={(v) => {
                definirForm((p) => ({
                  ...p,
                  endereco: { ...p.endereco, cep: v },
                }));
                if (v.replace(/\D/g, '').length === 8) {
                  void lidarBuscaCep(v);
                }
              }}
              ajuda={buscandoCep ? 'Buscando CEP...' : undefined}
            />
          </div>
          <div className="md:col-span-3">
            <Campo
              rotulo="Logradouro"
              valor={form.endereco.logradouro ?? ''}
              aoMudar={(v) =>
                definirForm((p) => ({
                  ...p,
                  endereco: { ...p.endereco, logradouro: v },
                }))
              }
            />
          </div>
          <div className="md:col-span-1">
            <Campo
              rotulo="Número"
              valor={form.endereco.numero ?? ''}
              aoMudar={(v) =>
                definirForm((p) => ({
                  ...p,
                  endereco: { ...p.endereco, numero: v },
                }))
              }
            />
          </div>
          <div className="md:col-span-2">
            <Campo
              rotulo="Complemento"
              valor={form.endereco.complemento ?? ''}
              aoMudar={(v) =>
                definirForm((p) => ({
                  ...p,
                  endereco: { ...p.endereco, complemento: v },
                }))
              }
            />
          </div>
          <div className="md:col-span-2">
            <Campo
              rotulo="Bairro"
              valor={form.endereco.bairro ?? ''}
              aoMudar={(v) =>
                definirForm((p) => ({
                  ...p,
                  endereco: { ...p.endereco, bairro: v },
                }))
              }
            />
          </div>
          <div className="md:col-span-1">
            <Campo
              rotulo="Cidade"
              valor={form.endereco.cidade ?? ''}
              aoMudar={(v) =>
                definirForm((p) => ({
                  ...p,
                  endereco: { ...p.endereco, cidade: v },
                }))
              }
            />
          </div>
          <div className="md:col-span-1">
            <Campo
              rotulo="UF"
              valor={form.endereco.uf ?? ''}
              aoMudar={(v) =>
                definirForm((p) => ({
                  ...p,
                  endereco: { ...p.endereco, uf: v.toUpperCase().slice(0, 2) },
                }))
              }
              placeholder="PA"
            />
          </div>
        </CorpoCartao>
      </Cartao>

      {/* Região e localidade */}
      <Cartao>
        <CabecalhoCartao
          titulo={`${config.escritorio.rotulos.unidade ?? 'Região'} e localidade`}
        />
        <CorpoCartao className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Selecao
            rotulo={config.escritorio.rotulos.unidade ?? 'Região'}
            valor={form.regiaoId}
            aoMudar={(v) => {
              definirForm((p) => ({ ...p, regiaoId: v, localidade: '' }));
              definirOutraLocalidade(false);
              definirLocalidadeCustom('');
              if (erros.regiaoId)
                definirErros((e) => ({ ...e, regiaoId: undefined }));
            }}
            placeholder="Selecione"
            obrigatorio
            erro={erros.regiaoId}
            opcoes={unidadesDisponiveis.map((u) => ({
              valor: u.id,
              rotulo: u.nome,
            }))}
          />

          <div className="space-y-3">
            <Selecao
              rotulo="Localidade"
              valor={outraLocalidade ? OPCAO_OUTRA_LOCALIDADE : form.localidade ?? ''}
              aoMudar={(v) => {
                if (v === OPCAO_OUTRA_LOCALIDADE) {
                  definirOutraLocalidade(true);
                  definirForm((p) => ({ ...p, localidade: '' }));
                } else {
                  definirOutraLocalidade(false);
                  definirLocalidadeCustom('');
                  definirForm((p) => ({ ...p, localidade: v }));
                }
              }}
              placeholder="Selecione"
              opcoes={[
                ...localidadesDaRegiao.map((loc) => ({
                  valor: loc,
                  rotulo: loc,
                })),
                { valor: OPCAO_OUTRA_LOCALIDADE, rotulo: '+ Outra' },
              ]}
            />
            {outraLocalidade && (
              <Campo
                rotulo="Nova localidade"
                valor={localidadeCustom}
                aoMudar={definirLocalidadeCustom}
                placeholder="Informe a localidade"
              />
            )}
          </div>

          <Selecao
            rotulo="Origem"
            valor={form.origem ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, origem: v }))}
            placeholder="Selecione"
            opcoes={(configClientes?.origens ?? []).map((o) => ({
              valor: o,
              rotulo: o,
            }))}
          />
        </CorpoCartao>
      </Cartao>

      {/* Senha Gov */}
      <Cartao>
        <CabecalhoCartao titulo="Senha Gov" />
        <CorpoCartao className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Campo
            rotulo="Senha"
            tipo="senha"
            valor={form.senhaGovTexto ?? ''}
            aoMudar={(v) => definirForm((p) => ({ ...p, senhaGovTexto: v }))}
            placeholder={modoEdicao ? 'Manter atual ou informar nova' : 'Senha gov.br'}
          />
          <Selecao
            rotulo="Nível gov.br"
            valor={form.senhaGovNivel ?? ''}
            aoMudar={(v) =>
              definirForm((p) => ({
                ...p,
                senhaGovNivel: (v || undefined) as NivelGov | undefined,
              }))
            }
            placeholder="Selecione"
            erro={erros.senhaGovNivel}
            opcoes={[
              { valor: 'ouro', rotulo: 'Ouro' },
              { valor: 'prata', rotulo: 'Prata' },
              { valor: 'bronze', rotulo: 'Bronze' },
              { valor: 'nao_identificado', rotulo: 'Não identificado' },
            ]}
          />
          <Selecao
            rotulo="Situação gov.br"
            valor={form.senhaGovSituacao ?? ''}
            aoMudar={(v) =>
              definirForm((p) => ({
                ...p,
                senhaGovSituacao: (v || undefined) as SituacaoGov | undefined,
              }))
            }
            placeholder="Selecione"
            opcoes={[
              { valor: 'aprovado', rotulo: 'Aprovado' },
              { valor: 'aguardando', rotulo: 'Aguardando' },
              { valor: 'senha_incorreta', rotulo: 'Senha incorreta' },
              { valor: '2fa_ativo', rotulo: '2FA ativo' },
              { valor: 'conta_bronze', rotulo: 'Conta Bronze' },
            ]}
          />
        </CorpoCartao>
      </Cartao>

      {/* Ações */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-borda pt-4">
        <Botao
          variante="secundaria"
          onClick={() =>
            irPara(modoEdicao && clienteId ? `/clientes/${clienteId}` : '/clientes')
          }
        >
          Cancelar
        </Botao>
        {!modoEdicao && (
          <Botao
            variante="secundaria"
            icone="plus"
            carregando={salvando}
            disabled={bloqueadoPorBronze || Boolean(cpfDuplicado)}
            onClick={() => void salvarFormulario(true)}
          >
            Salvar e cadastrar outro
          </Botao>
        )}
        <Botao
          type="submit"
          variante="primaria"
          icone="check"
          carregando={salvando}
          disabled={bloqueadoPorBronze || Boolean(cpfDuplicado)}
        >
          Salvar
        </Botao>
      </div>
    </form>
  );
}
