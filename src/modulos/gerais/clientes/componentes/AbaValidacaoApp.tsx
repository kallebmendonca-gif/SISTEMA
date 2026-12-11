import { useMemo, useState } from 'react';
import {
  Botao,
  Filtros,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela, TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { checklistCompleto } from '../servicos/regrasClientes';
import { useFilaValidacaoApp } from '../servicos/useClientes';
import type {
  CadastroApp,
  SituacaoCadastroApp,
  SituacaoGov,
} from '../tipos';
import { PainelAnaliseCadastroApp } from './PainelAnaliseCadastroApp';

const SELO_GOV: Record<SituacaoGov, { rotulo: string; tom: TomSemantico }> = {
  aprovado: { rotulo: 'Aprovado', tom: 'sucesso' },
  aguardando: { rotulo: 'Aguardando', tom: 'alerta' },
  senha_incorreta: { rotulo: 'Senha incorreta', tom: 'perigo' },
  '2fa_ativo': { rotulo: '2FA ativo', tom: 'alerta' },
  conta_bronze: { rotulo: 'Conta Bronze', tom: 'perigo' },
};

const SELO_SITUACAO: Record<
  SituacaoCadastroApp,
  { rotulo: string; tom: TomSemantico }
> = {
  em_analise: { rotulo: 'Em análise', tom: 'info' },
  aprovado: { rotulo: 'Aprovado', tom: 'sucesso' },
  devolvido: { rotulo: 'Devolvido', tom: 'alerta' },
  encerrado: { rotulo: 'Encerrado', tom: 'neutro' },
};

function formatarRecebido(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

export function AbaValidacaoApp() {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();

  const [situacao, definirSituacao] = useState<'' | SituacaoCadastroApp>(
    'em_analise',
  );
  const [regiaoId, definirRegiaoId] = useState('');
  const [funcionarioId, definirFuncionarioId] = useState('');
  const [selecionados, definirSelecionados] = useState<string[]>([]);
  const [abertoId, definirAbertoId] = useState<string | null>(null);

  const {
    cadastros,
    carregando,
    erro,
    processandoId,
    recarregar,
    atualizarChecklist,
    aprovar,
    aprovarEmLote,
    devolver,
    encerrar,
    reenviar,
    obterClienteExistente,
  } = useFilaValidacaoApp({ situacao, regiaoId, funcionarioId });

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  const funcionariosOpcoes = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of cadastros) {
      mapa.set(c.funcionarioId, c.funcionarioNome);
    }
    return Array.from(mapa.entries()).map(([valor, rotulo]) => ({
      valor,
      rotulo,
    }));
  }, [cadastros]);

  const cadastroAberto = useMemo(
    () => cadastros.find((c) => c.id === abertoId) ?? null,
    [cadastros, abertoId],
  );

  const selecionadosObjetos = useMemo(
    () => cadastros.filter((c) => selecionados.includes(c.id)),
    [cadastros, selecionados],
  );

  const podeAprovarLote =
    selecionadosObjetos.length > 0 &&
    selecionadosObjetos.every(
      (c) => c.situacao === 'em_analise' && checklistCompleto(c.checklist),
    );

  async function lidarAprovarLote() {
    try {
      const res = await aprovarEmLote(selecionados);
      definirSelecionados([]);
      notificar({
        tom: 'sucesso',
        titulo: `${res.aprovados} ${res.aprovados === 1 ? 'cadastro aprovado' : 'cadastros aprovados'}`,
      });
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro na aprovação em lote',
      });
    }
  }

  const colunas: ColunaTabela<CadastroApp>[] = useMemo(
    () => [
      {
        id: 'recebidoEm',
        cabecalho: 'Recebido',
        ordenavel: true,
        valorOrdenacao: (c) => c.recebidoEm,
        renderizar: (c) => (
          <span className="tabular-nums whitespace-nowrap text-texto-suave">
            {formatarRecebido(c.recebidoEm)}
          </span>
        ),
      },
      {
        id: 'nome',
        cabecalho: 'Cliente',
        ordenavel: true,
        valorOrdenacao: (c) => c.dados.nome ?? '',
        renderizar: (c) => (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-texto">
              {c.dados.nome ?? '—'}
            </span>
            {c.clienteExistenteId && c.situacao === 'em_analise' && (
              <Selo tom="alerta" icone="alert">
                CPF já cadastrado
              </Selo>
            )}
          </div>
        ),
      },
      {
        id: 'cpf',
        cabecalho: 'CPF',
        renderizar: (c) => (
          <span className="tabular-nums whitespace-nowrap text-texto">
            {c.dados.cpf ?? '—'}
          </span>
        ),
      },
      {
        id: 'funcionario',
        cabecalho: 'Funcionário',
        renderizar: (c) => (
          <span className="text-texto-suave">{c.funcionarioNome}</span>
        ),
      },
      {
        id: 'regiao',
        cabecalho: config.escritorio.rotulos.unidade ?? 'Região',
        renderizar: (c) => (
          <span className="text-texto">
            {mapaUnidades[c.regiaoId] ?? c.regiaoId}
          </span>
        ),
      },
      {
        id: 'gov',
        cabecalho: 'Gov.br',
        renderizar: (c) => {
          const sit = c.dados.senhaGov?.situacao ?? 'aguardando';
          return <Selo tom={SELO_GOV[sit].tom}>{SELO_GOV[sit].rotulo}</Selo>;
        },
      },
      {
        id: 'arquivos',
        cabecalho: 'Arquivos',
        renderizar: (c) => {
          const recebidos = c.arquivos.filter(
            (a) => a.situacao === 'recebido',
          ).length;
          const completo = recebidos === c.arquivos.length;
          return (
            <Selo tom={completo ? 'sucesso' : 'perigo'}>
              {recebidos}/{c.arquivos.length}
            </Selo>
          );
        },
      },
      {
        id: 'checklist',
        cabecalho: 'Checklist',
        renderizar: (c) => {
          const ok = c.checklist.filter((i) => i.marcado).length;
          const total = c.checklist.length;
          return (
            <Selo tom={ok === total && total > 0 ? 'sucesso' : 'neutro'}>
              {ok}/{total}
            </Selo>
          );
        },
      },
      {
        id: 'versao',
        cabecalho: 'Envio',
        renderizar: (c) => (
          <Selo tom={c.versao > 1 ? 'marca' : 'neutro'}>
            {c.versao}º envio
          </Selo>
        ),
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (c) => (
          <Selo tom={SELO_SITUACAO[c.situacao].tom}>
            {SELO_SITUACAO[c.situacao].rotulo}
          </Selo>
        ),
      },
    ],
    [config.escritorio.rotulos.unidade, mapaUnidades],
  );

  if (cadastroAberto) {
    return (
      <PainelAnaliseCadastroApp
        cadastro={cadastroAberto}
        processando={processandoId === cadastroAberto.id}
        aoVoltar={() => definirAbertoId(null)}
        aoAtualizarChecklist={atualizarChecklist}
        aoAprovar={async (id) => {
          const res = await aprovar(id);
          notificar({
            tom: 'sucesso',
            titulo: res.atualizado
              ? 'Cadastro existente atualizado'
              : 'Cliente aprovado e cadastrado',
          });
          definirAbertoId(null);
        }}
        aoDevolver={async (id, obs) => {
          await devolver(id, obs);
          notificar({ tom: 'alerta', titulo: 'Cadastro devolvido' });
          definirAbertoId(null);
        }}
        aoEncerrar={async (id, motivo) => {
          await encerrar(id, motivo);
          notificar({ tom: 'info', titulo: 'Cadastro encerrado' });
          definirAbertoId(null);
        }}
        aoReenviar={async (id) => {
          await reenviar(id);
          notificar({ tom: 'info', titulo: 'Reenvio recebido na fila' });
          definirAbertoId(null);
        }}
        obterClienteExistente={obterClienteExistente}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-texto-suave tabular-nums">
          {cadastros.length}{' '}
          {cadastros.length === 1 ? 'cadastro' : 'cadastros'}
        </span>

        {selecionados.length > 0 && (
          <div className="flex items-center gap-2">
            <Botao
              variante="primaria"
              tamanho="sm"
              icone="check"
              carregando={processandoId === 'lote'}
              disabled={!podeAprovarLote}
              onClick={() => void lidarAprovarLote()}
            >
              Aprovar selecionados ({selecionados.length})
            </Botao>
          </div>
        )}
      </div>

      <Filtros
        temFiltroAtivo={Boolean(
          situacao !== 'em_analise' || regiaoId || funcionarioId,
        )}
        aoLimpar={() => {
          definirSituacao('em_analise');
          definirRegiaoId('');
          definirFuncionarioId('');
          definirSelecionados([]);
        }}
        selecoes={[
          {
            id: 'situacao',
            rotulo: 'Todas as situações',
            valor: situacao,
            aoMudar: (v) => {
              definirSituacao(v as '' | SituacaoCadastroApp);
              definirSelecionados([]);
            },
            opcoes: [
              { valor: 'em_analise', rotulo: 'Em análise' },
              { valor: 'aprovado', rotulo: 'Aprovado' },
              { valor: 'devolvido', rotulo: 'Devolvido' },
              { valor: 'encerrado', rotulo: 'Encerrado' },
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
            valor: funcionarioId,
            aoMudar: definirFuncionarioId,
            opcoes: funcionariosOpcoes,
          },
        ]}
      />

      <Tabela
        dados={cadastros}
        colunas={colunas}
        obterChave={(c) => c.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={recarregar}
        selecionavel={situacao === 'em_analise'}
        selecionados={selecionados}
        aoMudarSelecao={definirSelecionados}
        aoClicarLinha={(c) => definirAbertoId(c.id)}
        acoesLinha={(c) => (
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="eye"
            onClick={() => definirAbertoId(c.id)}
          >
            Analisar
          </Botao>
        )}
        vazioTitulo="Nenhum cadastro encontrado"
      />
    </div>
  );
}
