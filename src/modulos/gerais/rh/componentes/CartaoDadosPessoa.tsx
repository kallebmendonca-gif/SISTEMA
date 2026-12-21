import { useMemo } from 'react';
import {
  AreaTexto,
  Campo,
  CampoEndereco,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  Selecao,
  formatarEnderecoResumo,
  normalizarEmail,
  normalizarRg,
  normalizarTexto,
  useAviso,
  useModoEdicao,
  validarCep,
  validarData,
  validarEmail,
  validarNomeCompleto,
  validarRg,
  validarTelefone,
} from '../../../../design-system';
import type { ValorEndereco } from '../../../../design-system';
import { formatarDataBr, mascararTelefone, somenteDigitos } from '../../../../design-system/utilitarios/mascaras';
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

interface RascunhoDadosPessoa {
  nome: string;
  telefone: string;
  email: string;
  rg: string;
  nascimento: string;
  estadoCivil: EstadoCivilEquipe | '';
  telefone2: string;
  endereco: ValorEndereco;
  observacoes: string;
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

function extrairRascunhoPessoa(alvo: PessoaEquipe): RascunhoDadosPessoa {
  return {
    nome: alvo.nome,
    telefone: alvo.telefone ?? '',
    email: alvo.email ?? '',
    rg: alvo.rg ?? '',
    nascimento: (alvo.nascimento ?? '').slice(0, 10),
    estadoCivil: alvo.estadoCivil ?? '',
    telefone2: alvo.cadastro.telefone2 ? mascararTelefone(alvo.cadastro.telefone2) : '',
    endereco: extrairEnderecoPessoa(alvo),
    observacoes: alvo.observacoes ?? '',
  };
}

export function CartaoDadosPessoa({
  pessoa,
  podeEditar,
  aoSalvar,
}: PropriedadesCartaoDadosPessoa) {
  const { notificar } = useAviso();

  const valorSalvo = useMemo(() => extrairRascunhoPessoa(pessoa), [pessoa]);
  const edicao = useModoEdicao(valorSalvo);
  const hojeIso = hojeIsoLocal();

  function atualizarEndereco(proximo: ValorEndereco) {
    const atual = edicao.rascunho.endereco;
    edicao.atualizarCampo('endereco', proximo);
    const chaves: Array<keyof ValorEndereco> = [
      'cep',
      'logradouro',
      'numero',
      'complemento',
      'bairro',
      'cidade',
      'uf',
    ];
    const alteradas = chaves.filter((chave) => proximo[chave] !== atual[chave]);
    if (alteradas.length > 0) edicao.limparErro(...alteradas);
  }

  async function salvar() {
    const r = edicao.rascunho;
    const nomeLimpo = normalizarTexto(r.nome);
    const emailLimpo = normalizarEmail(r.email);
    const rgLimpo = normalizarRg(r.rg);
    const obsLimpa = normalizarTexto(r.observacoes);

    const novosErros: Record<string, string> = {};
    if (!nomeLimpo) {
      novosErros.nome = 'Informe o nome completo.';
    } else {
      const erroNome = validarNomeCompleto(nomeLimpo);
      if (erroNome) novosErros.nome = erroNome;
    }

    const erroTel = validarTelefone(r.telefone);
    if (erroTel) novosErros.telefone = erroTel;

    if (r.telefone2.trim()) {
      const erroTel2 = validarTelefone(r.telefone2);
      if (erroTel2) novosErros.telefone2 = erroTel2;
    }

    const erroEmail = validarEmail(emailLimpo);
    if (erroEmail) novosErros.email = erroEmail;

    const erroRg = validarRg(rgLimpo);
    if (erroRg) novosErros.rg = erroRg;

    const erroData = validarData(r.nascimento, 'Data de nascimento');
    if (erroData) novosErros.nascimento = erroData;

    const erroCep = validarCep(r.endereco.cep);
    if (erroCep) novosErros.cep = erroCep;

    if (Object.keys(novosErros).length > 0) {
      edicao.definirErros(novosErros);
      return;
    }

    const alteracoes = calcularAlteracoesPessoa(
      {
        nome: nomeLimpo,
        telefone: r.telefone,
        email: emailLimpo,
        rg: rgLimpo,
        nascimento: r.nascimento,
        estado_civil: r.estadoCivil,
        cep: r.endereco.cep,
        logradouro: normalizarTexto(r.endereco.logradouro),
        numero: normalizarTexto(r.endereco.numero),
        complemento: normalizarTexto(r.endereco.complemento),
        bairro: normalizarTexto(r.endereco.bairro),
        cidade: normalizarTexto(r.endereco.cidade),
        uf: r.endereco.uf,
        observacoes: obsLimpa,
      },
      pessoa,
    );
    const tel2 = somenteDigitos(r.telefone2);
    if (tel2 !== (pessoa.cadastro.telefone2 ?? '')) alteracoes.cadastro = { telefone2: tel2 || null };
    if (Object.keys(alteracoes).length === 0) {
      edicao.concluir();
      return;
    }

    await edicao.executarSalvamento(async () => {
      const atualizada = await aoSalvar(alteracoes);
      notificar({ tom: 'sucesso', titulo: 'Dados pessoais atualizados' });
      return atualizada ? extrairRascunhoPessoa(atualizada) : r;
    });
  }

  const resumoEndereco = formatarEnderecoResumo(extrairEnderecoPessoa(pessoa));

  return (
    <CartaoEditavel
      titulo="Dados pessoais"
      podeEditar={podeEditar}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={
        <ListaCamposLeitura colunas={2}>
          <CampoLeitura rotulo="Nome" valor={pessoa.nome} />
          <CampoLeitura rotulo="CPF" valor={pessoa.cpf} tabular />
          <CampoLeitura rotulo="RG" valor={pessoa.rg} tabular />
          <CampoLeitura rotulo="Telefone" valor={pessoa.telefone} tabular />
          <CampoLeitura
            rotulo="Outro telefone"
            valor={pessoa.cadastro.telefone2 ? mascararTelefone(pessoa.cadastro.telefone2) : null}
            tabular
          />
          <CampoLeitura
            rotulo="E-mail"
            valor={pessoa.email}
            className="break-all"
          />
          <CampoLeitura
            rotulo="Data de nascimento"
            valor={pessoa.nascimento ? formatarDataBr(pessoa.nascimento) : null}
            tabular
          />
          <CampoLeitura
            rotulo="Estado civil"
            valor={
              pessoa.estadoCivil
                ? (ROTULO_ESTADO_CIVIL[pessoa.estadoCivil] ??
                  pessoa.estadoCivil)
                : null
            }
          />
          <CampoLeitura
            rotulo="Endereço"
            valor={resumoEndereco}
            className="sm:col-span-2"
          />
          <CampoLeitura
            rotulo="Observações"
            valor={pessoa.observacoes}
            preLinha
            className="sm:col-span-2"
          />
        </ListaCamposLeitura>
      }
      edicao={
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Campo
              rotulo="Nome completo"
              tipo="nome"
              obrigatorio
              valor={edicao.rascunho.nome}
              aoMudar={(v) => edicao.atualizarCampo('nome', v)}
              erro={edicao.erros.nome}
            />
          </div>

          <Campo rotulo="CPF" tipo="cpf" valor={pessoa.cpf} disabled />

          <Campo
            rotulo="RG"
            tipo="rg"
            valor={edicao.rascunho.rg}
            aoMudar={(v) => edicao.atualizarCampo('rg', v)}
            erro={edicao.erros.rg}
          />

          <Campo
            rotulo="Telefone"
            tipo="telefone"
            valor={edicao.rascunho.telefone}
            aoMudar={(v) => edicao.atualizarCampo('telefone', v)}
            erro={edicao.erros.telefone}
          />

          <Campo
            rotulo="Outro telefone"
            tipo="telefone"
            valor={edicao.rascunho.telefone2}
            aoMudar={(v) => {
              edicao.atualizarCampo('telefone2', v);
              edicao.limparErro('telefone2');
            }}
            erro={edicao.erros.telefone2}
          />

          <Campo
            rotulo="E-mail"
            tipo="email"
            valor={edicao.rascunho.email}
            aoMudar={(v) => edicao.atualizarCampo('email', v)}
            erro={edicao.erros.email}
            placeholder="nome@escritorio.com.br"
          />

          <Campo
            rotulo="Data de nascimento"
            tipo="data"
            max={hojeIso}
            valor={edicao.rascunho.nascimento}
            aoMudar={(v) => edicao.atualizarCampo('nascimento', v)}
            erro={edicao.erros.nascimento}
          />

          <Selecao
            rotulo="Estado civil"
            valor={edicao.rascunho.estadoCivil}
            aoMudar={(v) => {
              edicao.atualizarCampo(
                'estadoCivil',
                (v || '') as EstadoCivilEquipe | '',
              );
              edicao.limparErro('estado_civil');
            }}
            placeholder="Selecionar"
            erro={edicao.erros.estado_civil}
            opcoes={OPCOES_ESTADO_CIVIL.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            }))}
          />

          <div className="sm:col-span-2">
            <CampoEndereco
              valor={edicao.rascunho.endereco}
              aoMudar={atualizarEndereco}
              erros={{
                cep: edicao.erros.cep,
                logradouro: edicao.erros.logradouro,
                numero: edicao.erros.numero,
                complemento: edicao.erros.complemento,
                bairro: edicao.erros.bairro,
                cidade: edicao.erros.cidade,
                uf: edicao.erros.uf,
              }}
              desabilitado={edicao.salvando}
            />
          </div>

          <div className="sm:col-span-2">
            <AreaTexto
              rotulo="Observações"
              linhas={2}
              valor={edicao.rascunho.observacoes}
              aoMudar={(v) => edicao.atualizarCampo('observacoes', v)}
              erro={edicao.erros.observacoes}
            />
          </div>
        </div>
      }
    />
  );
}
