import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AreaTexto,
  Botao,
  Campo,
  CampoLeitura,
  Modal,
  Selecao,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import {
  formatarDataBr,
  formatarMoedaBrl,
} from '../../../../design-system/utilitarios/mascaras';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  CargoApi,
  EventoFolhaEquipe,
  FolhaEquipe,
  PayloadRegistrarPromocaoEquipe,
  PayloadSalvarFolhaEquipe,
  RegiaoApi,
  RegimeApi,
} from '../../../../nucleo/tipos';
import {
  filtrarCargosParaSelecao,
  filtrarRegimesParaSelecao,
  filtrarRegioesParaSelecao,
  formatarNumeroParaCampoMoeda,
  formatarRotuloMotivoFolha,
  hojeIsoLocal,
  parsearMoedaBrl,
  validarVigenciaPromocao,
} from '../servicos/regrasEquipe';

export interface RascunhoFolha {
  cargoId: string;
  lotacaoId: string;
  regimeId: string;
  admissao: string;
  salario: string;
  bonificacao: string;
  gratificacao: string;
  cargaHoraria: string;
  desligamento: string;
}

export function extrairRascunhoFolha(alvo: FolhaEquipe | null | undefined): RascunhoFolha {
  return {
    cargoId: alvo?.cargoId ?? '',
    lotacaoId: alvo?.lotacaoId ?? '',
    regimeId: alvo?.regimeId ?? '',
    admissao: (alvo?.admissao ?? '').slice(0, 10),
    salario: alvo ? formatarNumeroParaCampoMoeda(alvo.salario) : '',
    bonificacao: formatarNumeroParaCampoMoeda(alvo?.bonificacao ?? 0),
    gratificacao: formatarNumeroParaCampoMoeda(alvo?.gratificacao ?? 0),
    cargaHoraria: alvo?.cargaHoraria ? String(alvo.cargaHoraria) : '',
    desligamento: (alvo?.desligamento ?? '').slice(0, 10),
  };
}

/** confere o rascunho e monta o envio; com erro, devolve só os erros */
export function montarFolha(
  r: RascunhoFolha,
  temFolha: boolean,
): { erros: Record<string, string>; payload: PayloadSalvarFolhaEquipe | null } {
  const erros: Record<string, string> = {};
  if (!r.cargoId) erros.cargo_id = 'Selecione o cargo.';
  if (!r.admissao.trim()) erros.admissao = 'Informe a data de admissão.';
  const salario = parsearMoedaBrl(r.salario);
  if (!r.salario.trim() || salario <= 0) erros.salario = 'Informe o salário.';
  const carga = r.cargaHoraria.trim() ? Number(r.cargaHoraria) : null;
  if (carga !== null && !(Number.isInteger(carga) && carga >= 1 && carga <= 60)) erros.carga_horaria = 'De 1 a 60 horas por semana.';
  if (Object.keys(erros).length > 0) return { erros, payload: null };
  const payload: PayloadSalvarFolhaEquipe = {
    cargo_id: r.cargoId,
    lotacao_id: r.lotacaoId || null,
    regime_id: r.regimeId || null,
    admissao: r.admissao.trim(),
    salario,
    bonificacao: parsearMoedaBrl(r.bonificacao),
    gratificacao: parsearMoedaBrl(r.gratificacao),
    carga_horaria: carga,
  };
  if (temFolha) payload.desligamento = r.desligamento.trim() || null;
  return { erros, payload };
}

type Opcao = { valor: string; rotulo: string };

export interface OpcoesFolha {
  cargo: Opcao[];
  lotacao: Opcao[];
  regime: Opcao[];
}

