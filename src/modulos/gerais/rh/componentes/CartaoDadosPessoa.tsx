import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Campo,
  CampoEndereco,
  Cartao,
  CorpoCartao,
  Selecao,
  formatarEnderecoResumo,
  normalizarEmail,
  normalizarPix,
  normalizarRg,
  normalizarTexto,
  useAviso,
  validarCep,
  validarData,
  validarEmail,
  validarNomeCompleto,
  validarRg,
  validarTelefone,
} from '../../../../design-system';
import type { ValorEndereco } from '../../../../design-system';
import { formatarDataBr } from '../../../../design-system/utilitarios/mascaras';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  EstadoCivilEquipe,
  PayloadEditarPessoaEquipe,
  PessoaEquipe,
} from '../../../../nucleo/tipos';
import {
  OPCOES_ESTADO_CIVIL,
  ROTULO_ESTADO_CIVIL,
  calcularAlteracoesPessoa,
  hojeIsoLocal,
} from '../servicos/regrasEquipe';

interface PropriedadesCartaoDadosPessoa {
  pessoa: PessoaEquipe;
  podeEditar: boolean;
  aoSalvar: (dados: PayloadEditarPessoaEquipe) => Promise<PessoaEquipe | null>;
}

function extrairEnderecoPessoa(alvo: PessoaEquipe): ValorEndereco {
  return {
    cep: alvo.cep ?? '',
    logradouro: alvo.logradouro ?? '',
    numero: alvo.numero ?? '',
    complemento: alvo.complemento ?? '',
    bairro: alvo.bairro ?? '',
    cidade: alvo.cidade ?? '',
    uf: alvo.uf ?? '',
  };
}

