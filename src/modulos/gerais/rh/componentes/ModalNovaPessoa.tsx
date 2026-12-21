import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AreaTexto,
  Botao,
  Campo,
  CampoEndereco,
  ENDERECO_VAZIO,
  Modal,
  Selecao,
  TituloSecao,
  normalizarEmail,
  normalizarRg,
  normalizarTexto,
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
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { DependenteEquipe, EstadoCivilEquipe } from '../../../../nucleo/tipos';
import { OPCOES_ESTADO_CIVIL } from '../servicos/regrasEquipe';
import { useCriarPessoaEquipe } from '../servicos/useEquipe';
import {
  CamposCadastroGrupo,
  EditorDependentes,
  TITULO_GRUPO,
  cadastroParaEnvio,
  dependentesParaEnvio,
} from './CamposCadastroPessoa';
import type { ValoresCadastro } from './CamposCadastroPessoa';

interface PropriedadesModalNovaPessoa {
  aberto: boolean;
  aoFechar: () => void;
  aoCriar: (pessoaId: string) => void;
}

export function ModalNovaPessoa({
  aberto,
  aoFechar,
  aoCriar,
}: PropriedadesModalNovaPessoa) {
  const { criarPessoa } = useCriarPessoaEquipe();
  const { notificar } = useAviso();

  const [nome, definirNome] = useState('');
  const [cpf, definirCpf] = useState('');
  const [telefone, definirTelefone] = useState('');
  const [email, definirEmail] = useState('');
  const [rg, definirRg] = useState('');
  const [nascimento, definirNascimento] = useState('');
  const [estadoCivil, definirEstadoCivil] = useState<EstadoCivilEquipe | ''>(
    '',
  );
  const [endereco, definirEndereco] = useState<ValorEndereco>(ENDERECO_VAZIO);
  const [cadastro, definirCadastro] = useState<ValoresCadastro>({});
  const [dependentes, definirDependentes] = useState<DependenteEquipe[]>([]);
  const [observacoes, definirObservacoes] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) {
      definirNome('');
      definirCpf('');
      definirTelefone('');
      definirEmail('');
      definirRg('');
      definirNascimento('');
      definirEstadoCivil('');
      definirEndereco(ENDERECO_VAZIO);
      definirCadastro({});
      definirDependentes([]);
      definirObservacoes('');
      definirErros({});
      definirErroGeral(null);
    }
  }, [aberto]);

  function limparErroCampo(campo: string) {
    if (erros[campo]) {
      definirErros((atual) => ({ ...atual, [campo]: '' }));
    }
    if (erroGeral) definirErroGeral(null);
  }

  function mudarCadastro(chave: keyof ValoresCadastro, valor: string) {
    definirCadastro((atual) => ({ ...atual, [chave]: valor }));
    limparErroCampo(chave);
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
        limparErroCampo(chave);
      }
    }
  }

  async function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    const nomeLimpo = normalizarTexto(nome);
    const emailLimpo = normalizarEmail(email);
    const rgLimpo = normalizarRg(rg);
    const obsLimpa = normalizarTexto(observacoes);

    const novosErros: Record<string, string> = {};
    if (!nomeLimpo) {
      novosErros.nome = 'Informe o nome completo.';
    } else {
      const erroNome = validarNomeCompleto(nomeLimpo);
      if (erroNome) novosErros.nome = erroNome;
    }

    if (!cpf.trim()) {
      novosErros.cpf = 'CPF inválido.';
    } else {
      const erroCpf = validarCpfCampo(cpf);
      if (erroCpf) novosErros.cpf = erroCpf;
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

    if (cadastro.telefone2) {
      const erroTel2 = validarTelefone(cadastro.telefone2);
      if (erroTel2) novosErros.telefone2 = erroTel2;
    }
    const tamanhos: Array<[keyof ValoresCadastro, number, string]> = [
      ['titulo_eleitor', 12, 'O título tem 12 dígitos.'],
      ['pis', 11, 'O PIS tem 11 dígitos.'],
    ];
    for (const [k, n, msg] of tamanhos) if (cadastro[k] && cadastro[k]!.length !== n) novosErros[k] = msg;
    dependentes.forEach((d, i) => {
      if (d.nascimento && d.nome.trim().length < 3)
        novosErros[`dependentes.${i}.nome`] = 'Informe o nome.';
    });

    if (Object.keys(novosErros).length > 0) {
      definirErros(novosErros);
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      const { pessoaId } = await criarPessoa({
        nome: nomeLimpo,
        cpf,
        telefone: telefone || undefined,
        email: emailLimpo || undefined,
        rg: rgLimpo || undefined,
        nascimento: nascimento.trim() || undefined,
        estado_civil: estadoCivil || undefined,
        cep: endereco.cep || undefined,
        logradouro: normalizarTexto(endereco.logradouro) || undefined,
        numero: normalizarTexto(endereco.numero) || undefined,
        complemento: normalizarTexto(endereco.complemento) || undefined,
        bairro: normalizarTexto(endereco.bairro) || undefined,
        cidade: normalizarTexto(endereco.cidade) || undefined,
        uf: endereco.uf || undefined,
        observacoes: obsLimpa || undefined,
        cadastro: cadastroParaEnvio(cadastro),
        dependentes: dependentesParaEnvio(dependentes),
      });
      notificar({ tom: 'sucesso', titulo: 'Pessoa cadastrada' });
      aoCriar(pessoaId);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível cadastrar.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Nova pessoa"
      tamanho="lg"
      rodape={
        <>
          <Botao
            variante="secundaria"
            onClick={aoFechar}
            disabled={salvando}
          >
            Cancelar
          </Botao>
          <Botao
            type="submit"
            form="form-nova-pessoa-equipe"
            variante="primaria"
            carregando={salvando}
          >
            Cadastrar
          </Botao>
        </>
      }
    >
      <form
        id="form-nova-pessoa-equipe"
        onSubmit={(e) => void aoSalvar(e)}
        noValidate
        className="max-h-[65vh] space-y-4 overflow-y-auto pr-1"
      >
        <TituloSecao>Dados pessoais</TituloSecao>
        <Campo
          rotulo="Nome completo"
          tipo="nome"
          obrigatorio
          valor={nome}
          aoMudar={(v) => {
            definirNome(v);
            limparErroCampo('nome');
          }}
          erro={erros.nome}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            rotulo="CPF"
            tipo="cpf"
            obrigatorio
            valor={cpf}
            aoMudar={(v) => {
              definirCpf(v);
              limparErroCampo('cpf');
            }}
            erro={erros.cpf}
          />
          <Campo
            rotulo="RG"
            tipo="rg"
            valor={rg}
            aoMudar={(v) => {
              definirRg(v);
              limparErroCampo('rg');
            }}
            erro={erros.rg}
          />
          <Campo
            rotulo="Data de nascimento"
            tipo="data"
            valor={nascimento}
            aoMudar={(v) => {
              definirNascimento(v);
              limparErroCampo('nascimento');
            }}
            erro={erros.nascimento}
          />
          <Selecao
            rotulo="Estado civil"
            valor={estadoCivil}
            aoMudar={(v) => {
              definirEstadoCivil(v as EstadoCivilEquipe | '');
              limparErroCampo('estado_civil');
            }}
            erro={erros.estado_civil}
            opcoes={[
              { valor: '', rotulo: 'Não informado' },
              ...OPCOES_ESTADO_CIVIL.map((o) => ({
                valor: o.valor,
                rotulo: o.rotulo,
              })),
            ]}
          />
        </div>
        <CamposCadastroGrupo
          grupo="origem"
          valores={cadastro}
          erros={erros}
          desabilitado={salvando}
          aoMudar={mudarCadastro}
        />

        <TituloSecao className="pt-2">{TITULO_GRUPO.documentos}</TituloSecao>
        <CamposCadastroGrupo
          grupo="documentos"
          valores={cadastro}
          erros={erros}
          desabilitado={salvando}
          aoMudar={mudarCadastro}
        />

        <TituloSecao className="pt-2">Endereço e contato</TituloSecao>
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            rotulo="Telefone"
            tipo="telefone"
            valor={telefone}
            aoMudar={(v) => {
              definirTelefone(v);
              limparErroCampo('telefone');
            }}
            erro={erros.telefone}
          />
          <Campo
            rotulo="Outro telefone"
            tipo="telefone"
            valor={cadastro.telefone2 ?? ''}
            aoMudar={(v) => mudarCadastro('telefone2', v)}
            erro={erros.telefone2}
          />
          <div className="sm:col-span-2">
            <Campo
              rotulo="E-mail"
              tipo="email"
              valor={email}
              aoMudar={(v) => {
                definirEmail(v);
                limparErroCampo('email');
              }}
              erro={erros.email}
            />
          </div>
        </div>

        <TituloSecao className="pt-2">{TITULO_GRUPO.bancarios}</TituloSecao>
        <CamposCadastroGrupo
          grupo="bancarios"
          valores={cadastro}
          erros={erros}
          desabilitado={salvando}
          aoMudar={mudarCadastro}
        />

        <TituloSecao className="pt-2">Dependentes</TituloSecao>
        <EditorDependentes
          lista={dependentes}
          erros={erros}
          desabilitado={salvando}
          aoMudar={(l) => {
            definirDependentes(l);
            definirErros((atual) =>
              Object.fromEntries(Object.entries(atual).filter(([k]) => !k.startsWith('dependentes'))),
            );
          }}
        />

        <TituloSecao className="pt-2">Observações</TituloSecao>
        <AreaTexto
          aria-label="Observações"
          linhas={2}
          valor={observacoes}
          aoMudar={(v) => {
            definirObservacoes(v);
            limparErroCampo('observacoes');
          }}
          erro={erros.observacoes}
        />

        {erroGeral && (
          <p
            role="alert"
            className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
          >
            {erroGeral}
          </p>
        )}
      </form>
    </Modal>
  );
}
