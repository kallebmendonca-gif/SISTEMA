import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { OrigemCliente } from '../../../../nucleo/tipos';
import { ESTILO_ORIGEM, OPCOES_ORIGEM } from '../../clientes/servicos/codigosClientes';
import {
  Botao,
  Caixa,
  Campo,
  EstadoCarregando,
  EstadoErro,
  Modal,
  Selecao,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { normalizarTexto } from '../../../../design-system/utilitarios/regrasCampo';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { CargoApi, PayloadEditarCargoApi } from '../../../../nucleo/tipos';
import { conjuntosIdsIguais } from '../../rh/servicos/regrasEquipe';
import { useCargosGestor, usePerfisGestor } from '../servicos/useGestor';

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
  const {
    perfis,
    carregando: carregandoPerfis,
    erro: erroPerfis,
    recarregar: recarregarPerfis,
  } = usePerfisGestor(podeEditar);

  const [modalAberto, definirModalAberto] = useState(false);
  const [editando, definirEditando] = useState<CargoApi | null>(null);
  const [nome, definirNome] = useState('');
  const [origem, definirOrigem] = useState<OrigemCliente | ''>('');
  const [perfisSelecionados, definirPerfisSelecionados] = useState<string[]>(
    [],
  );
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [alternandoId, definirAlternandoId] = useState<string | null>(null);

  useEffect(() => {
    if (!modalAberto) return;
    definirNome(editando?.nome ?? '');
    definirOrigem(editando?.origem ?? '');
    definirPerfisSelecionados(editando ? editando.perfis.map((p) => p.id) : []);
    definirErros({});
    definirErroGeral(null);
  }, [modalAberto, editando]);

  function abrirNovo() {
    definirEditando(null);
    definirModalAberto(true);
  }

  function abrirEdicao(cargo: CargoApi) {
    definirEditando(cargo);
    definirModalAberto(true);
  }

  function alternarPerfil(perfilId: string) {
    definirPerfisSelecionados((atual) =>
      atual.includes(perfilId)
        ? atual.filter((id) => id !== perfilId)
        : [...atual, perfilId],
    );
    if (erros.perfis) {
      definirErros((a) => ({ ...a, perfis: '' }));
    }
  }

  async function submeter(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    const nomeLimpo = normalizarTexto(nome);
    if (!nomeLimpo) {
      definirErros({ nome: 'Informe o nome.' });
      return;
    }

    if (editando) {
      const payload: PayloadEditarCargoApi = {};
      if (nomeLimpo !== normalizarTexto(editando.nome)) {
        payload.nome = nomeLimpo;
      }
      if ((origem || null) !== editando.origem) payload.origem = origem || null;
      if (
        !conjuntosIdsIguais(
          perfisSelecionados,
          editando.perfis.map((p) => p.id),
        )
      ) {
        payload.perfis = perfisSelecionados;
      }

      if (Object.keys(payload).length === 0) {
        definirModalAberto(false);
        return;
      }

      definirSalvando(true);
      definirErros({});
      try {
        await editarCargo(editando.id, payload);
        notificar({ tom: 'sucesso', titulo: 'Cargo atualizado' });
        definirModalAberto(false);
      } catch (e) {
        if (e instanceof ErroApi) {
          if (e.campos) definirErros(e.campos);
          definirErroGeral(e.mensagem);
          notificar({ tom: 'perigo', titulo: e.mensagem });
        } else {
          const msg =
            e instanceof Error ? e.message : 'Não foi possível salvar o cargo.';
          definirErroGeral(msg);
          notificar({ tom: 'perigo', titulo: msg });
        }
      } finally {
        definirSalvando(false);
      }
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      await criarCargo({ nome: nomeLimpo, origem: origem || null, perfis: perfisSelecionados });
      notificar({ tom: 'sucesso', titulo: 'Cargo criado' });
      definirModalAberto(false);
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        definirErroGeral(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível criar o cargo.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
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
        id: 'perfis',
        cabecalho: 'Perfis',
        renderizar: (c) =>
          c.perfis.length === 0 ? (
            <span className="text-sm text-texto-suave">—</span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {c.perfis.map((p) => (
                <Selo key={p.id} tom="neutro" semIcone>
                  {p.nome}
                </Selo>
              ))}
            </div>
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
                    Editar
                  </Botao>
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    carregando={alternandoId === c.id}
                    onClick={() => void alternarAtivo(c)}
                  >
                    {c.ativo ? 'Desativar' : 'Ativar'}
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

      <Modal
        aberto={modalAberto}
        aoFechar={() => {
          if (!salvando) definirModalAberto(false);
        }}
        titulo={editando ? 'Editar cargo' : 'Novo cargo'}
        tamanho="md"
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
              form="form-cargo-gestor"
              variante="primaria"
              carregando={salvando}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <form
          id="form-cargo-gestor"
          onSubmit={(e) => void submeter(e)}
          noValidate
          className="space-y-4"
        >
          <Campo
            rotulo="Nome"
            tipo="texto"
            obrigatorio
            disabled={salvando}
            valor={nome}
            aoMudar={(v) => {
              definirNome(v);
              if (erros.nome) definirErros((a) => ({ ...a, nome: '' }));
            }}
            erro={erros.nome}
            placeholder="Ex.: ANALISTA"
          />

          <Selecao
            rotulo="Origem dos clientes"
            disabled={salvando}
            valor={origem}
            aoMudar={(v) => definirOrigem(v as OrigemCliente | '')}
            opcoes={[
              { valor: '', rotulo: 'Não faz cadastro' },
              ...OPCOES_ORIGEM.map((o) => ({ valor: o.valor, rotulo: o.rotulo })),
            ]}
            erro={erros.origem}
          />

          <div className="space-y-2.5">
            <p className="text-sm font-medium text-texto">Perfis</p>
            {carregandoPerfis ? (
              <EstadoCarregando variante="linhas" quantidade={3} />
            ) : erroPerfis ? (
              <EstadoErro
                mensagem={erroPerfis}
                aoTentarNovamente={() => void recarregarPerfis()}
              />
            ) : perfis.length === 0 ? (
              <p className="text-sm text-texto-suave">—</p>
            ) : (
              <div className="flex flex-col items-start gap-2.5 rounded-padrao border border-borda bg-superficie-elevada/40 p-3">
                {perfis.map((perfil) => (
                  <Caixa
                    key={perfil.id}
                    rotulo={perfil.nome}
                    marcado={perfisSelecionados.includes(perfil.id)}
                    desabilitado={salvando}
                    aoMudar={() => alternarPerfil(perfil.id)}
                  />
                ))}
              </div>
            )}
            {erros.perfis && (
              <p role="alert" className="text-xs text-perigo">
                {erros.perfis}
              </p>
            )}
          </div>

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
