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
          const mostrarFolha = Boolean(p.naFolha);
          const mostrarParceiro = Boolean(p.parceiroTipo && p.parceiroAtivo);
          return (
            <div className="flex flex-col gap-1 min-w-0">
              <span
                className="text-xs text-texto truncate"
                title={p.cargo ?? undefined}
              >
                {p.cargo || '—'}
              </span>
              {(mostrarFolha || mostrarParceiro) && (
                <div className="flex flex-wrap items-center gap-1">
                  {mostrarFolha && (
                    <Selo tom="sucesso" semIcone>
                      Folha
                    </Selo>
                  )}
                  {mostrarParceiro && (
                    <Selo tom="info" semIcone>
                      Parceiro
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
        id: 'perfis',
        cabecalho: 'Perfis',
        classeCabecalho: 'px-2',
        classeCelula: 'px-2 max-w-[130px]',
        renderizar: (p) => {
          if (p.perfis.length === 0) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          const nomes = p.perfis.map((item) => item.nome).join(', ');
          return (
            <span className="block text-xs text-texto truncate" title={nomes}>
              {nomes}
            </span>
          );
        },
      },
      {
        id: 'regioes',
        cabecalho: 'Regiões',
        classeCabecalho: 'px-2',
        classeCelula: 'px-2 max-w-[105px]',
        renderizar: (p) => {
          if (p.regioes.length === 0) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          const rotulo = p.regioes
            .map((r) => r.codigo || r.nome)
            .join(', ');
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
          return (
            <Selo tom={estilo.tom} semIcone>
              {estilo.rotulo}
            </Selo>
          );
        },
      },
    ],
    [],
  );

  return (
    <ModeloLista
      titulo="Equipe"
      trilha={['Início', 'RH']}
      acoes={
        <SePode permissao="rh:equipe:editar">
          <Botao
            variante="primaria"
            icone="plus"
            onClick={() => definirModalNovaAberto(true)}
          >
            Nova pessoa
          </Botao>
        </SePode>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-texto-suave tabular-nums">
            {pessoas.length}{' '}
            {pessoas.length === 1 ? 'pessoa' : 'pessoas'}
          </span>
        </div>

        <Filtros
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
