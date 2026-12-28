import { useMemo, useState } from 'react';
import {
  Botao,
  Filtros,
  ModeloLista,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { SePode } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import type { FiltroAcessoEquipe, PessoaEquipe } from '../../../../nucleo/tipos';
import { ModalNovaPessoa } from '../componentes/ModalNovaPessoa';
import {
  ESTILO_SITUACAO_ACESSO,
  OPCOES_FILTRO_ACESSO,
} from '../servicos/regrasEquipe';
import { useEquipe } from '../servicos/useEquipe';

export default function TelaEquipe() {
  const { irPara } = useNavegacao();

  const { config } = useConfiguracao();
  const ativas = config.unidades;

  const [busca, definirBusca] = useState('');
  const [acesso, definirAcesso] = useState<FiltroAcessoEquipe>('todos');
  const [modalNovaAberto, definirModalNovaAberto] = useState(false);

  const { pessoas, carregando, erro, recarregar } = useEquipe({
    busca,
    acesso,
  });

  const colunas: ColunaTabela<PessoaEquipe>[] = useMemo(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        ordenavel: true,
        valorOrdenacao: (p) => p.nome,
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 max-w-[190px]',
        renderizar: (p) => (
          <div className="flex flex-col min-w-0">
            <span className="font-medium text-texto truncate" title={p.nome}>
              {p.nome}
            </span>
            {p.email && (
              <span
                className="text-xs text-texto-suave truncate"
                title={p.email}
              >
                {p.email}
              </span>
            )}
          </div>
        ),
      },
      {
        id: 'cargo',
        cabecalho: 'Cargo',
        ordenavel: true,
        valorOrdenacao: (p) => p.cargo ?? '',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 max-w-[165px]',
        renderizar: (p) => {
          const mostrarParceiro = p.cargoNaFolha === false;
          return (
            <div className="flex flex-col gap-1 min-w-0">
              <span
                className="text-xs text-texto truncate"
                title={p.cargo ?? undefined}
              >
                {p.cargo || '—'}
              </span>
              {mostrarParceiro && (
                <div className="flex flex-wrap items-center gap-1">
                  {mostrarParceiro && (
                    <Selo tom="info">
                      Fora da folha
                    </Selo>
                  )}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: 'cpf',
        cabecalho: 'CPF',
        classeCabecalho: 'px-2',
        classeCelula: 'px-2',
        renderizar: (p) => (
          <span className="text-xs tabular-nums text-texto-suave whitespace-nowrap">
            {p.cpf || '—'}
          </span>
        ),
      },
      {
        id: 'telefone',
        cabecalho: 'Telefone',
        classeCabecalho: 'px-2',
        classeCelula: 'px-2',
        renderizar: (p) => (
          <span className="text-xs tabular-nums text-texto-suave whitespace-nowrap">
            {p.telefone || '—'}
          </span>
        ),
      },
      {
        id: 'regioes',
        cabecalho: 'Regiões',
        classeCabecalho: 'px-2',
        classeCelula: 'px-2 max-w-[150px]',
        renderizar: (p) => {
          if (p.regioes.length === 0) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          const todas = ativas.length > 1 && ativas.every((u) => p.regioes.some((r) => r.id === u.id));
          const rotulo = todas ? 'Todas' : p.regioes.map((r) => r.nome).join(', ');
          const tituloCompleto = p.regioes.map((r) => r.nome).join(', ');
          return (
            <span
              className="block text-xs text-texto truncate"
              title={tituloCompleto}
            >
              {rotulo}
            </span>
          );
        },
      },
      {
        id: 'acesso',
        cabecalho: 'Acesso',
        classeCabecalho: 'px-2',
        classeCelula: 'px-2',
        renderizar: (p) => {
          const estilo =
            ESTILO_SITUACAO_ACESSO[p.situacaoAcesso] ??
            ESTILO_SITUACAO_ACESSO.sem_acesso;
          // o comum a quase todos fica em texto; o selo marca a exceção
          if (p.situacaoAcesso === 'ativo') return <span className="text-xs text-texto">{estilo.rotulo}</span>;
          return (
            <Selo tom={estilo.tom}>
              {estilo.rotulo}
            </Selo>
          );
        },
      },
    ],
    [ativas],
  );

  return (
    <ModeloLista
      titulo="Equipe"
      trilha={['Início', 'Administrativo', 'RH']}
    >
      <div className="space-y-4">
        <Filtros
          acoes={
            <SePode permissao="rh:equipe:editar">
              <Botao variante="primaria" icone="plus" onClick={() => definirModalNovaAberto(true)}>
                Nova pessoa
              </Botao>
            </SePode>
          }
          busca={busca}
          aoMudarBusca={definirBusca}
          placeholderBusca="Nome, e-mail ou CPF"
          temFiltroAtivo={Boolean(acesso !== 'todos' || busca.trim())}
          aoLimpar={() => {
            definirAcesso('todos');
            definirBusca('');
          }}
          selecoes={[
            {
              id: 'filtro-acesso-equipe',
              rotulo: 'Acesso',
              valor: acesso,
              padrao: 'todos',
              aoMudar: (v) =>
                definirAcesso((v || 'todos') as FiltroAcessoEquipe),
              opcoes: OPCOES_FILTRO_ACESSO.map((o) => ({
                valor: o.valor,
                rotulo: o.rotulo,
              })),
            },
          ]}
        />

        <Tabela
          dados={pessoas}
          colunas={colunas}
          obterChave={(p) => p.id}
          carregando={carregando}
          erro={erro}
          aoTentarNovamente={recarregar}
          aoClicarLinha={(p) => irPara(`/rh/equipe/${p.id}`)}
          vazioTitulo="Nenhuma pessoa encontrada"
          compacta
        />
      </div>

      <ModalNovaPessoa
        aberto={modalNovaAberto}
        aoFechar={() => definirModalNovaAberto(false)}
        aoCriar={(pessoaId) => {
          definirModalNovaAberto(false);
          irPara(`/rh/equipe/${pessoaId}`);
        }}
      />
    </ModeloLista>
  );
}
