import { useMemo, useState } from 'react';
import {
  Botao,
  EstadoVazio,
  Filtros,
  Kpi,
  ModeloLista,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela, TomSemantico } from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import type { PessoaEquipe } from '../../../../nucleo/tipos';
import { useEquipe } from '../servicos/useEquipe';

function resumoVinculos(pessoa: PessoaEquipe): Array<{
  rotulo: string;
  tom: TomSemantico;
  icone: string;
}> {
  const lista: Array<{ rotulo: string; tom: TomSemantico; icone: string }> = [];
  if (pessoa.vinculos.sistema?.estado === 'ativo') {
    lista.push({ rotulo: 'Sistema', tom: 'info', icone: 'key' });
  }
  if (pessoa.vinculos.servidor?.estado === 'ativo') {
    lista.push({ rotulo: 'Servidor', tom: 'neutro', icone: 'server' });
  } else if (pessoa.vinculos.servidor?.estado === 'pendente') {
    lista.push({ rotulo: 'Servidor pend.', tom: 'alerta', icone: 'clock' });
  }
  if (pessoa.vinculos.folha?.estado === 'ativo') {
    lista.push({ rotulo: 'Folha', tom: 'sucesso', icone: 'wallet' });
  }
  if (pessoa.vinculos.parceiro?.estado === 'ativo') {
    lista.push({ rotulo: 'Parceiro', tom: 'marca', icone: 'handshake' });
  }
  return lista;
}