export function CartaoDadosPessoa({
  pessoa,
  podeEditar,
  aoSalvar,
}: PropriedadesCartaoDadosPessoa) {
  const { notificar } = useAviso();

  const [editando, definirEditando] = useState(false);
  const [nome, definirNome] = useState(pessoa.nome);
  const [telefone, definirTelefone] = useState(pessoa.telefone ?? '');
  const [email, definirEmail] = useState(pessoa.email ?? '');
  const [rg, definirRg] = useState(pessoa.rg ?? '');
  const [nascimento, definirNascimento] = useState(
    (pessoa.nascimento ?? '').slice(0, 10),
  );
  const [estadoCivil, definirEstadoCivil] = useState<EstadoCivilEquipe | ''>(
    pessoa.estadoCivil ?? '',
  );
  const [chavePix, definirChavePix] = useState(pessoa.chavePix ?? '');
  const [endereco, definirEndereco] = useState<ValorEndereco>(() =>
    extrairEnderecoPessoa(pessoa),
  );
  const [observacoes, definirObservacoes] = useState(pessoa.observacoes ?? '');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  const hojeIso = hojeIsoLocal();

  function sincronizarComPessoa(alvo: PessoaEquipe) {
    definirNome(alvo.nome);
    definirTelefone(alvo.telefone ?? '');
    definirEmail(alvo.email ?? '');
    definirRg(alvo.rg ?? '');
    definirNascimento((alvo.nascimento ?? '').slice(0, 10));
    definirEstadoCivil(alvo.estadoCivil ?? '');
    definirChavePix(alvo.chavePix ?? '');
    definirEndereco(extrairEnderecoPessoa(alvo));
    definirObservacoes(alvo.observacoes ?? '');
    definirErros({});
    definirErroGeral(null);
  }

  useEffect(() => {
    sincronizarComPessoa(pessoa);
  }, [pessoa]);

  function limparErro(campo: string) {
    if (!erros[campo]) return;
    definirErros((atual) => ({ ...atual, [campo]: '' }));
  }

  function atualizarEndereco(proximo: ValorEndereco) {
    definirEndereco(proximo);
    const chaves: Array<keyof ValorEndereco> = [
      'cep',
      'logradouro',
      'numero',
      'complemento',
      'bairro',
      'cidade',
      'uf',
    ];
    for (const chave of chaves) {
      if (proximo[chave] !== endereco[chave]) {
        limparErro(chave);
      }
    }
  }

  function cancelar() {
    sincronizarComPessoa(pessoa);
    definirEditando(false);
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    const nomeLimpo = normalizarTexto(nome);
    const emailLimpo = normalizarEmail(email);
    const rgLimpo = normalizarRg(rg);
    const pixLimpo = normalizarPix(chavePix);
    const obsLimpa = normalizarTexto(observacoes);

    const novosErros: Record<string, string> = {};
    if (!nomeLimpo) {
      novosErros.nome = 'Informe o nome completo.';
    } else {
      const erroNome = validarNomeCompleto(nomeLimpo);
      if (erroNome) novosErros.nome = erroNome;
    }

    const erroTel = validarTelefone(telefone);
    if (erroTel) novosErros.telefone = erroTel;

    const erroEmail = validarEmail(emailLimpo);
    if (erroEmail) novosErros.email = erroEmail;

    const erroRg = validarRg(rgLimpo);
    if (erroRg) novosErros.rg = erroRg;

    const erroData = validarData(nascimento, 'Data de nascimento');
    if (erroData) novosErros.nascimento = erroData;

    const erroCep = validarCep(endereco.cep);
    if (erroCep) novosErros.cep = erroCep;

    if (Object.keys(novosErros).length > 0) {
      definirErros(novosErros);
      return;
    }

    const alteracoes = calcularAlteracoesPessoa(
      {
        nome: nomeLimpo,
        telefone,
        email: emailLimpo,
        rg: rgLimpo,
        nascimento,
        estado_civil: estadoCivil,
        cep: endereco.cep,
        logradouro: normalizarTexto(endereco.logradouro),
        numero: normalizarTexto(endereco.numero),
        complemento: normalizarTexto(endereco.complemento),
        bairro: normalizarTexto(endereco.bairro),
        cidade: normalizarTexto(endereco.cidade),
        uf: endereco.uf,
        chave_pix: pixLimpo,
        observacoes: obsLimpa,
      },
      pessoa,
    );
    if (Object.keys(alteracoes).length === 0) {
      definirEditando(false);
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      await aoSalvar(alteracoes);
      notificar({ tom: 'sucesso', titulo: 'Dados pessoais atualizados' });
      definirEditando(false);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível salvar os dados.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  const resumoEndereco = formatarEnderecoResumo(extrairEnderecoPessoa(pessoa));

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Dados pessoais"
        acoes={
          podeEditar && !editando ? (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="edit"
              onClick={() => definirEditando(true)}
            >
              Editar
            </Botao>
          ) : undefined
        }
      />
      <CorpoCartao>
        {editando ? (
          <form
            onSubmit={(e) => void submeter(e)}
            noValidate
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Campo
                  rotulo="Nome completo"
                  tipo="nome"
                  obrigatorio
                  valor={nome}
                  aoMudar={(v) => {
                    definirNome(v);
                    limparErro('nome');
                  }}
                  erro={erros.nome}
                />
              </div>

              <Campo rotulo="CPF" tipo="cpf" valor={pessoa.cpf} disabled />

              <Campo
                rotulo="RG"
                tipo="rg"
                valor={rg}
                aoMudar={(v) => {
                  definirRg(v);
                  limparErro('rg');
                }}
                erro={erros.rg}
              />

              <Campo
                rotulo="Telefone"
                tipo="telefone"
                valor={telefone}
                aoMudar={(v) => {
                  definirTelefone(v);
                  limparErro('telefone');
                }}
                erro={erros.telefone}
              />

              <Campo
                rotulo="E-mail"
                tipo="email"
                valor={email}
                aoMudar={(v) => {
                  definirEmail(v);
                  limparErro('email');
                }}
                erro={erros.email}
                placeholder="nome@escritorio.com.br"
              />

              <Campo
                rotulo="Data de nascimento"
                tipo="data"
                max={hojeIso}
                valor={nascimento}
                aoMudar={(v) => {
                  definirNascimento(v);
                  limparErro('nascimento');
                }}
                erro={erros.nascimento}
              />

              <Selecao
                rotulo="Estado civil"
                valor={estadoCivil}
                aoMudar={(v) => {
                  definirEstadoCivil((v || '') as EstadoCivilEquipe | '');
                  limparErro('estado_civil');
                }}
                placeholder="Selecionar"
                erro={erros.estado_civil}
                opcoes={OPCOES_ESTADO_CIVIL.map((o) => ({
                  valor: o.valor,
                  rotulo: o.rotulo,
                }))}
              />

              <div className="sm:col-span-2">
                <Campo
                  rotulo="Chave Pix"
                  tipo="pix"
                  valor={chavePix}
                  aoMudar={(v) => {
                    definirChavePix(v);
                    limparErro('chave_pix');
                  }}
                  erro={erros.chave_pix}
                />
              </div>

              <div className="sm:col-span-2">
                <CampoEndereco
                  valor={endereco}
                  aoMudar={atualizarEndereco}
                  erros={{
                    cep: erros.cep,
                    logradouro: erros.logradouro,
                    numero: erros.numero,
                    complemento: erros.complemento,
                    bairro: erros.bairro,
                    cidade: erros.cidade,
                    uf: erros.uf,
                  }}
                  desabilitado={salvando}
                />
              </div>

              <div className="sm:col-span-2">
                <AreaTexto
                  rotulo="Observações"
                  linhas={2}
                  valor={observacoes}
                  aoMudar={(v) => {
                    definirObservacoes(v);
                    limparErro('observacoes');
                  }}
                  erro={erros.observacoes}
                />
              </div>
            </div>

            {erroGeral && (
              <p
                role="alert"
                className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
              >
                {erroGeral}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <Botao
                variante="secundaria"
                disabled={salvando}
                onClick={cancelar}
              >
                Cancelar
              </Botao>
              <Botao
                type="submit"
                variante="primaria"
                carregando={salvando}
              >
                Salvar
              </Botao>
            </div>
          </form>
        ) : (
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-texto-suave">Nome</dt>
              <dd className="mt-1 text-sm text-texto">{pessoa.nome}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">CPF</dt>
              <dd className="mt-1 text-sm tabular-nums text-texto">
                {pessoa.cpf || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">RG</dt>
              <dd className="mt-1 text-sm tabular-nums text-texto">
                {pessoa.rg || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">Telefone</dt>
              <dd className="mt-1 text-sm tabular-nums text-texto">
                {pessoa.telefone || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">E-mail</dt>
              <dd className="mt-1 text-sm text-texto break-all">
                {pessoa.email || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">
                Data de nascimento
              </dt>
              <dd className="mt-1 text-sm tabular-nums text-texto">
                {pessoa.nascimento ? formatarDataBr(pessoa.nascimento) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">
                Estado civil
              </dt>
              <dd className="mt-1 text-sm text-texto">
                {pessoa.estadoCivil
                  ? (ROTULO_ESTADO_CIVIL[pessoa.estadoCivil] ??
                    pessoa.estadoCivil)
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-texto-suave">
                Chave Pix
              </dt>
              <dd className="mt-1 text-sm text-texto break-all">
                {pessoa.chavePix || '—'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-texto-suave">Endereço</dt>
              <dd className="mt-1 text-sm text-texto">
                {resumoEndereco || '—'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-texto-suave">
                Observações
              </dt>
              <dd className="mt-1 text-sm text-texto whitespace-pre-line">
                {pessoa.observacoes || '—'}
              </dd>
            </div>
          </dl>
        )}
      </CorpoCartao>
    </Cartao>
  );
}
