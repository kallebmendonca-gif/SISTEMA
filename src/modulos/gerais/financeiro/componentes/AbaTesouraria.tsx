import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Campo,
  CampoLeitura,
  Cartao,
  converterMoedaBrl,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  Kpi,
  ListaCamposLeitura,
  Modal,
  NoTopo,
  Selecao,
  Tabela,
  useAviso,
  GradeKpis,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { limitesDoMes, mesAtual, opcoesMeses } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, RespostaTesouraria, Transferencia } from '../tipos';

const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export interface PropriedadesAbaTesouraria {
  configuracao: ConfiguracaoFinanceiro;
  podeEditar: boolean;
}

/** tesouraria: o saldo de cada conta no fim do mês e o dinheiro que passou de uma conta para outra */
export function AbaTesouraria({ configuracao: cfg, podeEditar }: PropriedadesAbaTesouraria) {
  const [mes, definirMes] = useState(mesAtual());
  const [dados, definirDados] = useState<RespostaTesouraria | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [nova, definirNova] = useState(false);
  const [aberta, definirAberta] = useState<Transferencia | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const { de, ate } = limitesDoMes(mes);
      // o mês corrente vai até hoje
      const fim = mes === mesAtual() ? hojeIso() : ate;
      definirDados(await servicoFinanceiroApi.obterTesouraria(de, fim));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [mes]);

  useEffect(() => {
    definirDados(null);
    void carregar();
  }, [carregar]);

  const colunas = useMemo<ColunaTabela<Transferencia>[]>(
    () => [
      { id: 'data', cabecalho: 'Data', renderizar: (t) => <span className="tabular-nums">{formatarDataBr(t.data)}</span> },
      { id: 'de', cabecalho: 'De', renderizar: (t) => <span className="text-texto">{t.deRotulo}</span> },
      { id: 'para', cabecalho: 'Para', renderizar: (t) => <span className="text-texto">{t.paraRotulo}</span> },
      {
        id: 'valor',
        cabecalho: 'Valor',
        alinhamento: 'direita',
        renderizar: (t) => <span className="tabular-nums font-medium">{formatarMoedaBrl(t.valor)}</span>,
      },
    ],
    [],
  );

  // a conta desativada só aparece se ainda tem saldo
  const contas = (dados?.contas ?? []).filter((c) => c.saldo !== 0 || cfg.contas.some((x) => x.id === c.id && x.ativo));
  const total = contas.reduce((s, c) => s + c.saldo, 0) + (dados?.semConta ?? 0);

  return (
    <div className="space-y-4">
      <NoTopo lugar="seletores">
        <Selecao aria-label="Mês" className="w-44" valor={mes} aoMudar={definirMes} opcoes={opcoesMeses()} />
      </NoTopo>

      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !dados ? (
        <EstadoCarregando />
      ) : (
        <>
          <GradeKpis>
            <Kpi rotulo="Saldo total" valor={formatarMoedaBrl(total)} />
            {contas.map((c) => (
              <Kpi key={c.id} rotulo={c.rotulo} valor={formatarMoedaBrl(c.saldo)} />
            ))}
            {dados.semConta !== 0 && <Kpi rotulo="Sem conta" valor={formatarMoedaBrl(dados.semConta)} critico />}
          </GradeKpis>

          <Cartao>
            <CabecalhoCartao
              titulo="Transferências"
              acoes={
                podeEditar && (
                  <Botao icone="arrow-left-right" onClick={() => definirNova(true)}>
                    Nova transferência
                  </Botao>
                )
              }
            />
            <Tabela
              compacta
              dados={dados.itens}
              colunas={colunas}
              obterChave={(t) => t.id}
              aoClicarLinha={definirAberta}
              vazioTitulo="Nenhuma transferência"
            />
          </Cartao>
        </>
      )}

      <ModalNovaTransferencia
        aberto={nova}
        configuracao={cfg}
        aoFechar={() => definirNova(false)}
        aoMudar={() => void carregar()}
      />
      <ModalTransferencia
        transferencia={aberta}
        podeEditar={podeEditar}
        aoFechar={() => definirAberta(null)}
        aoMudar={() => void carregar()}
      />
    </div>
  );
}

