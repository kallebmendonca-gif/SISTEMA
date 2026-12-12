import { useMemo, useState } from 'react';
import {
  Botao,
  Campo,
  Cartao,
  CorpoCartao,
  Selecao,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import type { RegistroAuditoriaApi } from '../../../../nucleo/tipos';
import { formatarDataHoraCompletaBr } from '../../rh/servicos/regrasEquipe';
import {
  formatarDetalhesAuditoria,
  formatarRotuloAcaoAuditoria,
  formatarRotuloEntidadeAuditoria,
  montarCatalogoPermissoes,
  montarMapaRotulosPermissoes,
  OPCOES_ENTIDADE_AUDITORIA,
} from '../servicos/regrasGestor';
import {
  useAuditoriaGestor,
  useAutoresAuditoria,
} from '../servicos/useGestor';

export function AbaAuditoria() {
  const usuarioAtual = useUsuarioAtual();
  const escritorioId = usuarioAtual?.escritorioId ?? 'gkm';

  const [entidade, definirEntidade] = useState('');
  const [autor, definirAutor] = useState('');
  const [de, definirDe] = useState('');
  const [ate, definirAte] = useState('');

  const autores = useAutoresAuditoria(escritorioId, true);
  const {
    registros,
    mais,
    carregando,
    carregandoMais,
    erro,
    recarregar,
    carregarMais,
  } = useAuditoriaGestor(
    {
      entidade: entidade || undefined,
      autor: autor || undefined,
      de: de || undefined,
      ate: ate || undefined,
    },
    true,
  );

  const mapaRotulosPermissoes = useMemo(() => {
    const catalogo = montarCatalogoPermissoes(MANIFESTOS_MODULOS);
    return montarMapaRotulosPermissoes(catalogo);
  }, []);

  const temFiltroAtivo = Boolean(entidade || autor || de || ate);

  function limparFiltros() {
    definirEntidade('');
    definirAutor('');
    definirDe('');
    definirAte('');
  }

  const colunas = useMemo<ColunaTabela<RegistroAuditoriaApi>[]>(
    () => [
      {
        id: 'em',
        cabecalho: 'Data e hora',
        classeCabecalho: 'px-3 w-36',
        classeCelula: 'px-3 w-36',
        renderizar: (r) => (
          <span className="text-xs tabular-nums text-texto-suave whitespace-nowrap">
            {formatarDataHoraCompletaBr(r.em)}
          </span>
        ),
      },
      {
        id: 'autor',
        cabecalho: 'Autor',
        classeCabecalho: 'px-2.5 w-36',
        classeCelula: 'px-2.5 max-w-[145px]',
        renderizar: (r) => {
          const nomeAutor = r.autor_nome?.trim() || r.autor?.trim() || 'Sistema';
          return (
            <span
              className="block truncate text-xs text-texto"
              title={nomeAutor}
            >
              {nomeAutor}
            </span>
          );
        },
      },
      {
        id: 'entidade',
        cabecalho: 'Entidade',
        classeCabecalho: 'px-2.5 w-28',
        classeCelula: 'px-2.5',
        renderizar: (r) => (
          <Selo tom="neutro" semIcone>
            {formatarRotuloEntidadeAuditoria(r.entidade)}
          </Selo>
        ),
      },
      {
        id: 'alvo',
        cabecalho: 'Alvo',
        classeCabecalho: 'px-2.5 w-40',
        classeCelula: 'px-2.5 max-w-[165px]',
        renderizar: (r) => {
          const nomeAlvo = r.alvo_nome?.trim() || r.alvo?.trim() || '';
          return (
            <span
              className="block truncate text-xs font-medium text-texto"
              title={nomeAlvo || undefined}
            >
              {nomeAlvo || '—'}
            </span>
          );
        },
      },
      {
        id: 'acao',
        cabecalho: 'Ação',
        classeCabecalho: 'px-2.5 w-40',
        classeCelula: 'px-2.5',
        renderizar: (r) => (
          <span className="text-xs text-texto">
            {formatarRotuloAcaoAuditoria(r.acao)}
          </span>
        ),
      },
      {
        id: 'detalhes',
        cabecalho: 'Detalhes',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5',
        renderizar: (r) => {
          const linhas = formatarDetalhesAuditoria(
            r.dados,
            mapaRotulosPermissoes,
          );
          if (linhas.length === 0) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          return (
            <div className="space-y-0.5 text-xs text-texto-suave">
              {linhas.map((linha, idx) => (
                <p key={`${r.id}-det-${idx}`} className="break-words">
                  {linha}
                </p>
              ))}
            </div>
          );
        },
      },
    ],
    [mapaRotulosPermissoes],
  );

  return (
    <div className="space-y-4">
      <Cartao>
        <CorpoCartao>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
            <Selecao
              rotulo="Entidade"
              valor={entidade}
              aoMudar={definirEntidade}
              opcoes={[
                { valor: '', rotulo: 'Todas' },
                ...OPCOES_ENTIDADE_AUDITORIA.map((o) => ({
                  valor: o.valor,
                  rotulo: o.rotulo,
                })),
              ]}
            />

            <Selecao
              rotulo="Autor"
              valor={autor}
              aoMudar={definirAutor}
              opcoes={[
                { valor: '', rotulo: 'Todos' },
                ...autores.map((p) => ({
                  valor: p.id,
                  rotulo: p.nome,
                })),
              ]}
            />

            <Campo rotulo="De" tipo="data" valor={de} aoMudar={definirDe} />

            <Campo rotulo="Até" tipo="data" valor={ate} aoMudar={definirAte} />

            <div className="flex justify-end lg:justify-start">
              {temFiltroAtivo && (
                <Botao variante="secundaria" onClick={limparFiltros}>
                  Limpar
                </Botao>
              )}
            </div>
          </div>
        </CorpoCartao>
      </Cartao>

      <div className="space-y-3">
        <Tabela
          dados={registros}
          colunas={colunas}
          obterChave={(r) => r.id}
          itensPorPagina={Math.max(registros.length, 100)}
          carregando={carregando}
          erro={erro}
          aoTentarNovamente={() => void recarregar()}
          vazioTitulo="Nenhum registro"
          vazioAcao={
            temFiltroAtivo ? (
              <Botao variante="secundaria" onClick={limparFiltros}>
                Limpar filtros
              </Botao>
            ) : undefined
          }
          compacta
        />

        {mais && !carregando && (
          <div className="flex justify-center">
            <Botao
              variante="secundaria"
              carregando={carregandoMais}
              onClick={() => void carregarMais()}
            >
              Carregar mais
            </Botao>
          </div>
        )}
      </div>
    </div>
  );
}
