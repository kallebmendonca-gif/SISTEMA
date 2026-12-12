import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Botao,
  Campo,
  Modal,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { RegimeApi } from '../../../../nucleo/tipos';
import { useRegimesGestor } from '../servicos/useGestor';

interface PropriedadesAbaRegimes {
  podeEditar: boolean;
}

export function AbaRegimes({ podeEditar }: PropriedadesAbaRegimes) {
  const { notificar } = useAviso();
  const {
    regimes,
    carregando,
    erro,
    recarregar,
    criarRegime,
    editarRegime,
  } = useRegimesGestor(true);

  const [modalAberto, definirModalAberto] = useState(false);
  const [editando, definirEditando] = useState<RegimeApi | null>(null);
  const [nome, definirNome] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [alternandoId, definirAlternandoId] = useState<string | null>(null);

  useEffect(() => {
    if (!modalAberto) return;
    definirNome(editando?.nome ?? '');
    definirErros({});
    definirErroGeral(null);
  }, [modalAberto, editando]);

  function abrirNovo() {
    definirEditando(null);
    definirModalAberto(true);
  }

  function abrirEdicao(regime: RegimeApi) {
    definirEditando(regime);
    definirModalAberto(true);
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    if (!nome.trim()) {
      definirErros({ nome: 'Informe o nome.' });
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      if (editando) {
        await editarRegime(editando.id, { nome: nome.trim() });
        notificar({ tom: 'sucesso', titulo: 'Regime atualizado' });
      } else {
        await criarRegime({ nome: nome.trim() });
        notificar({ tom: 'sucesso', titulo: 'Regime criado' });
      }
      definirModalAberto(false);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível salvar o regime.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  async function alternarAtivo(regime: RegimeApi) {
    definirAlternandoId(regime.id);
    try {
      const proximo = !regime.ativo;
      await editarRegime(regime.id, { ativo: proximo });
      notificar({
        tom: 'sucesso',
        titulo: proximo ? 'Regime ativado' : 'Regime desativado',
      });
    } catch (e) {
      const msg =
        e instanceof ErroApi
          ? e.mensagem
          : e instanceof Error
            ? e.message
            : 'Não foi possível atualizar o regime.';
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirAlternandoId(null);
    }
  }

  const colunas = useMemo<ColunaTabela<RegimeApi>[]>(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        ordenavel: true,
        valorOrdenacao: (r) => r.nome,
        renderizar: (r) => (
          <span className="font-medium text-texto">{r.nome}</span>
        ),
      },
      {
        id: 'ativo',
        cabecalho: 'Situação',
        classeCabecalho: 'w-32',
        classeCelula: 'w-32',
        renderizar: (r) =>
          r.ativo ? (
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
              classeCabecalho: 'w-56',
              classeCelula: 'w-56',
              renderizar: (r: RegimeApi) => (
                <div className="flex items-center justify-end gap-1">
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="edit"
                    onClick={() => abrirEdicao(r)}
                  >
                    Editar
                  </Botao>
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    carregando={alternandoId === r.id}
                    onClick={() => void alternarAtivo(r)}
                  >
                    {r.ativo ? 'Desativar' : 'Ativar'}
                  </Botao>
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
            Novo regime
          </Botao>
        </div>
      )}

      <Tabela
        dados={regimes}
        colunas={colunas}
        obterChave={(r) => r.id}
        itensPorPagina={50}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void recarregar()}
        vazioTitulo="Nenhum regime"
        vazioAcao={
          podeEditar ? (
            <Botao variante="primaria" icone="plus" onClick={abrirNovo}>
              Novo regime
            </Botao>
          ) : undefined
        }
      />

      <Modal
        aberto={modalAberto}
        aoFechar={() => definirModalAberto(false)}
        titulo={editando ? 'Editar regime' : 'Novo regime'}
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              disabled={salvando}
              onClick={() => definirModalAberto(false)}
            >
              Cancelar
            </Botao>
            <Botao
              type="submit"
              form="form-regime-gestor"
              variante="primaria"
              carregando={salvando}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <form
          id="form-regime-gestor"
          onSubmit={(e) => void submeter(e)}
          noValidate
          className="space-y-4"
        >
          <Campo
            rotulo="Nome"
            caixa="livre"
            obrigatorio
            disabled={salvando}
            valor={nome}
            aoMudar={(v) => {
              definirNome(v);
              if (erros.nome) definirErros((a) => ({ ...a, nome: '' }));
            }}
            erro={erros.nome}
            placeholder="Ex.: CLT"
          />

          {erroGeral && (
            <p
              role="alert"
              className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
            >
              {erroGeral}
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
}