export function useOpcoesFolha(
  folha: FolhaEquipe | null | undefined,
  cargos: CargoApi[],
  regioes: RegiaoApi[],
  regimes: RegimeApi[],
): OpcoesFolha {
  const cargo = useMemo(() => {
    const lista = filtrarCargosParaSelecao(cargos, folha?.cargoId).map((c) => ({
      valor: c.id,
      rotulo: c.ativo === false ? `${c.nome} — Inativo` : c.nome,
    }));
    if (folha?.cargoId && folha.cargo && !lista.some((o) => o.valor === folha.cargoId)) {
      lista.push({ valor: folha.cargoId, rotulo: `${folha.cargo} — Inativo` });
    }
    return [{ valor: '', rotulo: 'Selecione' }, ...lista];
  }, [cargos, folha?.cargoId, folha?.cargo]);

  const lotacao = useMemo(() => {
    const lista = filtrarRegioesParaSelecao(regioes, folha?.lotacaoId ? [folha.lotacaoId] : []).map((r) => {
      const base = r.codigo ? `${r.nome} (${r.codigo})` : r.nome;
      return { valor: r.id, rotulo: r.ativa === false ? `${base} — Inativa` : base };
    });
    if (folha?.lotacaoId && folha.lotacao && !lista.some((o) => o.valor === folha.lotacaoId)) {
      lista.push({ valor: folha.lotacaoId, rotulo: `${folha.lotacao} — Inativa` });
    }
    return [{ valor: '', rotulo: 'Sede' }, ...lista];
  }, [regioes, folha?.lotacaoId, folha?.lotacao]);

  const regime = useMemo(() => {
    const lista = filtrarRegimesParaSelecao(regimes, folha?.regimeId).map((r) => ({
      valor: r.id,
      rotulo: r.ativo === false ? `${r.nome} — Inativo` : r.nome,
    }));
    if (folha?.regimeId && folha.regime && !lista.some((o) => o.valor === folha.regimeId)) {
      lista.push({ valor: folha.regimeId, rotulo: `${folha.regime} — Inativo` });
    }
    return [{ valor: '', rotulo: 'Nenhum' }, ...lista];
  }, [regimes, folha?.regimeId, folha?.regime]);

  return { cargo, lotacao, regime };
}

/** os dados da folha em leitura (o cargo fica com o acesso) */
export function LeituraFolha({ folha }: { folha: FolhaEquipe }) {
  return (
    <>
      <CampoLeitura rotulo="Lotação" valor={folha.lotacao || 'Sede'} />
      <CampoLeitura rotulo="Regime" valor={folha.regime} />
      <CampoLeitura rotulo="Admissão" valor={formatarDataBr(folha.admissao)} tabular />
      <CampoLeitura rotulo="Salário" valor={formatarMoedaBrl(folha.salario)} tabular destaque />
      <CampoLeitura rotulo="Bonificação" valor={formatarMoedaBrl(folha.bonificacao)} tabular />
      <CampoLeitura rotulo="Gratificação" valor={formatarMoedaBrl(folha.gratificacao)} tabular />
      <CampoLeitura rotulo="Carga horária" valor={folha.cargaHoraria ? `${folha.cargaHoraria} horas semanais` : null} tabular />
      {folha.desligamento && (
        <div>
          <dt className="text-xs font-medium text-texto-suave">Desligamento</dt>
          <dd className="mt-1 text-sm tabular-nums text-perigo">{formatarDataBr(folha.desligamento)}</dd>
        </div>
      )}
    </>
  );
}

