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
import type { RegiaoApi } from '../../../../nucleo/tipos';
import { useRegioesGestor } from '../servicos/useGestor';

interface PropriedadesAbaRegioes {
  podeEditar: boolean;
}

export function AbaRegioes({ podeEditar }: PropriedadesAbaRegioes) {
  const { notificar } = useAviso();
  const {
    regioes,
    carregando,
    erro,
    recarregar,
    criarRegiao,
    editarRegiao,
  } = useRegioesGestor(true);

  const [modalAberto, definirModalAberto] = useState(false);
  const [editando, definirEditando] = useState<RegiaoApi | null>(null);
  const [codigo, definirCodigo] = useState('');
  const [nome, definirNome] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [alternandoId, definirAlternandoId] = useState<string | null>(null);

  useEffect(() => {
    if (!modalAberto) return;
    definirCodigo(editando?.codigo ?? '');
    definirNome(editando?.nome ?? '');
    definirErros({});
    definirErroGeral(null);
  }, [modalAberto, editando]);

  function abrirNova() {
    definirEditando(null);
    definirModalAberto(true);
  }

  function abrirEdicao(regiao: RegiaoApi) {
    definirEditando(regiao);
    definirModalAberto(true);
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    const novosErros: Record<string, string> = {};
    if (!editando && !codigo.trim()) {
      novosErros.codigo = 'Informe o código.';
    }
    if (!nome.trim()) {
      novosErros.nome = 'Informe o nome.';
    }
    if (Object.keys(novosErros).length > 0) {
      definirErros(novosErros);
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      if (editando) {
        await editarRegiao(editando.id, { nome: nome.trim() });
        notificar({ tom: 'sucesso', titulo: 'Região atualizada' });
      } else {
        await criarRegiao({ codigo: codigo.trim(), nome: nome.trim() });
        notificar({ tom: 'sucesso', titulo: 'Região criada' });
      }
      definirModalAberto(false);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível salvar a região.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  async function alternarAtiva(regiao: RegiaoApi) {
    definirAlternandoId(regiao.id);
    try {
      const proximo = !regiao.ativa;
      await editarRegiao(regiao.id, { ativa: proximo });
      notificar({
        tom: 'sucesso',
        titulo: proximo ? 'Região ativada' : 'Região desativada',
      });
    } catch (e) {
      const msg =
        e instanceof ErroApi
          ? e.mensagem
          : e instanceof Error
            ? e.message
            : 'Não foi possível atualizar a região.';
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      definirAlternandoId(null);
    }
  }

  const colunas = useMemo<ColunaTabela<RegiaoApi>[]>(
    () => [
      {
        id: 'codigo',
        cabecalho: 'Código',
        classeCabecalho: 'w-36',
        classeCelula: 'w-36',
        ordenavel: true,
        valorOrdenacao: (r) => r.codigo,
        renderizar: (r) => (
          <span className="font-mono text-xs text-texto-suave">{r.codigo}</span>
        ),
      },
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
        id: 'ativa',
        cabecalho: 'Situação',
        classeCabecalho: 'w-32',
        classeCelula: 'w-32',
        renderizar: (r) =>
          r.ativa ? (
            <Selo tom="sucesso" semIcone>
              Ativa
            </Selo>
          ) : (
            <Selo tom="neutro" semIcone>
              Inativa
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
              renderizar: (r: RegiaoApi) => (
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
                    onClick={() => void alternarAtiva(r)}
                  >
                    {r.ativa ? 'Desativar' : 'Ativar'}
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
          <Botao variante="primaria" icone="plus" onClick={abrirNova}>
            Nova região
          </Botao>
        </div>
      )}

      <Tabela
        dados={regioes}
        colunas={colunas}
        obterChave={(r) => r.id}
        itensPorPagina={50}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void recarregar()}
        vazioTitulo="Nenhuma região"
        vazioAcao={
          podeEditar ? (
            <Botao variante="primaria" icone="plus" onClick={abrirNova}>
              Nova região
            </Botao>
          ) : undefined
        }
      />

      <Modal
        aberto={modalAberto}
        aoFechar={() => definirModalAberto(false)}
        titulo={editando ? 'Editar região' : 'Nova região'}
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
              form="form-regiao-gestor"
              variante="primaria"
              carregando={salvando}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <form
          id="form-regiao-gestor"
          onSubmit={(e) => void submeter(e)}
          noValidate
          className="space-y-4"
        >
          <Campo
            rotulo="Código"
            obrigatorio={!editando}
            disabled={Boolean(editando) || salvando}
            valor={codigo}
            aoMudar={(v) => {
              definirCodigo(v);
              if (erros.codigo) definirErros((a) => ({ ...a, codigo: '' }));
            }}
            erro={erros.codigo}
            placeholder="Ex.: PA-BEL"
          />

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
            placeholder="Ex.: Belém"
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