export default function TelaEquipe() {
  const { pessoas, carregando, erro, recarregar } = useEquipe();
  const { perfis } = useAcessos();
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();

  const [abaAtiva, definirAbaAtiva] = useState('equipe');
  const [busca, definirBusca] = useState('');
  const [filtroVinculo, definirFiltroVinculo] = useState('');

  const pessoasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return pessoas.filter((pessoa) => {
      const combinaTexto =
        !termo ||
        pessoa.nome.toLowerCase().includes(termo) ||
        pessoa.cpf.includes(termo) ||
        (pessoa.email ?? '').toLowerCase().includes(termo);

      if (!combinaTexto) return false;
      if (!filtroVinculo) return true;

      if (filtroVinculo === 'sistema') {
        return pessoa.vinculos.sistema?.estado === 'ativo';
      }
      if (filtroVinculo === 'servidor') {
        return (
          pessoa.vinculos.servidor?.estado === 'ativo' ||
          pessoa.vinculos.servidor?.estado === 'pendente'
        );
      }
      if (filtroVinculo === 'folha') {
        return pessoa.vinculos.folha?.estado === 'ativo';
      }
      if (filtroVinculo === 'parceiro') {
        return pessoa.vinculos.parceiro?.estado === 'ativo';
      }
      return true;
    });
  }, [pessoas, busca, filtroVinculo]);

  const totais = useMemo(
    () => ({
      total: pessoas.length,
      sistema: pessoas.filter((p) => p.vinculos.sistema?.estado === 'ativo')
        .length,
      folha: pessoas.filter((p) => p.vinculos.folha?.estado === 'ativo').length,
      parceiros: pessoas.filter((p) => p.vinculos.parceiro?.estado === 'ativo')
        .length,
    }),
    [pessoas],
  );

  const colunas: ColunaTabela<PessoaEquipe>[] = useMemo(
    () => [
      {
        id: 'nome',
        cabecalho: 'Pessoa',
        ordenavel: true,
        valorOrdenacao: (p) => p.nome,
        renderizar: (p) => (
          <div className="flex flex-col">
            <span className="font-medium text-texto">{p.nome}</span>
            <span className="text-xs text-texto-suave tabular-nums">
              {p.cpf}
              {p.vinculos.folha?.cargo ? ` · ${p.vinculos.folha.cargo}` : ''}
            </span>
          </div>
        ),
      },
      {
        id: 'vinculos',
        cabecalho: 'Vínculos',
        renderizar: (p) => (
          <div className="flex flex-wrap items-center gap-1.5">
            {resumoVinculos(p).map((v) => (
              <Selo key={v.rotulo} tom={v.tom} icone={v.icone}>
                {v.rotulo}
              </Selo>
            ))}
          </div>
        ),
      },
      {
        id: 'perfis',
        cabecalho: 'Perfis / Unidades',
        renderizar: (p) => {
          if (!p.vinculos.sistema || p.vinculos.sistema.estado !== 'ativo') {
            return (
              <span className="text-xs text-texto-suave">Sem acesso</span>
            );
          }
          const nomesPerfis = p.vinculos.sistema.perfis
            .map((id) => perfis.find((pf) => pf.id === id)?.nome ?? id)
            .join(', ');
          const nomesUnidades = p.vinculos.sistema.unidades
            .map(
              (id) =>
                config.unidades.find((u) => u.id === id)?.nome ?? id,
            )
            .join(', ');
          return (
            <div className="flex flex-col">
              <span className="text-sm text-texto">{nomesPerfis}</span>
              <span className="text-xs text-texto-suave">{nomesUnidades}</span>
            </div>
          );
        },
      },
    ],
    [perfis, config.unidades],
  );

  return (
    <ModeloLista
      titulo="RH — Equipe"
      trilha={['Gestão', 'RH', 'Equipe']}
      abas={{
        ativa: abaAtiva,
        aoSelecionar: definirAbaAtiva,
        itens: [
          {
            id: 'equipe',
            rotulo: 'Equipe',
            icone: 'users',
            contador: pessoas.length,
          },
          { id: 'folha', rotulo: 'Folha e Comissões', icone: 'wallet' },
          { id: 'config', rotulo: 'Configurações', icone: 'settings' },
        ],
      }}
      kpis={
        abaAtiva === 'equipe' ? (
          <>
            <Kpi rotulo="Pessoas" valor={totais.total} icone="users" />
            <Kpi
              rotulo="Sistema"
              valor={totais.sistema}
              tom="info"
              icone="key"
            />
            <Kpi
              rotulo="Folha"
              valor={totais.folha}
              tom="sucesso"
              icone="wallet"
            />
            <Kpi
              rotulo="Parceiros"
              valor={totais.parceiros}
              tom="marca"
              icone="handshake"
            />
          </>
        ) : null
      }
      filtros={
        abaAtiva === 'equipe' ? (
          <Filtros
            busca={busca}
            aoMudarBusca={definirBusca}
            placeholderBusca="Buscar por nome, CPF ou e-mail"
            temFiltroAtivo={Boolean(busca || filtroVinculo)}
            aoLimpar={() => {
              definirBusca('');
              definirFiltroVinculo('');
            }}
            selecoes={[
              {
                id: 'vinculo',
                rotulo: 'Todos os vínculos',
                valor: filtroVinculo,
                aoMudar: definirFiltroVinculo,
                opcoes: [
                  { valor: 'sistema', rotulo: 'Sistema' },
                  { valor: 'servidor', rotulo: 'Servidor' },
                  { valor: 'folha', rotulo: 'Folha' },
                  { valor: 'parceiro', rotulo: 'Parceiro' },
                ],
              },
            ]}
          />
        ) : null
      }
    >
      {abaAtiva === 'equipe' ? (
        <Tabela
          dados={pessoasFiltradas}
          colunas={colunas}
          obterChave={(p) => p.id}
          carregando={carregando}
          erro={erro}
          aoTentarNovamente={recarregar}
          aoClicarLinha={(p) => irPara(`/rh/equipe/${p.id}`)}
          acoesLinha={(p) => (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="eye"
              onClick={() => irPara(`/rh/equipe/${p.id}`)}
            >
              Abrir ficha
            </Botao>
          )}
          vazioTitulo="Nenhuma pessoa encontrada"
        />
      ) : (
        <EstadoVazio
          icone={abaAtiva === 'folha' ? 'wallet' : 'settings'}
          titulo={
            abaAtiva === 'folha' ? 'Folha e Comissões' : 'Configurações'
          }
        />
      )}
    </ModeloLista>
  );
}
