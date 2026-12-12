import { useEffect, useMemo, useState } from 'react';
import {
  Botao,
  Filtros,
  Modal,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela, TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_SITUACAO_GOV,
  formatarDataHoraBr,
} from '../servicos/codigosClientes';
import {
  useDetalheCadastroApp,
  useFilaValidacaoApp,
} from '../servicos/useClientes';
import type {
  CadastroApp,
  ResultadoAprovacaoLote,
  SituacaoCadastroApp,
} from '../tipos';
import { PainelAnaliseCadastroApp } from './PainelAnaliseCadastroApp';

const SELO_SITUACAO: Record<
  SituacaoCadastroApp,
  { texto: string; tom: TomSemantico }
> = {
  em_analise: { texto: 'Em análise', tom: 'alerta' },
  aprovado: { texto: 'Aprovado', tom: 'sucesso' },
  devolvido: { texto: 'Devolvido', tom: 'perigo' },
  encerrado: { texto: 'Encerrado', tom: 'neutro' },
};

export function AbaValidacaoApp() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [situacao, definirSituacao] = useState<SituacaoCadastroApp | 'todas'>(
    'em_analise',
  );
  const [regiaoId, definirRegiaoId] = useState('');
  const [enviadoPor, definirEnviadoPor] = useState('');
  const [abertoId, definirAbertoId] = useState<string | null>(null);
  const [selecionados, definirSelecionados] = useState<string[]>([]);
  const [resumoLote, definirResumoLote] =
    useState<ResultadoAprovacaoLote | null>(null);
  const [mapaFuncionarios, definirMapaFuncionarios] = useState<
    Record<string, string>
  >({});

  const {
    cadastros,
    carregando,
    erro,
    processandoId,
    recarregar,
    salvarChecklist,
    aprovar,
    aprovarLote,
    devolver,
    encerrar,
  } = useFilaValidacaoApp({ situacao, regiaoId, enviadoPor });

  const {
    cadastro: detalheCadastro,
    carregando: carregandoDetalhe,
    erro: erroDetalhe,
    recarregar: recarregarDetalhe,
  } = useDetalheCadastroApp(abertoId);

  useEffect(() => {
    if (cadastros.length === 0) return;
    definirMapaFuncionarios((atual) => {
      let mudou = false;
      const proximo = { ...atual };
      for (const c of cadastros) {
        if (c.enviadoPorId && proximo[c.enviadoPorId] !== c.enviadoPorNome) {
          proximo[c.enviadoPorId] = c.enviadoPorNome;
          mudou = true;
        }
      }
      return mudou ? proximo : atual;
    });
  }, [cadastros]);

  useEffect(() => {
    const idsValidos = new Set(
      cadastros.filter((c) => c.situacao === 'em_analise').map((c) => c.id),
    );
    definirSelecionados((atuais) => atuais.filter((id) => idsValidos.has(id)));
  }, [cadastros]);

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  const mapaCadastrosPorId = useMemo(
    () => Object.fromEntries(cadastros.map((c) => [c.id, c])),
    [cadastros],
  );

  const funcionarios = useMemo(
    () =>
      Object.entries(mapaFuncionarios)
        .map(([valor, rotulo]) => ({ valor, rotulo }))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR')),
    [mapaFuncionarios],
  );

  async function executarAprovacaoLote() {
    if (selecionados.length === 0) return;
    try {
      const resultado = await aprovarLote(selecionados);
      definirSelecionados([]);
      definirResumoLote(resultado);
      if (resultado.recusados.length === 0) {
        notificar({
          tom: 'sucesso',
          titulo: `${resultado.aprovados.length} ${resultado.aprovados.length === 1 ? 'cadastro aprovado' : 'cadastros aprovados'}`,
        });
      } else {
        notificar({
          tom: 'alerta',
          titulo: `${resultado.aprovados.length} aprovado(s), ${resultado.recusados.length} recusado(s)`,
        });
      }
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao aprovar em lote',
      });
    }
  }

  const colunas: ColunaTabela<CadastroApp>[] = useMemo(
    () => [
      {
        id: 'nome',
        cabecalho: 'Cliente',
        ordenavel: true,
        valorOrdenacao: (c) => c.nome,
        renderizar: (c) => (
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium text-texto truncate">{c.nome}</span>
              {c.clienteExistenteId && <Selo tom="info">Atualização</Selo>}
            </div>
            <span className="text-xs tabular-nums text-texto-suave">
              {c.cpf}
            </span>
          </div>
        ),
      },
      {
        id: 'versao',
        cabecalho: 'Versão',
        renderizar: (c) => (
          <Selo tom={c.versao > 1 ? 'info' : 'neutro'}>v{c.versao}</Selo>
        ),
      },
      {
        id: 'regiao',
        cabecalho: config.escritorio.rotulos.unidade ?? 'Região',
        renderizar: (c) => (
          <div className="flex flex-col min-w-0">
            <span className="text-sm text-texto truncate">
              {c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId}
            </span>
            {c.localidadeNome && (
              <span className="text-xs text-texto-suave truncate">
                {c.localidadeNome}
              </span>
            )}
          </div>
        ),
      },
      {
        id: 'enviadoPor',
        cabecalho: 'Enviado por',
        renderizar: (c) => c.enviadoPorNome,
      },
      {
        id: 'recebidoEm',
        cabecalho: 'Recebido em',
        ordenavel: true,
        valorOrdenacao: (c) => c.recebidoEm,
        renderizar: (c) => (
          <span className="tabular-nums text-texto-suave whitespace-nowrap">
            {formatarDataHoraBr(c.recebidoEm)}
          </span>
        ),
      },
      {
        id: 'gov',
        cabecalho: 'Gov.br',
        renderizar: (c) => {
          const nivel = ESTILO_NIVEL_GOV[c.govNivel];
          const sit = ESTILO_SITUACAO_GOV[c.govSituacao];
          return (
            <div className="flex flex-col items-start gap-0.5">
              <Selo tom={nivel.tom}>{nivel.rotulo}</Selo>
              <span className="text-xs text-texto-suave whitespace-nowrap">
                {sit.rotulo}
              </span>
            </div>
          );
        },
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (c) => {
          const s = SELO_SITUACAO[c.situacao] ?? SELO_SITUACAO.em_analise;
          return <Selo tom={s.tom}>{s.texto}</Selo>;
        },
      },
    ],
    [config.escritorio.rotulos.unidade, mapaUnidades],
  );

  if (abertoId) {
    return (
      <PainelAnaliseCadastroApp
        cadastro={detalheCadastro}
        carregando={carregandoDetalhe}
        erro={erroDetalhe}
        aoTentarNovamente={recarregarDetalhe}
        processando={processandoId === abertoId}
        aoVoltar={() => definirAbertoId(null)}
        aoSalvarChecklist={(checklist) => salvarChecklist(abertoId, checklist)}
        aoAprovar={(opcoes) => aprovar(abertoId, opcoes)}
        aoDevolver={(texto) => devolver(abertoId, texto)}
        aoEncerrar={(texto) => encerrar(abertoId, texto)}
      />
    );
  }

  const podeSelecionarLote = situacao === 'em_analise';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-texto-suave tabular-nums">
          {cadastros.length}{' '}
          {cadastros.length === 1 ? 'cadastro' : 'cadastros'}
        </span>

        {podeSelecionarLote && selecionados.length > 0 && (
          <Botao
            variante="primaria"
            tamanho="sm"
            icone="check"
            carregando={processandoId === '__lote__'}
            onClick={() => void executarAprovacaoLote()}
          >
            Aprovar selecionados ({selecionados.length})
          </Botao>
        )}
      </div>

      <Filtros
        temFiltroAtivo={Boolean(
          situacao !== 'em_analise' || regiaoId || enviadoPor,
        )}
        aoLimpar={() => {
          definirSituacao('em_analise');
          definirRegiaoId('');
          definirEnviadoPor('');
        }}
        selecoes={[
          {
            id: 'situacao',
            rotulo: 'Situação',
            valor: situacao,
            aoMudar: (v) =>
              definirSituacao((v || 'todas') as SituacaoCadastroApp | 'todas'),
            opcoes: [
              { valor: 'em_analise', rotulo: 'Em análise' },
              { valor: 'devolvido', rotulo: 'Devolvido' },
              { valor: 'aprovado', rotulo: 'Aprovado' },
              { valor: 'encerrado', rotulo: 'Encerrado' },
              { valor: 'todas', rotulo: 'Todas' },
            ],
          },
          {
            id: 'regiao',
            rotulo: `Todas as ${config.escritorio.rotulos.unidades ?? 'regiões'}`,
            valor: regiaoId,
            aoMudar: definirRegiaoId,
            opcoes: config.unidades.map((u) => ({
              valor: u.id,
              rotulo: u.nome,
            })),
          },
          {
            id: 'funcionario',
            rotulo: 'Todos os funcionários',
            valor: enviadoPor,
            aoMudar: definirEnviadoPor,
            opcoes: funcionarios,
          },
        ]}
      />

      <Tabela
        dados={cadastros}
        colunas={colunas}
        obterChave={(c) => c.id}
        selecionavel={podeSelecionarLote}
        selecionados={selecionados}
        aoMudarSelecao={definirSelecionados}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={recarregar}
        aoClicarLinha={(c) => definirAbertoId(c.id)}
        vazioTitulo="Nenhum cadastro na fila"
        compacta
      />

      <Modal
        aberto={resumoLote !== null}
        aoFechar={() => definirResumoLote(null)}
        titulo="Resultado da aprovação em lote"
        tamanho="md"
        rodape={
          <Botao variante="primaria" onClick={() => definirResumoLote(null)}>
            Fechar
          </Botao>
        }
      >
        {resumoLote && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Selo tom="sucesso">
                Aprovados: {resumoLote.aprovados.length}
              </Selo>
              <Selo tom={resumoLote.recusados.length > 0 ? 'perigo' : 'neutro'}>
                Recusados: {resumoLote.recusados.length}
              </Selo>
            </div>

            {resumoLote.aprovados.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-medium text-texto">Aprovados</p>
                <div className="space-y-1.5">
                  {resumoLote.aprovados.map((item) => {
                    const cad = mapaCadastrosPorId[item.id];
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-padrao border border-borda bg-superficie-elevada/40 px-3 py-2"
                      >
                        <span className="truncate text-texto">
                          {cad?.nome ?? item.id}
                        </span>
                        <Botao
                          variante="secundaria"
                          tamanho="sm"
                          icone="arrow-right"
                          onClick={() => {
                            definirResumoLote(null);
                            irPara(`/clientes/${item.clienteId}`);
                          }}
                        >
                          Abrir ficha
                        </Botao>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {resumoLote.recusados.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-medium text-texto">Recusados</p>
                <div className="space-y-1.5">
                  {resumoLote.recusados.map((rec) => {
                    const cad = mapaCadastrosPorId[rec.id];
                    return (
                      <div
                        key={rec.id}
                        className="rounded-padrao border border-perigo/30 bg-perigo-suave/40 px-3 py-2 space-y-0.5"
                      >
                        <p className="font-medium text-texto">
                          {cad?.nome ?? rec.id}
                        </p>
                        <p className="text-xs text-perigo">{rec.mensagem}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