/** os campos da folha em edição, sem o cargo */
export function CamposFolha({
  rascunho,
  erros,
  opcoes,
  temFolha,
  desabilitado,
  aoMudar,
}: {
  rascunho: RascunhoFolha;
  erros: Record<string, string>;
  opcoes: OpcoesFolha;
  temFolha: boolean;
  desabilitado?: boolean;
  aoMudar: (campo: keyof RascunhoFolha, valor: string, chaveErro: string) => void;
}) {
  const hojeIso = hojeIsoLocal();
  return (
    <>
      <Selecao
        rotulo="Lotação"
        disabled={desabilitado}
        valor={rascunho.lotacaoId}
        aoMudar={(v) => aoMudar('lotacaoId', v, 'lotacao_id')}
        opcoes={opcoes.lotacao}
        erro={erros.lotacao_id}
      />
      <Selecao
        rotulo="Regime"
        disabled={desabilitado}
        valor={rascunho.regimeId}
        aoMudar={(v) => aoMudar('regimeId', v, 'regime_id')}
        opcoes={opcoes.regime}
        erro={erros.regime_id}
      />
      <Campo
        rotulo="Admissão"
        tipo="data"
        obrigatorio
        max={hojeIso}
        disabled={desabilitado}
        valor={rascunho.admissao}
        aoMudar={(v) => aoMudar('admissao', v, 'admissao')}
        erro={erros.admissao}
      />
      <Campo
        rotulo="Salário"
        tipo="moeda"
        obrigatorio
        disabled={desabilitado}
        valor={rascunho.salario}
        aoMudar={(v) => aoMudar('salario', v, 'salario')}
        erro={erros.salario}
      />
      <Campo
        rotulo="Bonificação"
        tipo="moeda"
        disabled={desabilitado}
        valor={rascunho.bonificacao}
        aoMudar={(v) => aoMudar('bonificacao', v, 'bonificacao')}
        erro={erros.bonificacao}
      />
      <Campo
        rotulo="Gratificação"
        tipo="moeda"
        disabled={desabilitado}
        valor={rascunho.gratificacao}
        aoMudar={(v) => aoMudar('gratificacao', v, 'gratificacao')}
        erro={erros.gratificacao}
      />
      <Campo
        rotulo="Carga horária (horas por semana)"
        tipo="numero"
        disabled={desabilitado}
        valor={rascunho.cargaHoraria}
        aoMudar={(v) => aoMudar('cargaHoraria', v, 'carga_horaria')}
        erro={erros.carga_horaria}
      />
      {temFolha && (
        <Campo
          rotulo="Desligamento"
          tipo="data"
          min={rascunho.admissao || undefined}
          disabled={desabilitado}
          valor={rascunho.desligamento}
          aoMudar={(v) => aoMudar('desligamento', v, 'desligamento')}
          erro={erros.desligamento}
        />
      )}
    </>
  );
}

const COLUNAS_HISTORICO: ColunaTabela<EventoFolhaEquipe>[] = [
  {
    id: 'vigencia',
    cabecalho: 'Vigência',
    classeCabecalho: 'px-2.5',
    classeCelula: 'px-2.5 whitespace-nowrap tabular-nums text-xs text-texto',
    renderizar: (item) => formatarDataBr(item.vigencia),
  },
  {
    id: 'motivo',
    cabecalho: 'Motivo',
    classeCabecalho: 'px-2.5',
    classeCelula: 'px-2.5 whitespace-nowrap',
    renderizar: (item) => (
      <Selo tom={item.motivo === 'promocao' ? 'sucesso' : 'info'} semIcone>
        {formatarRotuloMotivoFolha(item.motivo)}
      </Selo>
    ),
  },
  {
    id: 'cargo',
    cabecalho: 'Cargo',
    classeCabecalho: 'px-2.5',
    classeCelula: 'px-2.5 text-xs text-texto',
    renderizar: (item) => item.cargo || '—',
  },
  {
    id: 'salario',
    cabecalho: 'Salário',
    classeCabecalho: 'px-2.5',
    classeCelula: 'px-2.5 whitespace-nowrap tabular-nums text-xs font-medium text-texto',
    renderizar: (item) => formatarMoedaBrl(item.salario),
  },
  {
    id: 'regime',
    cabecalho: 'Regime',
    classeCabecalho: 'px-2.5',
    classeCelula: 'px-2.5 text-xs text-texto-suave',
    renderizar: (item) => item.regime || '—',
  },
  {
    id: 'observacao',
    cabecalho: 'Observação',
    classeCabecalho: 'px-2.5',
    classeCelula: 'px-2.5 text-xs text-texto-suave max-w-[200px]',
    renderizar: (item) => (
      <span className="block truncate" title={item.observacao ?? undefined}>
        {item.observacao || '—'}
      </span>
    ),
  },
  {
    id: 'autor',
    cabecalho: 'Autor',
    classeCabecalho: 'px-2.5',
    classeCelula: 'px-2.5 text-xs text-texto-suave whitespace-nowrap',
    renderizar: (item) => item.autor || '—',
  },
];

