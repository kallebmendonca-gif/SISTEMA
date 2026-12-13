import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Dispatch, FormEvent, ReactNode, SetStateAction } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import {
  atualizarRascunhoEstado,
  cancelarEdicaoEstado,
  concluirEdicaoEstado,
  criarEstadoModoEdicao,
  falharEdicaoEstado,
  iniciarEdicaoEstado,
  iniciarSalvamentoEstado,
  rascunhoMudou,
  sincronizarSalvoEstado,
  valoresIguaisEdicao,
  type ComparadorEdicao,
} from '../utilitarios/estadoModoEdicao';
import { Botao } from './Botao';
import { CabecalhoCartao, Cartao, CorpoCartao } from './Cartao';
import { Modal } from './Modal';

interface RegistroEditorAtivo {
  id: string;
  mudou: boolean;
  cancelar: () => void;
}

interface ContextoModoEdicaoValor {
  editorAtivoId: string | null;
  registrarEditor: (registro: RegistroEditorAtivo) => void;
  atualizarMudancaEditor: (id: string, mudou: boolean) => void;
  liberarEditor: (id: string) => void;
  confirmarSaidaSeAlterado: (acao: () => void) => void;
}

const ContextoModoEdicao = createContext<ContextoModoEdicaoValor | null>(null);

export function ProvedorModoEdicao({ children }: { children: ReactNode }) {
  const [editorAtivoId, definirEditorAtivoId] = useState<string | null>(null);
  const [temMudancaAtiva, definirTemMudancaAtiva] = useState(false);
  const [acaoPendente, definirAcaoPendente] = useState<(() => void) | null>(
    null,
  );
  const editorRef = useRef<RegistroEditorAtivo | null>(null);

  const registrarEditor = useCallback((registro: RegistroEditorAtivo) => {
    editorRef.current = registro;
    definirEditorAtivoId(registro.id);
    definirTemMudancaAtiva(registro.mudou);
  }, []);

  const atualizarMudancaEditor = useCallback((id: string, mudou: boolean) => {
    if (editorRef.current && editorRef.current.id === id) {
      editorRef.current = { ...editorRef.current, mudou };
      definirTemMudancaAtiva(mudou);
    }
  }, []);

  const liberarEditor = useCallback((id: string) => {
    if (editorRef.current && editorRef.current.id === id) {
      editorRef.current = null;
      definirEditorAtivoId(null);
      definirTemMudancaAtiva(false);
    }
  }, []);

  const confirmarSaidaSeAlterado = useCallback((acao: () => void) => {
    const ativo = editorRef.current;
    if (!ativo) {
      acao();
      return;
    }
    if (!ativo.mudou) {
      ativo.cancelar();
      acao();
      return;
    }
    definirAcaoPendente(() => acao);
  }, []);

  useEffect(() => {
    if (!temMudancaAtiva) return;
    const lidarBeforeUnload = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', lidarBeforeUnload);
    return () => window.removeEventListener('beforeunload', lidarBeforeUnload);
  }, [temMudancaAtiva]);

  const valor = useMemo<ContextoModoEdicaoValor>(
    () => ({
      editorAtivoId,
      registrarEditor,
      atualizarMudancaEditor,
      liberarEditor,
      confirmarSaidaSeAlterado,
    }),
    [
      editorAtivoId,
      registrarEditor,
      atualizarMudancaEditor,
      liberarEditor,
      confirmarSaidaSeAlterado,
    ],
  );

  function descartarEContinuar() {
    const acao = acaoPendente;
    definirAcaoPendente(null);
    editorRef.current?.cancelar();
    acao?.();
  }

  return (
    <ContextoModoEdicao.Provider value={valor}>
      {children}
      <Modal
        aberto={acaoPendente !== null}
        aoFechar={() => definirAcaoPendente(null)}
        titulo="Descartar alterações?"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirAcaoPendente(null)}
            >
              Continuar editando
            </Botao>
            <Botao variante="perigo" onClick={descartarEContinuar}>
              Descartar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">Alterações não salvas</p>
      </Modal>
    </ContextoModoEdicao.Provider>
  );
}

export function useGuardaEdicao() {
  const ctx = useContext(ContextoModoEdicao);
  return {
    editorAtivoId: ctx?.editorAtivoId ?? null,
    confirmarSaidaSeAlterado:
      ctx?.confirmarSaidaSeAlterado ?? ((acao: () => void) => acao()),
  };
}

