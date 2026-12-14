import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Botao,
  Campo,
  Modal,
  Selecao,
  mascararCpf,
  mascararTelefone,
  normalizarTexto,
  useAviso,
  validarCpfCampo,
  validarNomeCompleto,
  validarTelefone,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  servicoAgregadosApi,
  type Agregado,
} from '../servicos/servicoAgregadosApi';

interface PropriedadesModalAgregado {
  aberto: boolean;
  /** sem agregado: novo */
  agregado: Agregado | null;
  aoFechar: () => void;
  aoSalvar: (agregado: Agregado) => void;
  aoExcluir: (id: string) => void;
}

export function ModalAgregado({
  aberto,
  agregado,
  aoFechar,
  aoSalvar,
  aoExcluir,
}: PropriedadesModalAgregado) {
  const { notificar } = useAviso();
  const [nome, definirNome] = useState('');
  const [cpf, definirCpf] = useState('');
  const [telefone, definirTelefone] = useState('');
  const [situacao, definirSituacao] = useState<'ativo' | 'inativo'>('ativo');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);
  const [confirmarExclusao, definirConfirmarExclusao] = useState(false);
  const [excluindo, definirExcluindo] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirNome(agregado?.nome ?? '');
    definirCpf(agregado?.cpf ? mascararCpf(agregado.cpf) : '');
    definirTelefone(agregado?.telefone ? mascararTelefone(agregado.telefone) : '');
    definirSituacao(agregado && !agregado.ativo ? 'inativo' : 'ativo');
    definirErros({});
    definirConfirmarExclusao(false);
  }, [aberto, agregado]);

  async function excluir() {
    if (!agregado) return;
    if (!confirmarExclusao) {
      definirConfirmarExclusao(true);
      return;
    }
    definirExcluindo(true);
    try {
      await servicoAgregadosApi.excluir(agregado.id);
      notificar({ tom: 'sucesso', titulo: 'Indicador excluído' });
      aoExcluir(agregado.id);
    } catch (e) {
      const msg = e instanceof ErroApi ? e.mensagem : e instanceof Error ? e.message : 'Não foi possível excluir.';
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirExcluindo(false);
    }
  }

  function limpar(campo: string) {
    if (erros[campo]) definirErros((e) => ({ ...e, [campo]: '' }));
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    const nomeLimpo = normalizarTexto(nome);
    const novos: Record<string, string> = {};
    const erroNome = nomeLimpo ? validarNomeCompleto(nomeLimpo) : 'Informe o nome completo.';
    if (erroNome) novos.nome = erroNome;
    const erroCpf = validarCpfCampo(cpf);
    if (erroCpf) novos.cpf = erroCpf;
    const erroTel = validarTelefone(telefone);
    if (erroTel) novos.telefone = erroTel;
    if (Object.keys(novos).length > 0) {
      definirErros(novos);
      return;
    }

    const dados = {
      nome: nomeLimpo,
      cpf: cpf.trim() || null,
      telefone: telefone.trim() || null,
      ...(agregado ? { ativo: situacao === 'ativo' } : {}),
    };
    definirSalvando(true);
    try {
      const salvo = agregado
        ? await servicoAgregadosApi.editar(agregado.id, dados)
        : await servicoAgregadosApi.criar(dados);
      notificar({ tom: 'sucesso', titulo: agregado ? 'Indicador salvo' : 'Indicador cadastrado' });
      aoSalvar(salvo);
    } catch (e) {
      const msg = e instanceof ErroApi ? e.mensagem : e instanceof Error ? e.message : 'Não foi possível salvar.';
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={agregado ? 'Editar indicador' : 'Novo indicador'}
      rodape={
        <>
          {agregado?.pode_excluir && (
            <Botao variante="perigo" icone="trash" carregando={excluindo} disabled={salvando} onClick={() => void excluir()}>
              {confirmarExclusao ? 'Confirmar exclusão' : 'Excluir'}
            </Botao>
          )}
          <Botao type="submit" form="form-agregado" variante="primaria" carregando={salvando} disabled={excluindo}>
            {agregado ? 'Salvar' : 'Cadastrar'}
          </Botao>
        </>
      }
    >
      <form id="form-agregado" onSubmit={(e) => void salvar(e)} noValidate className="space-y-4">
        <Campo
          rotulo="Nome completo"
          tipo="nome"
          obrigatorio
          valor={nome}
          aoMudar={(v) => {
            definirNome(v);
            limpar('nome');
          }}
          erro={erros.nome}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            rotulo="CPF"
            tipo="cpf"
            valor={cpf}
            aoMudar={(v) => {
              definirCpf(v);
              limpar('cpf');
            }}
            erro={erros.cpf}
          />
          <Campo
            rotulo="Telefone"
            tipo="telefone"
            valor={telefone}
            aoMudar={(v) => {
              definirTelefone(v);
              limpar('telefone');
            }}
            erro={erros.telefone}
          />
          {agregado && (
            <Selecao
              rotulo="Situação"
              valor={situacao}
              aoMudar={(v) => definirSituacao(v === 'inativo' ? 'inativo' : 'ativo')}
              opcoes={[
                { valor: 'ativo', rotulo: 'Ativo' },
                { valor: 'inativo', rotulo: 'Inativo' },
              ]}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}
