import { useEffect, useMemo, useState } from 'react';
import {
  Filtros,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_SITUACAO_CADASTRO_APP,
  ESTILO_SITUACAO_GOV,
  formatarDataHoraBr,
} from '../servicos/codigosClientes';
import {
  useDetalheCadastroApp,
  useFilaValidacaoApp,
} from '../servicos/useClientes';
import type {
  CadastroApp,
  SituacaoCadastroApp,
} from '../tipos';
import { PainelAnaliseCadastroApp } from './PainelAnaliseCadastroApp';

const ROTULO_ORIGEM_ENTRADA = { app: 'APP', base: 'Base', ficha: 'Novo serviço', closer: 'Closer' } as const;

export function AbaValidacaoApp() {
  const { config } = useConfiguracao();
  const { buscaAtual, irPara } = useNavegacao();

  const cadastroUrl = useMemo(
    () => new URLSearchParams(buscaAtual).get('cadastro'),
    [buscaAtual],
  );

  const [situacao, definirSituacao] = useState<SituacaoCadastroApp | 'todas'>(
    'em_analise',
  );
  const [regiaoId, definirRegiaoId] = useState('');
  const [enviadoPor, definirEnviadoPor] = useState('');
  const [abertoId, definirAbertoId] = useState<string | null>(
    () => cadastroUrl,
  );
  const [mapaFuncionarios, definirMapaFuncionarios] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    if (cadastroUrl) {
      definirAbertoId(cadastroUrl);
    }
  }, [cadastroUrl]);

  const {
    cadastros,
    carregando,
    erro,
    processandoId,
    recarregar,
    aprovar,
    devolver,
    encerrar,
  } = useFilaValidacaoApp({ situacao, regiaoId, enviadoPor });

  const {
    cadastro: detalheCadastro,
    carregando: carregandoDetalhe,
    erro: erroDetalhe,
    recarregar: recarregarDetalhe,
    recarregarSilencioso: recarregarDetalheSilencioso,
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
              {c.origem !== 'app' && <Selo tom="neutro">{ROTULO_ORIGEM_ENTRADA[c.origem]}</Selo>}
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
          const s =
            ESTILO_SITUACAO_CADASTRO_APP[c.situacao] ??
            ESTILO_SITUACAO_CADASTRO_APP.em_analise;
          return <Selo tom={s.tom}>{s.rotulo}</Selo>;
        },
      },
    ],
    [config.escritorio.rotulos.unidade, mapaUnidades],
  );

  function fecharPainel() {
    definirAbertoId(null);
    if (cadastroUrl) {
      irPara('/clientes?aba=validacao', { substituir: true });
    }
  }

  if (abertoId) {
    return (
      <PainelAnaliseCadastroApp
        cadastro={detalheCadastro}
        carregando={carregandoDetalhe}
        erro={erroDetalhe}
        aoTentarNovamente={recarregarDetalhe}
        processando={processandoId === abertoId}
        aoVoltar={fecharPainel}
        aoAprovar={async (opcoes) => {
          const res = await aprovar(abertoId, opcoes);
          await recarregarDetalheSilencioso();
          return res;
        }}
        aoDevolver={async (texto, checklist) => {
          const res = await devolver(abertoId, texto, checklist);
          await recarregarDetalheSilencioso();
          return res;
        }}
        aoEncerrar={async (texto) => {
          const res = await encerrar(abertoId, texto);
          await recarregarDetalheSilencioso();
          return res;
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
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
            padrao: 'em_analise',
            aoMudar: (v) =>
              definirSituacao((v || 'todas') as SituacaoCadastroApp | 'todas'),
            opcoes: [
              { valor: 'em_analise', rotulo: 'Em análise' },
              { valor: 'devolvido', rotulo: 'Devolvidos' },
              { valor: 'aprovado', rotulo: 'Aprovados' },
              { valor: 'encerrado', rotulo: 'Encerrados' },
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
        contagem={false}
        dados={cadastros}
        colunas={colunas}
        obterChave={(c) => c.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={recarregar}
        aoClicarLinha={(c) => definirAbertoId(c.id)}
        vazioTitulo="Nenhum cadastro na fila"
        compacta
      />

    </div>
  );
}
