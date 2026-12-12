import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  Selecao,
  useAviso,
} from '../../../../design-system';
import {
  useEscopoPermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { SeletorLocalidade } from '../componentes/SeletorLocalidade';
import {
  OPCOES_ESCOLARIDADE,
  OPCOES_ESTADO_CIVIL,
  OPCOES_NIVEL_GOV,
  OPCOES_SEXO,
  OPCOES_SITUACAO_GOV,
  UFS_BRASIL,
} from '../servicos/codigosClientes';
import {
  formatarCep,
  formatarCpf,
  formatarTelefone,
  validarCpf,
} from '../servicos/regrasClientes';
import { useAcoesCliente, useFichaCliente } from '../servicos/useClientes';
import type {
  DadosFormularioCliente,
  EscolaridadeCliente,
  EstadoCivilCliente,
  NivelGov,
  SexoCliente,
  SituacaoCliente,
  SituacaoGov,
} from '../tipos';

const FORMULARIO_INICIAL: DadosFormularioCliente = {
  nome: '',
  cpf: '',
  rg: '',
  nascimento: '',
  sexo: undefined,
  estadoCivil: undefined,
  naturalidade: '',
  nomeMae: '',
  nomePai: '',
  alfabetizado: false,
  escolaridade: undefined,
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
  regiaoId: '',
  localidadeId: undefined,
  localidadeNova: undefined,
  situacao: 'ativo',
  senhaGovTexto: '',
  senhaGovNivel: 'nao_identificado',
  senhaGovSituacao: 'aguardando',
};

interface CpfDuplicadoInfo {
  id: string;
  nome?: string;
  visivel: boolean;
}

export default function TelaFormularioCliente() {
  const { config } = useConfiguracao();
  const { irPara, voltar } = useNavegacao();
  const { clienteId } = useParametrosRota<{ clienteId: string }>();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('clientes:cliente:criar');

  const modoEdicao = Boolean(clienteId);
  const hojeIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const {
    cliente: clienteExistente,
    carregando: carregandoCliente,
    erro: erroCliente,
    recarregar,
  } = useFichaCliente(clienteId);
  const { criarCliente, atualizarCliente, verificarCpf, consultarCep } =
    useAcoesCliente();

  const [form, definirForm] =
    useState<DadosFormularioCliente>(FORMULARIO_INICIAL);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [cpfDuplicado, definirCpfDuplicado] =
    useState<CpfDuplicadoInfo | null>(null);
  const [verificandoCpf, definirVerificandoCpf] = useState(false);
  const [buscandoCep, definirBuscandoCep] = useState(false);
  const [salvando, definirSalvando] = useState(false);

  const unidadesDisponiveis = useMemo(() => {
    if (
      escopo === 'minhas-unidades' &&
      usuario &&
      usuario.unidades.length > 0
    ) {
      return config.unidades.filter((u) => usuario.unidades.includes(u.id));
    }
    return config.unidades;
  }, [config.unidades, escopo, usuario]);

  useEffect(() => {
    if (modoEdicao && clienteExistente) {
      definirForm({
        nome: clienteExistente.nome,
        cpf: clienteExistente.cpf,
        rg: clienteExistente.rg ?? '',
        nascimento: clienteExistente.nascimento ?? '',
        sexo: clienteExistente.sexo,
        estadoCivil: clienteExistente.estadoCivil,
        naturalidade: clienteExistente.naturalidade ?? '',
        nomeMae: clienteExistente.nomeMae ?? '',
        nomePai: clienteExistente.nomePai ?? '',
        alfabetizado: Boolean(clienteExistente.alfabetizado),
        escolaridade: clienteExistente.escolaridade,
        telefone: clienteExistente.telefone ?? '',
        telefone2: clienteExistente.telefone2 ?? '',
        email: clienteExistente.email ?? '',
        endereco: {
          cep: clienteExistente.endereco?.cep ?? '',
          logradouro: clienteExistente.endereco?.logradouro ?? '',
          numero: clienteExistente.endereco?.numero ?? '',
          complemento: clienteExistente.endereco?.complemento ?? '',
          bairro: clienteExistente.endereco?.bairro ?? '',
          cidade: clienteExistente.endereco?.cidade ?? '',
          uf: clienteExistente.endereco?.uf ?? '',
        },
        regiaoId: clienteExistente.regiaoId,
        localidadeId: clienteExistente.localidadeId,
        localidadeNova: undefined,
        situacao: clienteExistente.situacao,
        senhaGovTexto: '',
        senhaGovNivel: clienteExistente.senhaGov?.nivel ?? 'nao_identificado',
        senhaGovSituacao: clienteExistente.senhaGov?.situacao ?? 'aguardando',
      });
    } else if (!modoEdicao && unidadesDisponiveis.length === 1) {
      definirForm((atual) =>
        atual.regiaoId
          ? atual
          : { ...atual, regiaoId: unidadesDisponiveis[0].id },
      );
    }
  }, [modoEdicao, clienteExistente, unidadesDisponiveis]);

  function limparErro(chaves: string[]) {
    definirErros((atual) => {
      let mudou = false;
      const proximo = { ...atual };
      for (const chave of chaves) {
        if (chave in proximo) {
          delete proximo[chave];
          mudou = true;
        }
      }
      return mudou ? proximo : atual;
    });
  }

  function atualizarCampo<K extends keyof DadosFormularioCliente>(
    campo: K,
    valor: DadosFormularioCliente[K],
    chavesErroApi: string[] = [],
  ) {
    definirForm((atual) => ({ ...atual, [campo]: valor }));
    limparErro([String(campo), ...chavesErroApi]);
  }

  function atualizarEndereco(
    campo: keyof DadosFormularioCliente['endereco'],
    valor: string,
  ) {
    definirForm((atual) => ({
      ...atual,
      endereco: {
        ...atual.endereco,
        [campo]: valor,
      },
    }));
    limparErro([campo, `endereco.${campo}`]);
  }

  async function aoSairDoCpf() {
    if (modoEdicao) return;
    if (!validarCpf(form.cpf)) return;
    definirVerificandoCpf(true);
    try {
      const resp = await verificarCpf(form.cpf);
      if (resp.cliente) {
        const msg = `Este CPF já é de ${resp.cliente.nome}`;
        definirCpfDuplicado(resp.cliente);
        definirErros((atual) => ({ ...atual, cpf: msg }));
      } else {
        definirCpfDuplicado(null);
        limparErro(['cpf']);
      }
    } catch {
      // validação definitiva ocorre também no envio
    } finally {
      definirVerificandoCpf(false);
    }
  }

  async function aoSairDoCep() {
    const cep = form.endereco.cep ?? '';
    if (cep.replace(/\D/g, '').length !== 8) return;
    definirBuscandoCep(true);
    try {
      const resultado = await consultarCep(cep);
      if (resultado) {
        definirForm((atual) => ({
          ...atual,
          endereco: {
            ...atual.endereco,
            cep: resultado.cep,
            logradouro: resultado.logradouro || atual.endereco.logradouro || '',
            bairro: resultado.bairro || atual.endereco.bairro || '',
            cidade: resultado.cidade || atual.endereco.cidade || '',
            uf: resultado.uf || atual.endereco.uf || '',
          },
        }));
      }
    } finally {
      definirBuscandoCep(false);
    }
  }

  function validarAntesEnvio(): boolean {
    if (cpfDuplicado) {
      return false;
    }
    const novosErros: Record<string, string> = {};
    if (!form.nome.trim()) novosErros.nome = 'Obrigatório';
    if (!modoEdicao && !validarCpf(form.cpf)) novosErros.cpf = 'CPF inválido';
    if (!form.regiaoId) novosErros.regiao_id = 'Obrigatório';

    if (Object.keys(novosErros).length > 0) {
      definirErros(novosErros);
      definirErroGeral('Corrija os campos destacados.');
      notificar({ tom: 'alerta', titulo: 'Corrija os campos destacados' });
      return false;
    }
    return true;
  }

  async function salvar(evento?: FormEvent) {
    evento?.preventDefault();
    definirErroGeral(null);
    if (!validarAntesEnvio()) return;

    definirSalvando(true);
    try {
      if (modoEdicao && clienteId) {
        await atualizarCliente(clienteId, form, clienteExistente);
        notificar({ tom: 'sucesso', titulo: 'Cliente atualizado' });
        irPara(`/clientes/${clienteId}`);
      } else {
        const criado = await criarCliente(form);
        notificar({ tom: 'sucesso', titulo: 'Cliente cadastrado' });
        irPara(`/clientes/${criado.clienteId}`);
      }
    } catch (e) {
      if (e instanceof ErroApi) {
        definirErroGeral(e.message);
        if (e.campos) {
          definirErros(e.campos);
        }
        if (e.status === 409) {
          definirCpfDuplicado(
            e.clienteId
              ? { id: e.clienteId, visivel: true }
              : { id: '', visivel: false },
          );
          definirErros((atual) => ({
            ...atual,
            cpf: e.campos?.cpf || e.message || 'CPF já cadastrado',
          }));
        }
        notificar({
          tom: 'perigo',
          titulo: e.message || 'Erro ao salvar',
        });
      } else {
        const msg = e instanceof Error ? e.message : 'Erro ao salvar';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  if (modoEdicao && carregandoCliente) {
    return <EstadoCarregando variante="ficha" />;
  }

  if (modoEdicao && erroCliente) {
    return <EstadoErro mensagem={erroCliente} aoTentarNovamente={recarregar} />;
  }

  const erroLocalidade = erros.localidade_id || erros.localidade_nova;

  return (
    <form noValidate onSubmit={(e) => void salvar(e)} className="space-y-6">
      <CabecalhoPagina
        titulo={modoEdicao ? 'Editar cliente' : 'Cadastrar cliente'}
        trilha={
          modoEdicao
            ? [
                'Início',
                'Clientes',
                clienteExistente?.nome ?? 'Cliente',
                'Editar',
              ]
            : ['Início', 'Clientes', 'Novo']
        }
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" tamanho="sm" onClick={voltar}>
              Cancelar
            </Botao>
            <Botao
              type="submit"
              variante="primaria"
              tamanho="sm"
              carregando={salvando}
              disabled={salvando || Boolean(cpfDuplicado)}
            >
              {modoEdicao ? 'Salvar' : 'Cadastrar'}
            </Botao>
          </div>
        }
      />

      {erroGeral && (
        <div
          role="alert"
          className="rounded-lg border border-perigo/40 bg-perigo-suave/60 px-4 py-3 text-sm font-medium text-perigo"
        >
          {erroGeral}
        </div>
      )}

      {cpfDuplicado && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-alerta/40 bg-alerta-suave px-4 py-3 text-sm"
        >
          <p className="font-medium text-alerta">
            {cpfDuplicado.nome
              ? `Este CPF já é de ${cpfDuplicado.nome}`
              : 'CPF já cadastrado'}
          </p>
          {cpfDuplicado.visivel && cpfDuplicado.id && (
            <Botao
              variante="primaria"
              tamanho="sm"
              icone="arrow-right"
              onClick={() => irPara(`/clientes/${cpfDuplicado.id}`)}
            >
              Abrir ficha
            </Botao>
          )}
        </div>
      )}

      <Cartao>
        <CabecalhoCartao titulo="Dados pessoais" />
        <CorpoCartao>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Campo
                rotulo="Nome completo"
                obrigatorio
                valor={form.nome}
                aoMudar={(v) => atualizarCampo('nome', v)}
                erro={erros.nome}
              />
            </div>

            <Campo
              rotulo="CPF"
              obrigatorio
              valor={form.cpf}
              aoMudar={(v) => {
                atualizarCampo('cpf', formatarCpf(v));
                if (cpfDuplicado) definirCpfDuplicado(null);
              }}
              onBlur={() => void aoSairDoCpf()}
              placeholder="000.000.000-00"
              ajuda={verificandoCpf ? 'Verificando CPF...' : undefined}
              erro={erros.cpf}
              disabled={modoEdicao}
            />

            <Campo
              rotulo="RG"
              valor={form.rg ?? ''}
              aoMudar={(v) => atualizarCampo('rg', v)}
              erro={erros.rg}
            />

            <Campo
              rotulo="Data de nascimento"
              tipo="data"
              max={hojeIso}
              valor={form.nascimento ?? ''}
              aoMudar={(v) => atualizarCampo('nascimento', v)}
              erro={erros.nascimento}
            />

            <Selecao
              rotulo="Sexo"
              valor={form.sexo ?? ''}
              aoMudar={(v) =>
                atualizarCampo(
                  'sexo',
                  (v || undefined) as SexoCliente | undefined,
                )
              }
              placeholder="Selecionar"
              erro={erros.sexo}
              opcoes={OPCOES_SEXO.map((o) => ({
                valor: o.valor,
                rotulo: o.rotulo,
              }))}
            />

            <Selecao
              rotulo="Estado civil"
              valor={form.estadoCivil ?? ''}
              aoMudar={(v) =>
                atualizarCampo(
                  'estadoCivil',
                  (v || undefined) as EstadoCivilCliente | undefined,
                  ['estado_civil'],
                )
              }
              placeholder="Selecionar"
              erro={erros.estado_civil}
              opcoes={OPCOES_ESTADO_CIVIL.map((o) => ({
                valor: o.valor,
                rotulo: o.rotulo,
              }))}
            />

            <Campo
              rotulo="Naturalidade"
              valor={form.naturalidade ?? ''}
              aoMudar={(v) => atualizarCampo('naturalidade', v)}
              erro={erros.naturalidade}
            />

            <Campo
              rotulo="Nome da mãe"
              valor={form.nomeMae ?? ''}
              aoMudar={(v) => atualizarCampo('nomeMae', v, ['nome_mae'])}
              erro={erros.nome_mae}
            />

            <Campo
              rotulo="Nome do pai"
              valor={form.nomePai ?? ''}
              aoMudar={(v) => atualizarCampo('nomePai', v, ['nome_pai'])}
              erro={erros.nome_pai}
            />

            <Selecao
              rotulo="Escolaridade"
              valor={form.escolaridade ?? ''}
              aoMudar={(v) =>
                atualizarCampo(
                  'escolaridade',
                  (v || undefined) as EscolaridadeCliente | undefined,
                )
              }
              placeholder="Selecionar"
              erro={erros.escolaridade}
              opcoes={OPCOES_ESCOLARIDADE.map((o) => ({
                valor: o.valor,
                rotulo: o.rotulo,
              }))}
            />

            <div className="flex items-end pb-2">
              <Caixa
                rotulo="Alfabetizado"
                marcado={form.alfabetizado}
                aoMudar={(v) => atualizarCampo('alfabetizado', v)}
              />
            </div>
          </div>
        </CorpoCartao>
      </Cartao>

      <Cartao>
        <CabecalhoCartao titulo="Contato e endereço" />
        <CorpoCartao>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Campo
              rotulo="Telefone"
              valor={form.telefone}
              aoMudar={(v) => atualizarCampo('telefone', formatarTelefone(v))}
              placeholder="(00) 00000-0000"
              erro={erros.telefone}
            />

            <Campo
              rotulo="Telefone secundário"
              valor={form.telefone2 ?? ''}
              aoMudar={(v) => atualizarCampo('telefone2', formatarTelefone(v))}
              placeholder="(00) 00000-0000"
              erro={erros.telefone2}
            />

            <Campo
              rotulo="E-mail"
              tipo="email"
              valor={form.email ?? ''}
              aoMudar={(v) => atualizarCampo('email', v)}
              erro={erros.email}
            />

            <Campo
              rotulo="CEP"
              valor={form.endereco.cep}
              aoMudar={(v) => atualizarEndereco('cep', formatarCep(v))}
              onBlur={() => void aoSairDoCep()}
              placeholder="00000-000"
              ajuda={buscandoCep ? 'Buscando CEP...' : undefined}
              erro={erros.cep}
            />

            <div className="md:col-span-2 grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="md:col-span-3">
                <Campo
                  rotulo="Logradouro"
                  valor={form.endereco.logradouro}
                  aoMudar={(v) => atualizarEndereco('logradouro', v)}
                  erro={erros.logradouro}
                />
              </div>
              <Campo
                rotulo="Número"
                valor={form.endereco.numero}
                aoMudar={(v) => atualizarEndereco('numero', v)}
                erro={erros.numero}
              />
            </div>

            <Campo
              rotulo="Complemento"
              valor={form.endereco.complemento ?? ''}
              aoMudar={(v) => atualizarEndereco('complemento', v)}
              erro={erros.complemento}
            />

            <Campo
              rotulo="Bairro"
              valor={form.endereco.bairro}
              aoMudar={(v) => atualizarEndereco('bairro', v)}
              erro={erros.bairro}
            />

            <Campo
              rotulo="Cidade"
              valor={form.endereco.cidade}
              aoMudar={(v) => atualizarEndereco('cidade', v)}
              erro={erros.cidade}
            />

            <Selecao
              rotulo="UF"
              valor={form.endereco.uf}
              aoMudar={(v) => atualizarEndereco('uf', v)}
              placeholder="Selecionar"
              erro={erros.uf}
              opcoes={UFS_BRASIL.map((o) => ({
                valor: o.valor,
                rotulo: o.rotulo,
              }))}
            />
          </div>
        </CorpoCartao>
      </Cartao>

      <Cartao>
        <CabecalhoCartao titulo="Vínculo com o escritório" />
        <CorpoCartao>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Selecao
              rotulo={config.escritorio.rotulos.unidade ?? 'Região'}
              obrigatorio
              valor={form.regiaoId}
              aoMudar={(v) => {
                definirForm((atual) => ({
                  ...atual,
                  regiaoId: v,
                  localidadeId: undefined,
                  localidadeNova: undefined,
                }));
                limparErro([
                  'regiaoId',
                  'regiao_id',
                  'localidade_id',
                  'localidade_nova',
                ]);
              }}
              placeholder="Selecionar"
              erro={erros.regiao_id || erros.regiaoId}
              opcoes={unidadesDisponiveis.map((u) => ({
                valor: u.id,
                rotulo: u.nome,
              }))}
            />

            <SeletorLocalidade
              rotulo="Localidade"
              obrigatorio
              regiaoId={form.regiaoId}
              localidadeId={form.localidadeId}
              localidadeNomeInicial={clienteExistente?.localidadeNome}
              localidadeNova={form.localidadeNova}
              aoMudar={({ localidadeId, localidadeNova }) => {
                definirForm((atual) => ({
                  ...atual,
                  localidadeId,
                  localidadeNova,
                }));
                limparErro(['localidade_id', 'localidade_nova']);
              }}
              erro={erroLocalidade}
            />

            {modoEdicao && (
              <Selecao
                rotulo="Situação"
                valor={form.situacao}
                aoMudar={(v) =>
                  atualizarCampo('situacao', v as SituacaoCliente, ['ativo'])
                }
                erro={erros.ativo}
                opcoes={[
                  { valor: 'ativo', rotulo: 'Ativo' },
                  { valor: 'inativo', rotulo: 'Inativo' },
                ]}
              />
            )}
          </div>
        </CorpoCartao>
      </Cartao>

      {!modoEdicao && (
        <Cartao>
          <CabecalhoCartao titulo="Senha Gov" />
          <CorpoCartao>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Campo
                rotulo="Senha"
                obrigatorio
                tipo="senha"
                valor={form.senhaGovTexto ?? ''}
                aoMudar={(v) =>
                  atualizarCampo('senhaGovTexto', v, ['senha_gov.senha'])
                }
                placeholder="Informe a senha gov.br"
                erro={erros['senha_gov.senha']}
              />

              <Selecao
                rotulo="Nível"
                valor={form.senhaGovNivel ?? 'nao_identificado'}
                aoMudar={(v) =>
                  atualizarCampo('senhaGovNivel', v as NivelGov, [
                    'senha_gov.nivel',
                  ])
                }
                erro={erros['senha_gov.nivel']}
                opcoes={OPCOES_NIVEL_GOV.map((o) => ({
                  valor: o.valor,
                  rotulo: o.rotulo,
                }))}
              />

              <Selecao
                rotulo="Situação"
                valor={form.senhaGovSituacao ?? 'aguardando'}
                aoMudar={(v) =>
                  atualizarCampo('senhaGovSituacao', v as SituacaoGov, [
                    'senha_gov.situacao',
                  ])
                }
                erro={erros['senha_gov.situacao']}
                opcoes={OPCOES_SITUACAO_GOV.map((o) => ({
                  valor: o.valor,
                  rotulo: o.rotulo,
                }))}
              />
            </div>
          </CorpoCartao>
        </Cartao>
      )}

      <div className="flex items-center justify-end gap-2">
        <Botao variante="secundaria" onClick={voltar}>
          Cancelar
        </Botao>
        <Botao
          type="submit"
          variante="primaria"
          carregando={salvando}
          disabled={salvando || Boolean(cpfDuplicado)}
        >
          {modoEdicao ? 'Salvar' : 'Cadastrar'}
        </Botao>
      </div>
    </form>
  );
}
