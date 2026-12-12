import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  CampoEndereco,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  Selecao,
  Selo,
  useAviso,
  validarCep,
  validarCpfCampo,
  validarData,
  validarEmail,
  validarNomeCompleto,
  validarRg,
  validarTelefone,
} from '../../../../design-system';
import type { ValorEndereco } from '../../../../design-system';
import {
  useAcessos,
  useEscopoPermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { SecaoSenhaGovExpress } from '../componentes/SecaoSenhaGovExpress';
import { SeletorLocalidade } from '../componentes/SeletorLocalidade';
import {
  OPCOES_ESCOLARIDADE,
  OPCOES_ESTADO_CIVIL,
  OPCOES_NIVEL_GOV,
  OPCOES_SEXO,
  OPCOES_SITUACAO_GOV,
  formatarDataIsoBr,
} from '../servicos/codigosClientes';
import { validarCpf } from '../servicos/regrasClientes';
import { useAcoesCliente, useFichaCliente } from '../servicos/useClientes';
import type {
  DadosFormularioCliente,
  EscolaridadeCliente,
  EstadoCivilCliente,
  NivelGov,
  ReservaExpressCpf,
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
  obs: '',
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
  expressId: undefined,
  usaSenhaExpress: false,
  senhaExpressAlterada: false,
};

interface CpfDuplicadoInfo {
  id: string;
  nome?: string;
  visivel: boolean;
}

export default function TelaFormularioCliente() {
  const { config } = useConfiguracao();
  const { irPara, voltar, buscaAtual } = useNavegacao();
  const { clienteId } = useParametrosRota<{ clienteId: string }>();
  const { notificar } = useAviso();
  const { regioesApi } = useAcessos();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('clientes:cliente:criar');

  const modoEdicao = Boolean(clienteId);
  const expressIdUrl = useMemo(() => {
    if (modoEdicao) return null;
    const params = new URLSearchParams(buscaAtual);
    return params.get('express')?.trim() || null;
  }, [buscaAtual, modoEdicao]);

  const hojeIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const {
    cliente: clienteExistente,
    carregando: carregandoCliente,
    erro: erroCliente,
    recarregar,
  } = useFichaCliente(clienteId);
  const {
    criarCliente,
    atualizarCliente,
    verificarCpf,
    consultarCep,
    obterExpressResposta,
    revelarSenhaExpress,
  } = useAcoesCliente();

  const [form, definirForm] =
    useState<DadosFormularioCliente>(FORMULARIO_INICIAL);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [cpfDuplicado, definirCpfDuplicado] =
    useState<CpfDuplicadoInfo | null>(null);
  const [reservaExpress, definirReservaExpress] =
    useState<ReservaExpressCpf | null>(null);
  const [carregandoExpress, definirCarregandoExpress] = useState(
    Boolean(expressIdUrl),
  );
  const [erroExpress, definirErroExpress] = useState<string | null>(null);
  const [verificandoCpf, definirVerificandoCpf] = useState(false);
  const [salvando, definirSalvando] = useState(false);

  const unidadesDisponiveis = useMemo(() => {
    const base =
      escopo === 'minhas-unidades' && usuario && usuario.unidades.length > 0
        ? config.unidades.filter((u) => usuario.unidades.includes(u.id))
        : config.unidades;

    if (
      modoEdicao &&
      clienteExistente?.regiaoId &&
      !base.some((u) => u.id === clienteExistente.regiaoId)
    ) {
      const regiaoInativa = regioesApi.find(
        (r) => r.id === clienteExistente.regiaoId,
      );
      if (regiaoInativa) {
        return [
          ...base,
          {
            id: regiaoInativa.id,
            nome: `${regiaoInativa.nome} (Inativa)`,
            sigla: regiaoInativa.codigo,
            ativa: false,
          },
        ];
      }
    }

    return base;
  }, [
    config.unidades,
    escopo,
    usuario,
    modoEdicao,
    clienteExistente?.regiaoId,
    regioesApi,
  ]);

  useEffect(() => {
    if (!expressIdUrl || modoEdicao) {
      definirCarregandoExpress(false);
      definirErroExpress(null);
      return;
    }

    let cancelado = false;
    definirCarregandoExpress(true);
    definirErroExpress(null);

    obterExpressResposta(expressIdUrl)
      .then((resposta) => {
        if (cancelado) return;
        if (!resposta) {
          definirErroExpress('Resposta do Express não encontrada.');
          return;
        }
        const regiaoValida =
          resposta.regiaoId &&
          unidadesDisponiveis.some((u) => u.id === resposta.regiaoId)
            ? resposta.regiaoId
            : unidadesDisponiveis.length === 1
              ? unidadesDisponiveis[0].id
              : '';

        definirReservaExpress({
          expressId: resposta.id,
          nome: resposta.nome,
          telefone: resposta.telefone || undefined,
          obs: resposta.obs ?? null,
          indicadoPorNome: resposta.indicadoPorNome,
          respondidoEm: resposta.respondidoEm,
          reservaAte: resposta.reservaAte ?? null,
          emCadastroNoApp: resposta.emCadastroNoApp,
          temSenha: resposta.temSenha,
          govNivel: resposta.govNivel ?? null,
          govSituacao: resposta.govSituacao ?? null,
        });

        definirForm((atual) => ({
          ...atual,
          nome: resposta.nome,
          cpf: resposta.cpf,
          telefone: resposta.telefone || '',
          obs: resposta.obs ?? '',
          regiaoId: regiaoValida || atual.regiaoId,
          expressId: resposta.id,
          usaSenhaExpress: resposta.temSenha,
          senhaExpressAlterada: false,
          senhaGovTexto: '',
          senhaGovNivel: resposta.govNivel ?? 'nao_identificado',
          senhaGovSituacao: resposta.govSituacao ?? 'aguardando',
        }));
      })
      .catch((e) => {
        if (cancelado) return;
        definirErroExpress(
          e instanceof Error
            ? e.message
            : 'Erro ao carregar resposta do Express',
        );
      })
      .finally(() => {
        if (!cancelado) {
          definirCarregandoExpress(false);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [expressIdUrl, modoEdicao, obterExpressResposta, unidadesDisponiveis]);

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
        obs: clienteExistente.obs ?? '',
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
        expressId: undefined,
        usaSenhaExpress: false,
        senhaExpressAlterada: false,
      });
    } else if (!modoEdicao && !expressIdUrl && unidadesDisponiveis.length === 1) {
      definirForm((atual) =>
        atual.regiaoId
          ? atual
          : { ...atual, regiaoId: unidadesDisponiveis[0].id },
      );
    }
  }, [modoEdicao, expressIdUrl, clienteExistente, unidadesDisponiveis]);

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

  function atualizarEnderecoCompleto(proximo: ValorEndereco) {
    definirForm((atual) => ({
      ...atual,
      endereco: proximo,
    }));
    const chaves: Array<keyof ValorEndereco> = [
      'cep',
      'logradouro',
      'numero',
      'complemento',
      'bairro',
      'cidade',
      'uf',
    ];
    const limpar: string[] = [];
    for (const chave of chaves) {
      if (proximo[chave] !== (form.endereco[chave] ?? '')) {
        limpar.push(chave, `endereco.${chave}`);
      }
    }
    if (limpar.length > 0) limparErro(limpar);
  }

  async function aoSairDoCpf() {
    if (modoEdicao || expressIdUrl) return;
    if (!validarCpf(form.cpf)) return;
    definirVerificandoCpf(true);
    try {
      const resp = await verificarCpf(form.cpf);
      if (resp.cliente) {
        const msg = `Este CPF já é de ${resp.cliente.nome}`;
        definirCpfDuplicado(resp.cliente);
        definirReservaExpress(null);
        definirForm((atual) => ({
          ...atual,
          expressId: undefined,
          usaSenhaExpress: false,
          senhaExpressAlterada: false,
        }));
        definirErros((atual) => ({ ...atual, cpf: msg }));
      } else if (resp.reserva) {
        const reserva = resp.reserva;
        definirCpfDuplicado(null);
        limparErro(['cpf']);
        definirReservaExpress(reserva);
        definirForm((atual) => ({
          ...atual,
          nome: atual.nome.trim() ? atual.nome : reserva.nome,
          telefone: atual.telefone.trim()
            ? atual.telefone
            : (reserva.telefone ?? ''),
          obs: atual.obs?.trim() ? atual.obs : (reserva.obs ?? ''),
          expressId: reserva.expressId,
          usaSenhaExpress: reserva.temSenha,
          senhaExpressAlterada: false,
          senhaGovTexto: reserva.temSenha ? '' : atual.senhaGovTexto,
          senhaGovNivel: reserva.govNivel ?? atual.senhaGovNivel ?? 'nao_identificado',
          senhaGovSituacao:
            reserva.govSituacao ?? atual.senhaGovSituacao ?? 'aguardando',
        }));
      } else {
        definirCpfDuplicado(null);
        definirReservaExpress(null);
        definirForm((atual) =>
          atual.expressId
            ? {
                ...atual,
                expressId: undefined,
                usaSenhaExpress: false,
                senhaExpressAlterada: false,
              }
            : atual,
        );
        limparErro(['cpf']);
      }
    } catch {
      // validação definitiva ocorre também no envio
    } finally {
      definirVerificandoCpf(false);
    }
  }

  function validarAntesEnvio(): boolean {
    if (cpfDuplicado) {
      return false;
    }
    const novosErros: Record<string, string> = {};
    if (!form.nome.trim()) {
      novosErros.nome = 'Informe o nome completo.';
    } else {
      const erroNome = validarNomeCompleto(form.nome);
      if (erroNome) novosErros.nome = erroNome;
    }
    if (!modoEdicao) {
      const erroCpf = !form.cpf.trim()
        ? 'CPF inválido.'
        : validarCpfCampo(form.cpf);
      if (erroCpf) novosErros.cpf = erroCpf;
    }
    const erroRg = validarRg(form.rg ?? '');
    if (erroRg) novosErros.rg = erroRg;
    const erroNasc = validarData(form.nascimento ?? '', 'Data de nascimento');
    if (erroNasc) novosErros.nascimento = erroNasc;
    const erroTel = validarTelefone(form.telefone);
    if (erroTel) novosErros.telefone = erroTel;
    const erroTel2 = validarTelefone(form.telefone2 ?? '');
    if (erroTel2) novosErros.telefone2 = erroTel2;
    const erroEmail = validarEmail(form.email ?? '');
    if (erroEmail) novosErros.email = erroEmail;
    const erroCep = validarCep(form.endereco.cep ?? '');
    if (erroCep) novosErros.cep = erroCep;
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

  if ((modoEdicao && carregandoCliente) || carregandoExpress) {
    return <EstadoCarregando variante="ficha" />;
  }

  if (modoEdicao && erroCliente) {
    return <EstadoErro mensagem={erroCliente} aoTentarNovamente={recarregar} />;
  }

  if (erroExpress) {
    return (
      <EstadoErro
        mensagem={erroExpress}
        aoTentarNovamente={() => irPara('/clientes')}
      />
    );
  }

  const erroLocalidade = erros.localidade_id || erros.localidade_nova;
  const cpfTravado = modoEdicao || Boolean(expressIdUrl);
  const usaSecaoSenhaExpress = Boolean(
    !modoEdicao && form.expressId && form.usaSenhaExpress,
  );
  const govConferidoExpress = Boolean(
    reservaExpress?.govNivel || reservaExpress?.govSituacao,
  );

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
                tipo="nome"
                obrigatorio
                valor={form.nome}
                aoMudar={(v) => atualizarCampo('nome', v)}
                erro={erros.nome}
              />
            </div>

            <div className="space-y-2">
              <Campo
                rotulo="CPF"
                tipo="cpf"
                obrigatorio
                valor={form.cpf}
                aoMudar={(v) => {
                  atualizarCampo('cpf', v);
                  if (cpfDuplicado) definirCpfDuplicado(null);
                  if (reservaExpress && !expressIdUrl) {
                    definirReservaExpress(null);
                    definirForm((atual) => ({
                      ...atual,
                      expressId: undefined,
                      usaSenhaExpress: false,
                      senhaExpressAlterada: false,
                    }));
                  }
                }}
                onBlur={() => void aoSairDoCpf()}
                ajuda={verificandoCpf ? 'Verificando CPF...' : undefined}
                erro={erros.cpf}
                disabled={cpfTravado}
              />

              {reservaExpress && (
                <div
                  role="status"
                  className="flex flex-wrap items-center gap-2 rounded-padrao border border-info/30 bg-info-suave px-3 py-2 text-xs text-info"
                >
                  <span className="font-medium">
                    Indicado por {reservaExpress.indicadoPorNome} em{' '}
                    {formatarDataIsoBr(reservaExpress.respondidoEm)}
                  </span>
                  {reservaExpress.emCadastroNoApp && (
                    <Selo tom="info">Em cadastro no APP</Selo>
                  )}
                </div>
              )}
            </div>

            <Campo
              rotulo="RG"
              tipo="rg"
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

            <div className="md:col-span-2">
              <AreaTexto
                rotulo="Observações"
                linhas={3}
                valor={form.obs ?? ''}
                aoMudar={(v) => atualizarCampo('obs', v)}
                erro={erros.obs}
              />
            </div>
          </div>
        </CorpoCartao>
      </Cartao>

      <Cartao>
        <CabecalhoCartao titulo="Contato e endereço" />
        <CorpoCartao>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Campo
                rotulo="Telefone"
                tipo="telefone"
                valor={form.telefone}
                aoMudar={(v) => atualizarCampo('telefone', v)}
                erro={erros.telefone}
              />

              <Campo
                rotulo="Telefone secundário"
                tipo="telefone"
                valor={form.telefone2 ?? ''}
                aoMudar={(v) => atualizarCampo('telefone2', v)}
                erro={erros.telefone2}
              />

              <Campo
                rotulo="E-mail"
                tipo="email"
                valor={form.email ?? ''}
                aoMudar={(v) => atualizarCampo('email', v)}
                erro={erros.email}
              />
            </div>

            <CampoEndereco
              valor={{
                cep: form.endereco.cep ?? '',
                logradouro: form.endereco.logradouro ?? '',
                numero: form.endereco.numero ?? '',
                complemento: form.endereco.complemento ?? '',
                bairro: form.endereco.bairro ?? '',
                cidade: form.endereco.cidade ?? '',
                uf: form.endereco.uf ?? '',
              }}
              aoMudar={atualizarEnderecoCompleto}
              aoConsultarCep={consultarCep}
              erros={{
                cep: erros.cep || erros['endereco.cep'],
                logradouro: erros.logradouro || erros['endereco.logradouro'],
                numero: erros.numero || erros['endereco.numero'],
                complemento: erros.complemento || erros['endereco.complemento'],
                bairro: erros.bairro || erros['endereco.bairro'],
                cidade: erros.cidade || erros['endereco.cidade'],
                uf: erros.uf || erros['endereco.uf'],
              }}
              desabilitado={salvando}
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

      {!modoEdicao && usaSecaoSenhaExpress && form.expressId && (
        <SecaoSenhaGovExpress
          expressId={form.expressId}
          govConferidoInicial={govConferidoExpress}
          valorEditado={form.senhaGovTexto ?? ''}
          alterada={Boolean(form.senhaExpressAlterada)}
          nivel={form.senhaGovNivel ?? 'nao_identificado'}
          situacao={form.senhaGovSituacao ?? 'aguardando'}
          erroSenha={erros['senha_gov.senha']}
          erroNivel={erros['senha_gov.nivel']}
          erroSituacao={erros['senha_gov.situacao']}
          aoRevelar={revelarSenhaExpress}
          aoAlterarSenha={(nova) => {
            definirForm((atual) => ({
              ...atual,
              senhaGovTexto: nova,
              senhaExpressAlterada: true,
            }));
            limparErro(['senha_gov.senha']);
          }}
          aoAlterarNivel={(nivel) =>
            atualizarCampo('senhaGovNivel', nivel, ['senha_gov.nivel'])
          }
          aoAlterarSituacao={(situacao) =>
            atualizarCampo('senhaGovSituacao', situacao, ['senha_gov.situacao'])
          }
        />
      )}

      {!modoEdicao && !usaSecaoSenhaExpress && (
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