export interface OpcoesUseModoEdicao<T> {
  comparador?: ComparadorEdicao<T>;
  id?: string;
}

export interface RetornoUseModoEdicao<T> {
  id: string;
  editando: boolean;
  outroEmEdicao: boolean;
  rascunho: T;
  mudou: boolean;
  salvando: boolean;
  erros: Record<string, string>;
  erroGeral: string | null;
  editar: () => void;
  atualizar: (proximo: T | ((atual: T) => T)) => void;
  atualizarCampo: <K extends keyof T>(campo: K, valor: T[K]) => void;
  cancelar: () => void;
  concluir: (novoSalvo?: T) => void;
  definirSalvando: (salvando: boolean) => void;
  definirErros: Dispatch<SetStateAction<Record<string, string>>>;
  limparErro: (...chaves: string[]) => void;
  definirErroGeral: (mensagem: string | null) => void;
  executarSalvamento: (fn: (rascunho: T) => Promise<T | void>) => Promise<boolean>;
}

interface ErroComCampos {
  campos?: Record<string, string>;
  mensagem?: string;
  message?: string;
}

export function useModoEdicao<T>(
  valorSalvo: T,
  opcoes?: OpcoesUseModoEdicao<T>,
): RetornoUseModoEdicao<T> {
  const idGerado = useId();
  const id = opcoes?.id ?? idGerado;
  const comparador = opcoes?.comparador ?? valoresIguaisEdicao;
  const ctx = useContext(ContextoModoEdicao);

  const registrarEditorFn = ctx?.registrarEditor;
  const atualizarMudancaFn = ctx?.atualizarMudancaEditor;
  const liberarEditorFn = ctx?.liberarEditor;
  const editorAtivoId = ctx?.editorAtivoId ?? null;

  const [estado, definirEstado] = useState(() =>
    criarEstadoModoEdicao(valorSalvo),
  );
  const estadoRef = useRef(estado);
  estadoRef.current = estado;

  useEffect(() => {
    definirEstado((atual) =>
      sincronizarSalvoEstado(atual, valorSalvo, comparador),
    );
  }, [valorSalvo, comparador]);

  const mudou = useMemo(
    () => rascunhoMudou(estado, comparador),
    [estado, comparador],
  );

  const outroEmEdicao = Boolean(
    editorAtivoId !== null && editorAtivoId !== id,
  );

  const cancelar = useCallback(() => {
    definirEstado((atual) => cancelarEdicaoEstado(atual));
    liberarEditorFn?.(id);
  }, [liberarEditorFn, id]);

  const cancelarRef = useRef(cancelar);
  cancelarRef.current = cancelar;

  const editar = useCallback(() => {
    if (editorAtivoId !== null && editorAtivoId !== id) return;
    definirEstado((atual) => iniciarEdicaoEstado(atual));
    registrarEditorFn?.({
      id,
      mudou: false,
      cancelar: () => cancelarRef.current(),
    });
  }, [editorAtivoId, registrarEditorFn, id]);

  const atualizar = useCallback(
    (proximo: T | ((atual: T) => T)) => {
      definirEstado((atual) => atualizarRascunhoEstado(atual, proximo));
    },
    [],
  );

  const atualizarCampo = useCallback(
    <K extends keyof T>(campo: K, valor: T[K]) => {
      definirEstado((atual) => {
        const proximoRascunho = {
          ...(atual.rascunho as Record<string, unknown>),
          [campo as string]: valor,
        } as T;
        const proxErros = { ...atual.erros };
        delete proxErros[String(campo)];
        return {
          ...atual,
          rascunho: proximoRascunho,
          erros: proxErros,
          erroGeral: null,
        };
      });
    },
    [],
  );

  const concluir = useCallback(
    (novoSalvo?: T) => {
      definirEstado((atual) => concluirEdicaoEstado(atual, novoSalvo));
      liberarEditorFn?.(id);
    },
    [liberarEditorFn, id],
  );

  const definirSalvando = useCallback((salvando: boolean) => {
    definirEstado((atual) => ({ ...atual, salvando }));
  }, []);

  const definirErros = useCallback<
    Dispatch<SetStateAction<Record<string, string>>>
  >((prox) => {
    definirEstado((atual) => ({
      ...atual,
      erros: typeof prox === 'function' ? prox(atual.erros) : prox,
    }));
  }, []);

  const limparErro = useCallback((...chaves: string[]) => {
    definirEstado((atual) => {
      if (!chaves.some((c) => c in atual.erros)) return atual;
      const prox = { ...atual.erros };
      for (const c of chaves) delete prox[c];
      return { ...atual, erros: prox };
    });
  }, []);

  const definirErroGeral = useCallback((erroGeral: string | null) => {
    definirEstado((atual) => ({ ...atual, erroGeral }));
  }, []);

  const executarSalvamento = useCallback(
    async (fn: (rascunho: T) => Promise<T | void>): Promise<boolean> => {
      definirEstado((atual) => iniciarSalvamentoEstado(atual));
      try {
        const resultado = await fn(estadoRef.current.rascunho);
        definirEstado((atual) =>
          concluirEdicaoEstado(
            atual,
            resultado !== undefined ? resultado : undefined,
          ),
        );
        liberarEditorFn?.(id);
        return true;
      } catch (e) {
        const erroObj = e as ErroComCampos | null;
        const campos =
          erroObj && typeof erroObj === 'object' && erroObj.campos
            ? erroObj.campos
            : undefined;
        const msg =
          (erroObj && typeof erroObj === 'object' && erroObj.mensagem) ||
          (e instanceof Error ? e.message : 'Erro ao salvar');
        definirEstado((atual) =>
          falharEdicaoEstado(atual, {
            erros: campos,
            erroGeral: msg,
          }),
        );
        return false;
      }
    },
    [liberarEditorFn, id],
  );

  useEffect(() => {
    if (estado.editando) {
      atualizarMudancaFn?.(id, mudou);
    }
  }, [atualizarMudancaFn, id, estado.editando, mudou]);

  useEffect(() => {
    return () => {
      liberarEditorFn?.(id);
    };
  }, [liberarEditorFn, id]);

  return {
    id,
    editando: estado.editando,
    outroEmEdicao,
    rascunho: estado.rascunho,
    mudou,
    salvando: estado.salvando,
    erros: estado.erros,
    erroGeral: estado.erroGeral,
    editar,
    atualizar,
    atualizarCampo,
    cancelar,
    concluir,
    definirSalvando,
    definirErros,
    limparErro,
    definirErroGeral,
    executarSalvamento,
  };
}