export function HistoricoFolha({ folha }: { folha: FolhaEquipe }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-texto">Histórico da folha</h3>
      <Tabela
        dados={folha.historico}
        colunas={COLUNAS_HISTORICO}
        obterChave={(item) => item.id}
        vazioTitulo="Sem movimentações"
        compacta
        itensPorPagina={10}
      />
    </div>
  );
}

/** promoção: nova vigência de cargo, salário e regime */
export function ModalPromocao({
  folha,
  opcoes,
  aoFechar,
  aoRegistrar,
}: {
  folha: FolhaEquipe;
  opcoes: OpcoesFolha;
  aoFechar: () => void;
  aoRegistrar: (dados: PayloadRegistrarPromocaoEquipe) => Promise<unknown>;
}) {
  const { notificar } = useAviso();
  const hojeIso = hojeIsoLocal();
  const [vigencia, definirVigencia] = useState(hojeIso);
  const [cargoId, definirCargoId] = useState(folha.cargoId ?? '');
  const [salario, definirSalario] = useState(formatarNumeroParaCampoMoeda(folha.salario));
  const [regimeId, definirRegimeId] = useState(folha.regimeId ?? '');
  const [observacao, definirObservacao] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  function limparErro(campo: string) {
    if (erros[campo]) definirErros((atual) => ({ ...atual, [campo]: '' }));
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);
    const novos: Record<string, string> = {};
    const erroVigencia = validarVigenciaPromocao(vigencia, folha.admissao ?? '', hojeIso);
    if (erroVigencia) novos.vigencia = erroVigencia;
    if (!cargoId) novos.cargo_id = 'Selecione o cargo.';
    const valor = parsearMoedaBrl(salario);
    if (!salario.trim() || valor <= 0) novos.salario = 'Informe o salário.';
    if (Object.keys(novos).length > 0) {
      definirErros(novos);
      return;
    }
    definirSalvando(true);
    definirErros({});
    try {
      await aoRegistrar({
        vigencia: vigencia.trim(),
        cargo_id: cargoId,
        salario: valor,
        regime_id: regimeId || null,
        observacao: observacao.trim() || null,
      });
      notificar({ tom: 'sucesso', titulo: 'Promoção registrada' });
      aoFechar();
    } catch (e) {
      const msg =
        e instanceof ErroApi ? e.mensagem : e instanceof Error ? e.message : 'Não foi possível registrar a promoção.';
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={() => {
        if (!salvando) aoFechar();
      }}
      titulo="Registrar promoção"
      tamanho="md"
      rodape={
        <Botao type="submit" form="form-promocao-equipe" variante="primaria" carregando={salvando}>
          Registrar
        </Botao>
      }
    >
      <form id="form-promocao-equipe" onSubmit={(e) => void submeter(e)} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            rotulo="Vigência"
            tipo="data"
            obrigatorio
            min={(folha.admissao ?? '').slice(0, 10) || undefined}
            max={hojeIso}
            valor={vigencia}
            aoMudar={(v) => {
              definirVigencia(v);
              limparErro('vigencia');
            }}
            erro={erros.vigencia}
          />
          <Campo
            rotulo="Salário"
            tipo="moeda"
            obrigatorio
            valor={salario}
            aoMudar={(v) => {
              definirSalario(v);
              limparErro('salario');
            }}
            erro={erros.salario}
          />
          <div className="sm:col-span-2">
            <Selecao
              rotulo="Cargo"
              obrigatorio
              valor={cargoId}
              aoMudar={(v) => {
                definirCargoId(v);
                limparErro('cargo_id');
              }}
              opcoes={opcoes.cargo}
              erro={erros.cargo_id}
            />
          </div>
          <div className="sm:col-span-2">
            <Selecao
              rotulo="Regime"
              valor={regimeId}
              aoMudar={(v) => {
                definirRegimeId(v);
                limparErro('regime_id');
              }}
              opcoes={opcoes.regime}
              erro={erros.regime_id}
            />
          </div>
          <div className="sm:col-span-2">
            <AreaTexto
              rotulo="Observação"
              linhas={2}
              valor={observacao}
              aoMudar={(v) => {
                definirObservacao(v);
                limparErro('observacao');
              }}
              erro={erros.observacao}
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
      </form>
    </Modal>
  );
}
