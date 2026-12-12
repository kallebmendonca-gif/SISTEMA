import { useMemo, useState } from 'react';
import {
  Botao,
  Modal,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { PerfilApi } from '../../../../nucleo/tipos';
import { usePerfisGestor } from '../servicos/useGestor';
import { ModalPerfil } from './ModalPerfil';

interface PropriedadesAbaPerfis {
  podeEditar: boolean;
}

export function AbaPerfis({ podeEditar }: PropriedadesAbaPerfis) {
  const { notificar } = useAviso();
  const {
    perfis,
    carregando,
    erro,
    recarregar,
    criarPerfil,
    editarPerfil,
    apagarPerfil,
  } = usePerfisGestor(true);

  const [modalAberto, definirModalAberto] = useState(false);
  const [perfilSelecionado, definirPerfilSelecionado] =
    useState<PerfilApi | null>(null);
  const [perfilParaApagar, definirPerfilParaApagar] =
    useState<PerfilApi | null>(null);
  const [apagando, definirApagando] = useState(false);
  const [erroApagar, definirErroApagar] = useState<string | null>(null);

  function abrirNovo() {
    definirPerfilSelecionado(null);
    definirModalAberto(true);
  }

  function abrirPerfil(perfil: PerfilApi) {
    definirPerfilSelecionado(perfil);
    definirModalAberto(true);
  }

  async function confirmarApagar() {
    if (!perfilParaApagar) return;
    definirApagando(true);
    definirErroApagar(null);
    try {
      await apagarPerfil(perfilParaApagar.id);
      notificar({ tom: 'sucesso', titulo: 'Perfil apagado' });
      definirPerfilParaApagar(null);
    } catch (e) {
      const msg =
        e instanceof ErroApi
          ? e.mensagem
          : e instanceof Error
            ? e.message
            : 'Não foi possível apagar o perfil.';
      definirErroApagar(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirApagando(false);
    }
  }

  const colunas = useMemo<ColunaTabela<PerfilApi>[]>(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        ordenavel: true,
        valorOrdenacao: (p) => p.nome,
        renderizar: (p) => (
          <div className="flex items-center gap-2">
            <span className="font-medium text-texto">{p.nome}</span>
            {p.sistema && (
              <Selo tom="info" semIcone>
                Sistema
              </Selo>
            )}
          </div>
        ),
      },
      {
        id: 'pessoas',
        cabecalho: 'Pessoas com acesso',
        alinhamento: 'direita',
        classeCabecalho: 'w-44',
        classeCelula: 'w-44',
        renderizar: (p) => (
          <span className="tabular-nums text-texto-suave">
            {p.pessoas ?? 0}
          </span>
        ),
      },
      {
        id: 'acoes',
        cabecalho: 'Ações',
        alinhamento: 'direita',
        classeCabecalho: 'w-44',
        classeCelula: 'w-44',
        renderizar: (p) => (
          <div
            className="flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {p.sistema || !podeEditar ? (
              <Botao
                variante="fantasma"
                tamanho="sm"
                icone="eye"
                onClick={() => abrirPerfil(p)}
              >
                Ver
              </Botao>
            ) : (
              <>
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  icone="edit"
                  onClick={() => abrirPerfil(p)}
                >
                  Editar
                </Botao>
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  icone="trash"
                  aria-label={`Apagar ${p.nome}`}
                  onClick={() => {
                    definirErroApagar(null);
                    definirPerfilParaApagar(p);
                  }}
                />
              </>
            )}
          </div>
        ),
      },
    ],
    [podeEditar],
  );

  return (
    <div className="space-y-4">
      {podeEditar && (
        <div className="flex justify-end">
          <Botao variante="primaria" icone="plus" onClick={abrirNovo}>
            Novo perfil
          </Botao>
        </div>
      )}

      <Tabela
        dados={perfis}
        colunas={colunas}
        obterChave={(p) => p.id}
        itensPorPagina={50}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void recarregar()}
        aoClicarLinha={abrirPerfil}
        vazioTitulo="Nenhum perfil"
        vazioAcao={
          podeEditar ? (
            <Botao variante="primaria" icone="plus" onClick={abrirNovo}>
              Novo perfil
            </Botao>
          ) : undefined
        }
      />

      <ModalPerfil
        aberto={modalAberto}
        perfil={perfilSelecionado}
        somenteLeitura={!podeEditar || Boolean(perfilSelecionado?.sistema)}
        aoFechar={() => definirModalAberto(false)}
        aoCriar={criarPerfil}
        aoEditar={editarPerfil}
      />

      <Modal
        aberto={Boolean(perfilParaApagar)}
        aoFechar={() => {
          definirPerfilParaApagar(null);
          definirErroApagar(null);
        }}
        titulo="Apagar perfil"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              disabled={apagando}
              onClick={() => {
                definirPerfilParaApagar(null);
                definirErroApagar(null);
              }}
            >
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              carregando={apagando}
              onClick={() => void confirmarApagar()}
            >
              Apagar
            </Botao>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-texto">{perfilParaApagar?.nome}</p>
          {erroApagar && (
            <p
              role="alert"
              className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
            >
              {erroApagar}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