export interface PropriedadesCartaoEditavel {
  titulo: ReactNode;
  acoesCabecalho?: ReactNode;
  podeEditar: boolean;
  editando: boolean;
  outroEmEdicao?: boolean;
  mudou: boolean;
  salvando?: boolean;
  erroGeral?: string | null;
  rotuloEditar?: string;
  iconeEditar?: string;
  aoEditar: () => void;
  aoCancelar: () => void;
  aoSalvar: () => void | Promise<void>;
  leitura: ReactNode;
  edicao: ReactNode;
  acoesRodapeEdicao?: ReactNode;
  rodapeExtra?: ReactNode;
  className?: string;
  classNameCorpo?: string;
}

export function CartaoEditavel({
  titulo,
  acoesCabecalho,
  podeEditar,
  editando,
  outroEmEdicao = false,
  mudou,
  salvando = false,
  erroGeral,
  rotuloEditar = 'Editar',
  iconeEditar = 'edit',
  aoEditar,
  aoCancelar,
  aoSalvar,
  leitura,
  edicao,
  acoesRodapeEdicao,
  rodapeExtra,
  className,
  classNameCorpo,
}: PropriedadesCartaoEditavel) {
  function aoSubmeter(e: FormEvent) {
    e.preventDefault();
    if (!mudou || salvando) return;
    void aoSalvar();
  }

  const mostrarBotaoEditar = podeEditar && !editando;
  const temAcoesCabecalho = Boolean(acoesCabecalho || mostrarBotaoEditar);

  return (
    <Cartao
      className={juntarClasses(
        editando && 'border-primaria ring-1 ring-primaria/20',
        className,
      )}
    >
      <CabecalhoCartao
        titulo={titulo}
        acoes={
          temAcoesCabecalho ? (
            <div className="flex flex-wrap items-center gap-2">
              {acoesCabecalho}
              {mostrarBotaoEditar && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone={iconeEditar}
                  disabled={outroEmEdicao}
                  onClick={aoEditar}
                >
                  {rotuloEditar}
                </Botao>
              )}
            </div>
          ) : undefined
        }
      />

      <CorpoCartao className={juntarClasses('space-y-4', classNameCorpo)}>
        {editando ? (
          <form onSubmit={aoSubmeter} noValidate className="space-y-4">
            {edicao}

            {erroGeral && (
              <p
                role="alert"
                className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
              >
                {erroGeral}
              </p>
            )}

            <div
              className={juntarClasses(
                'flex flex-wrap items-center gap-2 border-t border-borda pt-4',
                acoesRodapeEdicao ? 'justify-between' : 'justify-end',
              )}
            >
              {acoesRodapeEdicao && <div>{acoesRodapeEdicao}</div>}
              <div className="flex items-center gap-2">
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  disabled={salvando}
                  onClick={aoCancelar}
                >
                  Cancelar
                </Botao>
                <Botao
                  type="submit"
                  variante="primaria"
                  tamanho="sm"
                  icone="save"
                  carregando={salvando}
                  disabled={!mudou || salvando}
                >
                  Salvar
                </Botao>
              </div>
            </div>
          </form>
        ) : (
          leitura
        )}

        {rodapeExtra}
      </CorpoCartao>
    </Cartao>
  );
}

