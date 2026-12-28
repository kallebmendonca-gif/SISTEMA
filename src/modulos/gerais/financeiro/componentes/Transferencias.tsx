import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  Campo,
  CampoLeitura,
  converterMoedaBrl,
  Filtros,
  formatarDataBr,
  formatarMoedaBrl,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { hojeIso } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, Transferencia } from '../tipos';

export interface PropriedadesTransferencias {
  itens: Transferencia[];
  configuracao: ConfiguracaoFinanceiro;
  podeEditar: boolean;
  aoMudar: () => void;
}

const COLUNAS: ColunaTabela<Transferencia>[] = [
  { id: 'data', cabecalho: 'Data', renderizar: (t) => <span className="tabular-nums">{formatarDataBr(t.data)}</span> },
  { id: 'de', cabecalho: 'De', renderizar: (t) => <span className="text-texto">{t.deRotulo}</span> },
  { id: 'para', cabecalho: 'Para', renderizar: (t) => <span className="text-texto">{t.paraRotulo}</span> },
  {
    id: 'valor',
    cabecalho: 'Valor',
    alinhamento: 'direita',
    renderizar: (t) => <span className="tabular-nums font-medium">{formatarMoedaBrl(t.valor)}</span>,
  },
];

/** o dinheiro que passou de uma conta para outra no mês */
export function Transferencias({ itens, configuracao: cfg, podeEditar, aoMudar }: PropriedadesTransferencias) {
  const [busca, definirBusca] = useState('');
  const [nova, definirNova] = useState(false);
  const [aberta, definirAberta] = useState<Transferencia | null>(null);
  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const achadas = itens.filter((t) => !termo || `${t.deRotulo} ${t.paraRotulo} ${t.observacao}`.toLocaleLowerCase('pt-BR').includes(termo));

  return (
    <div className="space-y-4">
      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Conta ou observação"
        acoes={
          podeEditar && (
            <Botao icone="arrow-left-right" onClick={() => definirNova(true)}>
              Nova transferência
            </Botao>
          )
        }
      />
      <Tabela compacta dados={achadas} colunas={COLUNAS} obterChave={(t) => t.id} aoClicarLinha={definirAberta} vazioTitulo="Nenhuma transferência" />
      <ModalNovaTransferencia aberto={nova} configuracao={cfg} aoFechar={() => definirNova(false)} aoMudar={aoMudar} />
      <ModalTransferencia transferencia={aberta} podeEditar={podeEditar} aoFechar={() => definirAberta(null)} aoMudar={aoMudar} />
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