function ModalNovaTransferencia({
  aberto,
  configuracao: cfg,
  aoFechar,
  aoMudar,
}: {
  aberto: boolean;
  configuracao: ConfiguracaoFinanceiro;
  aoFechar: () => void;
  aoMudar: () => void;
}) {
  const { notificar } = useAviso();
  const [r, definirR] = useState({ deConta: '', paraConta: '', valor: '', data: hojeIso(), observacao: '' });
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirR({ deConta: '', paraConta: '', valor: '', data: hojeIso(), observacao: '' });
    definirErros({});
  }, [aberto]);

  const mudar = (k: keyof typeof r, v: string) => {
    definirR((x) => ({ ...x, [k]: v }));
    definirErros((e) => ({ ...e, [k]: '' }));
  };
  const opcoes = [{ valor: '', rotulo: '—' }, ...cfg.contas.filter((c) => c.id && c.ativo).map((c) => ({ valor: c.id!, rotulo: c.rotulo }))];

  async function salvar() {
    definirSalvando(true);
    definirErros({});
    try {
      await servicoFinanceiroApi.criarTransferencia({ ...r, valor: converterMoedaBrl(r.valor), observacao: r.observacao.trim() });
      notificar({ tom: 'sucesso', titulo: 'Transferência registrada' });
      aoMudar();
      aoFechar();
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Nova transferência"
      tamanho="md"
      rodape={
        <>
          <Botao variante="secundaria" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao carregando={salvando} onClick={() => void salvar()}>
            Registrar
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Selecao rotulo="De" obrigatorio valor={r.deConta} aoMudar={(v) => mudar('deConta', v)} opcoes={opcoes} erro={erros.deConta} />
          <Selecao rotulo="Para" obrigatorio valor={r.paraConta} aoMudar={(v) => mudar('paraConta', v)} opcoes={opcoes} erro={erros.paraConta} />
          <Campo rotulo="Valor" tipo="moeda" obrigatorio valor={r.valor} aoMudar={(v) => mudar('valor', v)} erro={erros.valor} />
          <Campo rotulo="Data" tipo="data" obrigatorio valor={r.data} aoMudar={(v) => mudar('data', v)} erro={erros.data} />
        </div>
        <AreaTexto
          rotulo="Observação"
          caixa="livre"
          linhas={2}
          maxCaracteres={1000}
          valor={r.observacao}
          aoMudar={(v) => mudar('observacao', v)}
          erro={erros.observacao}
        />
      </div>
    </Modal>
  );
}

function ModalTransferencia({
  transferencia: t,
  podeEditar,
  aoFechar,
  aoMudar,
}: {
  transferencia: Transferencia | null;
  podeEditar: boolean;
  aoFechar: () => void;
  aoMudar: () => void;
}) {
  const { notificar } = useAviso();
  const [excluindo, definirExcluindo] = useState(false);
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => definirExcluindo(false), [t]);

  async function excluir() {
    if (!t) return;
    definirSalvando(true);
    try {
      await servicoFinanceiroApi.excluirTransferencia(t.id);
      notificar({ tom: 'sucesso', titulo: 'Transferência excluída' });
      aoMudar();
      aoFechar();
    } catch (err) {
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao excluir' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={Boolean(t)}
      aoFechar={aoFechar}
      titulo={excluindo ? 'Excluir transferência' : 'Transferência'}
      tamanho="md"
      rodape={
        !podeEditar ? undefined : excluindo ? (
          <>
            <Botao variante="secundaria" onClick={() => definirExcluindo(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" carregando={salvando} onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        ) : (
          <Botao variante="perigo" icone="trash" onClick={() => definirExcluindo(true)}>
            Excluir
          </Botao>
        )
      }
    >
      {t &&
        (excluindo ? (
          <p className="text-sm text-texto">
            {t.deRotulo} → {t.paraRotulo} · {formatarMoedaBrl(t.valor)}
          </p>
        ) : (
          <ListaCamposLeitura colunas={2}>
            <CampoLeitura rotulo="De" valor={t.deRotulo} />
            <CampoLeitura rotulo="Para" valor={t.paraRotulo} />
            <CampoLeitura rotulo="Valor" valor={formatarMoedaBrl(t.valor)} tabular />
            <CampoLeitura rotulo="Data" valor={formatarDataBr(t.data)} tabular />
            <CampoLeitura rotulo="Registrada por" valor={t.autor} />
            <CampoLeitura rotulo="Observação" valor={t.observacao} preLinha className="sm:col-span-2" />
          </ListaCamposLeitura>
        ))}
    </Modal>
  );
}
