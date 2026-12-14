import { useMemo, useState } from 'react';
import { ESTILO_ORIGEM } from '../../clientes/servicos/codigosClientes';
import { Botao, Selo, Tabela, useAviso } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { CargoApi } from '../../../../nucleo/tipos';
import { useCargosGestor } from '../servicos/useGestor';
import { ModalCargo } from './ModalCargo';

interface PropriedadesAbaCargos {
  podeEditar: boolean;
}

export function AbaCargos({ podeEditar }: PropriedadesAbaCargos) {
  const { notificar } = useAviso();
  const {
    cargos,
    carregando,
    erro,
    recarregar,
    criarCargo,
    editarCargo,
  } = useCargosGestor(true);

  const [modalAberto, definirModalAberto] = useState(false);
  const [editando, definirEditando] = useState<CargoApi | null>(null);
  const [alternandoId, definirAlternandoId] = useState<string | null>(null);

  function abrirNovo() {
    definirEditando(null);
    definirModalAberto(true);
  }

  function abrirEdicao(cargo: CargoApi) {
    definirEditando(cargo);
    definirModalAberto(true);
  }

  async function alternarAtivo(cargo: CargoApi) {
    definirAlternandoId(cargo.id);
    try {
      const proximo = !cargo.ativo;
      await editarCargo(cargo.id, { ativo: proximo });
      notificar({
        tom: 'sucesso',
        titulo: proximo ? 'Cargo ativado' : 'Cargo desativado',
      });
    } catch (e) {
      const msg =
        e instanceof ErroApi
          ? e.mensagem
          : e instanceof Error
            ? e.message
            : 'Não foi possível atualizar o cargo.';
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirAlternandoId(null);
    }
  }

  const colunas = useMemo<ColunaTabela<CargoApi>[]>(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        ordenavel: true,
        valorOrdenacao: (c) => c.nome,
        renderizar: (c) => (
          <span className="font-medium text-texto">{c.nome}</span>
        ),
      },
      {
        id: 'folha',
        cabecalho: 'Atribuição',
        classeCabecalho: 'w-52',
        classeCelula: 'w-52 whitespace-nowrap',
        renderizar: (c) =>
          c.folha ? (
            <Selo tom="sucesso" semIcone>
              Pela folha
            </Selo>
          ) : (
            <Selo tom="info" semIcone>
              Pelo acesso ao sistema
            </Selo>
          ),
      },
      {
        id: 'origem',
        cabecalho: 'Origem dos clientes',
        renderizar: (c) =>
          c.origem ? (
            <Selo tom={ESTILO_ORIGEM[c.origem].tom} semIcone>
              {ESTILO_ORIGEM[c.origem].rotulo}
            </Selo>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      },
      {
        id: 'pessoas',
        cabecalho: 'Pessoas',
        alinhamento: 'direita',
        classeCabecalho: 'w-28',
        classeCelula: 'w-28',
        renderizar: (c) => (
          <span className="tabular-nums text-texto-suave">
            {c.pessoas ?? 0}
          </span>
        ),
      },
      {
        id: 'ativo',
        cabecalho: 'Situação',
        classeCabecalho: 'w-28',
        classeCelula: 'w-28',
        renderizar: (c) =>
          c.ativo ? (
            <Selo tom="sucesso" semIcone>
              Ativo
            </Selo>
          ) : (
            <Selo tom="neutro" semIcone>
              Inativo
            </Selo>
          ),
      },
      ...(podeEditar
        ? [
            {
              id: 'acoes',
              cabecalho: 'Ações',
              alinhamento: 'direita' as const,
              classeCabecalho: 'w-52',
              classeCelula: 'w-52',
              renderizar: (c: CargoApi) => (
                <div className="flex items-center justify-end gap-1">
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="edit"
                    onClick={() => abrirEdicao(c)}
                  >
                    {c.sistema || c.pode_dar === false ? 'Ver' : 'Editar'}
                  </Botao>
                  {!c.sistema && c.pode_dar !== false && (
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    carregando={alternandoId === c.id}
                    onClick={() => void alternarAtivo(c)}
                  >
                    {c.ativo ? 'Desativar' : 'Ativar'}
                  </Botao>
                  )}
                </div>
              ),
            },
          ]
        : []),
    ],
    [podeEditar, alternandoId],
  );

  return (
    <div className="space-y-4">
      {podeEditar && (
        <div className="flex justify-end">
          <Botao variante="primaria" icone="plus" onClick={abrirNovo}>
            Novo cargo
          </Botao>
        </div>
      )}

      <Tabela
        dados={cargos}
        colunas={colunas}
        obterChave={(c) => c.id}
        itensPorPagina={50}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void recarregar()}
        vazioTitulo="Nenhum cargo"
        vazioAcao={
          podeEditar ? (
            <Botao variante="primaria" icone="plus" onClick={abrirNovo}>
              Novo cargo
            </Botao>
          ) : undefined
        }
      />

      <ModalCargo
        aberto={modalAberto}
        cargo={editando}
        somenteLeitura={!podeEditar || editando?.pode_dar === false}
        aoFechar={() => definirModalAberto(false)}
        aoCriar={criarCargo}
        aoEditar={editarCargo}
      />
    </div>
  );
}
