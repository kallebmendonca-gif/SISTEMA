import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  Caixa,
  Campo,
  cpfValido,
  mascararCpf,
  mascararTelefone,
  Modal,
  Selecao,
  soDigitos,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { Agendamento, AgendaPeriodo, DadosAgendamento, ItemConfiguracao } from '../tipos';

export function ModalAgendamento({
  agendamento,
  base,
  dia,
  hora = '',
  setores,
  aoFechar,
  aoSalvar,
}: {
  /** sem ele, é um agendamento novo */
  agendamento?: Agendamento;
  base: string;
  dia: string;
  hora?: string;
  setores: ItemConfiguracao[];
  aoFechar: () => void;
  aoSalvar: (dia: string) => void;
}) {
  const { notificar } = useAviso();
  const ativos = setores.filter((s) => s.ativo || s.id === agendamento?.setor);
  const [f, definirF] = useState<DadosAgendamento>({
    base,
    dia,
    hora: agendamento?.hora ?? hora,
    nome: agendamento?.nome ?? '',
    cpf: agendamento?.cpf ? mascararCpf(agendamento.cpf) : '',
    telefone: agendamento?.telefone ? mascararTelefone(agendamento.telefone) : '',
    setor: agendamento?.setor ?? (ativos.length === 1 ? ativos[0].id : ''),
    observacao: agendamento?.observacao ?? '',
    mostrarNome: agendamento?.mostrarNome ?? false,
  });
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);
  const [horarios, definirHorarios] = useState<AgendaPeriodo['horarios'] | null>(null);

  const mudar = <K extends keyof DadosAgendamento>(k: K, v: DadosAgendamento[K]) => {
    definirF((a) => ({ ...a, [k]: v }));
    definirErros((e) => ({ ...e, [k]: '' }));
  };

  useEffect(() => {
    definirHorarios(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.dia)) return;
    let ativo = true;
    servicoAtendimentoApi
      .obterAgenda(f.dia, base)
      .then((a) => ativo && definirHorarios(a.horarios))
      .catch(() => ativo && definirHorarios([]));
    return () => {
      ativo = false;
    };
  }, [f.dia, base]);

  const cpf = soDigitos(f.cpf);
  useEffect(() => {
    if (agendamento || !cpfValido(cpf)) return;
    let ativo = true;
    servicoAtendimentoApi
      .consultarCpf(cpf, base)
      .then((p) => {
        if (!ativo) return;
        definirF((a) => ({ ...a, nome: p.nome ?? a.nome, telefone: a.telefone || (p.telefone ? mascararTelefone(p.telefone) : '') }));
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [cpf, agendamento, base]);

  // o horário atual do agendamento continua na lista mesmo ocupado por ele
  const mesmoDia = agendamento?.dia === f.dia;
  const livres = (horarios ?? []).filter((h) => h.livres > 0 || (mesmoDia && h.hora === agendamento?.hora)).map((h) => h.hora);
  if (mesmoDia && agendamento && !livres.includes(agendamento.hora)) livres.unshift(agendamento.hora);

  async function salvar() {
    definirSalvando(true);
    try {
      await servicoAtendimentoApi.salvarAgendamento(f, agendamento?.id);
      notificar({ tom: 'sucesso', titulo: agendamento ? 'Agendamento alterado' : 'Agendado' });
      aoSalvar(f.dia);
    } catch (e) {
      if (e instanceof ErroApi && e.campos && Object.keys(e.campos).length) definirErros(e.campos);
      else notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível salvar' });
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={agendamento ? 'Editar agendamento' : 'Novo agendamento'}
      rodape={
        <Botao icone="save" carregando={salvando} onClick={() => void salvar()}>
          {agendamento ? 'Salvar' : 'Agendar'}
        </Botao>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo
          rotulo="Data"
          tipo="data"
          obrigatorio
          valor={f.dia}
          aoMudar={(v) => {
            mudar('dia', v);
            mudar('hora', '');
          }}
          erro={erros.dia}
        />
        <Selecao
          rotulo="Horário"
          obrigatorio
          placeholder={horarios === null ? 'Carregando' : livres.length ? 'Escolha' : 'Nenhum horário livre'}
          disabled={!livres.length}
          valor={livres.includes(f.hora) ? f.hora : ''}
          aoMudar={(v) => mudar('hora', v)}
          opcoes={livres.map((h) => ({ valor: h, rotulo: h }))}
          erro={erros.hora}
        />
        <Campo rotulo="CPF" tipo="cpf" valor={f.cpf} aoMudar={(v) => mudar('cpf', v)} erro={erros.cpf} />
        <Campo rotulo="Telefone" tipo="telefone" valor={f.telefone} aoMudar={(v) => mudar('telefone', v)} erro={erros.telefone} />
        <Campo
          rotulo="Nome"
          tipo="nome"
          obrigatorio
          maxCaracteres={200}
          className="sm:col-span-2"
          valor={f.nome}
          aoMudar={(v) => mudar('nome', v)}
          erro={erros.nome}
        />
        {ativos.length > 1 && (
          <Selecao
            rotulo="Setor"
            obrigatorio
            placeholder="Escolha"
            className="sm:col-span-2"
            valor={f.setor}
            aoMudar={(v) => mudar('setor', v)}
            opcoes={ativos.map((s) => ({ valor: s.id, rotulo: s.rotulo }))}
            erro={erros.setor}
          />
        )}
        <AreaTexto
          rotulo="Observação"
          linhas={2}
          maxCaracteres={500}
          className="sm:col-span-2"
          valor={f.observacao}
          aoMudar={(v) => mudar('observacao', v)}
          erro={erros.observacao}
        />
        <Caixa className="sm:col-span-2" rotulo="O cliente autoriza mostrar o nome na TV" marcado={f.mostrarNome} aoMudar={(v) => mudar('mostrarNome', v)} />
      </div>
    </Modal>
  );
}
