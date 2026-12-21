import { useEffect, useRef, useState } from 'react';
import {
  AreaTexto,
  AvisoDestaque,
  Botao,
  CabecalhoCartao,
  Caixa,
  Campo,
  Cartao,
  CorpoCartao,
  cpfValido,
  Selecao,
  soDigitos,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { PRIORIDADE_AGENDADO, PRIORIDADE_NORMAL, rotuloDe } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { useFila } from '../servicos/useFila';
import type { DadosSenha, FilaDoDia, PessoaPeloCpf, SenhaEmitida } from '../tipos';

/** emite a senha; o CPF traz o nome e avisa se há hora marcada hoje */
export function FormularioSenha({ dados, agir }: { dados: FilaDoDia; agir: ReturnType<typeof useFila>['agir'] }) {
  const setores = dados.setores.filter((s) => s.ativo);
  const inicial: DadosSenha = {
    cpf: '',
    nome: '',
    setor: setores.length === 1 ? setores[0].id : '',
    prioridade: PRIORIDADE_NORMAL,
    observacao: '',
    mostrarNome: false,
  };
  const [f, definirF] = useState(inicial);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [pessoa, definirPessoa] = useState<PessoaPeloCpf | null>(null);
  const [emitida, definirEmitida] = useState<SenhaEmitida | null>(null);
  const [enviando, definirEnviando] = useState(false);
  const refCpf = useRef<HTMLInputElement>(null);

  const mudar = <K extends keyof DadosSenha>(k: K, v: DadosSenha[K]) => {
    definirF((a) => ({ ...a, [k]: v }));
    definirErros((e) => ({ ...e, [k]: '' }));
  };

  const cpf = soDigitos(f.cpf);
  useEffect(() => {
    definirPessoa(null);
    if (!cpfValido(cpf)) return;
    let ativo = true;
    servicoAtendimentoApi
      .consultarCpf(cpf)
      .then((p) => {
        if (!ativo) return;
        definirPessoa(p);
        if (p.nome) mudar('nome', p.nome);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [cpf]);

  async function enviar(emitir: () => Promise<SenhaEmitida>) {
    definirEnviando(true);
    let falha: unknown;
    await agir(async () => {
      try {
        definirEmitida(await emitir());
        definirF({ ...inicial, setor: f.setor });
        definirErros({});
        refCpf.current?.focus();
      } catch (e) {
        falha = e;
        // erro de campo aparece no campo
        if (!(e instanceof ErroApi && e.campos && Object.keys(e.campos).length)) throw e;
      }
    });
    if (falha instanceof ErroApi && falha.campos) definirErros(falha.campos);
    definirEnviando(false);
  }

  const marcado = pessoa?.agendamento;
  return (
    <Cartao>
      <CabecalhoCartao titulo="Nova senha" />
      <CorpoCartao>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar(() => servicoAtendimentoApi.emitirSenha(f));
          }}
        >
          {emitida && (
            <div className="rounded-2xl bg-sucesso-suave px-4 py-3" role="status">
              <p className="font-titulo text-3xl font-semibold tabular-nums text-sucesso">{emitida.codigo}</p>
              <p className="text-sm font-medium">{emitida.nome}</p>
            </div>
          )}
          <Campo rotulo="CPF" tipo="cpf" inputRef={refCpf} valor={f.cpf} aoMudar={(v) => mudar('cpf', v)} erro={erros.cpf} />
          {marcado && (
            <AvisoDestaque>
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Agendado às {marcado.hora} · {rotuloDe(dados.setores, marcado.setor)}
                </span>
                <Botao tamanho="sm" icone="user-check" carregando={enviando} onClick={() => void enviar(() => servicoAtendimentoApi.confirmarChegada(marcado.id))}>
                  Confirmar chegada
                </Botao>
              </span>
            </AvisoDestaque>
          )}
          <Campo rotulo="Nome" tipo="nome" obrigatorio maxCaracteres={200} valor={f.nome} aoMudar={(v) => mudar('nome', v)} erro={erros.nome} />
          {setores.length > 1 && (
            <Selecao
              rotulo="Setor"
              obrigatorio
              placeholder="Escolha"
              valor={f.setor}
              aoMudar={(v) => mudar('setor', v)}
              opcoes={setores.map((s) => ({ valor: s.id, rotulo: s.rotulo }))}
              erro={erros.setor}
            />
          )}
          <Selecao
            rotulo="Prioridade"
            valor={f.prioridade}
            aoMudar={(v) => mudar('prioridade', v)}
            opcoes={dados.prioridades.filter((p) => p.ativo && p.id !== PRIORIDADE_AGENDADO).map((p) => ({ valor: p.id, rotulo: p.rotulo }))}
            erro={erros.prioridade}
          />
          <AreaTexto rotulo="Observação" linhas={2} maxCaracteres={500} valor={f.observacao} aoMudar={(v) => mudar('observacao', v)} erro={erros.observacao} />
          <Caixa rotulo="O cliente autoriza mostrar o nome na TV" marcado={f.mostrarNome} aoMudar={(v) => mudar('mostrarNome', v)} />
          <Botao type="submit" className="w-full" icone="plus" carregando={enviando}>
            Emitir senha
          </Botao>
        </form>
      </CorpoCartao>
    </Cartao>
  );
}