export interface PropriedadesCampoLeitura {
  rotulo: string;
  valor?: ReactNode;
  tabular?: boolean;
  preLinha?: boolean;
  destaque?: boolean;
  className?: string;
}

export function CampoLeitura({
  rotulo,
  valor,
  tabular = false,
  preLinha = false,
  destaque = false,
  className,
}: PropriedadesCampoLeitura) {
  const vazio =
    valor === null ||
    valor === undefined ||
    (typeof valor === 'string' && valor.trim() === '');

  return (
    <div className={className}>
      <dt className="text-xs font-medium text-texto-suave">{rotulo}</dt>
      <dd
        className={juntarClasses(
          'mt-1 text-sm text-texto',
          tabular && 'tabular-nums',
          preLinha && 'whitespace-pre-line',
          destaque && 'font-medium',
          vazio && 'text-texto-suave',
        )}
      >
        {vazio ? '—' : valor}
      </dd>
    </div>
  );
}

const CLASSES_COLUNAS_LEITURA: Record<1 | 2 | 3 | 4, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

export function ListaCamposLeitura({
  children,
  colunas = 2,
  className,
}: {
  children: ReactNode;
  colunas?: 1 | 2 | 3 | 4;
  className?: string;
}) {
  return (
    <dl
      className={juntarClasses(
        'grid gap-4',
        CLASSES_COLUNAS_LEITURA[colunas],
        className,
      )}
    >
      {children}
    </dl>
  );
}

export function BotaoEditarPagina({
  podeEditar,
  editando,
  outroEmEdicao = false,
  aoEditar,
}: {
  podeEditar: boolean;
  editando: boolean;
  outroEmEdicao?: boolean;
  aoEditar: () => void;
}) {
  if (!podeEditar || editando) return null;
  return (
    <Botao
      variante="primaria"
      icone="edit"
      disabled={outroEmEdicao}
      onClick={aoEditar}
    >
      Editar
    </Botao>
  );
}

export function RodapeEdicaoPagina({
  editando,
  mudou,
  salvando = false,
  erroGeral,
  aoCancelar,
  aoSalvar,
}: {
  editando: boolean;
  mudou: boolean;
  salvando?: boolean;
  erroGeral?: string | null;
  aoCancelar: () => void;
  aoSalvar: () => void | Promise<void>;
}) {
  if (!editando) return null;
  return (
    <div className="space-y-3 border-t border-borda pt-4">
      {erroGeral && (
        <p
          role="alert"
          className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
        >
          {erroGeral}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <Botao
          variante="secundaria"
          disabled={salvando}
          onClick={aoCancelar}
        >
          Cancelar
        </Botao>
        <Botao
          variante="primaria"
          icone="save"
          carregando={salvando}
          disabled={!mudou || salvando}
          onClick={() => void aoSalvar()}
        >
          Salvar
        </Botao>
      </div>
    </div>
  );
}
