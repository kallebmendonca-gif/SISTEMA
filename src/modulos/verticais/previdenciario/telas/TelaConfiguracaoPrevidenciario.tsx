import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  RodapeCartao,
  RodapeEdicaoPagina,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  configuracaoPrevAlterada,
  contarAtivos,
  formatarContagemAtivos,
  obterConfiguracaoPrev,
  ordenarInativosNoFim,
  salvarConfiguracaoPrev,
  validarConfiguracaoPrev,
  type ChaveListaPrev,
  type ConfiguracaoPrevEditavel,
  type ItemConfigPrev,
} from '../servicos/configuracaoPrevidenciario';

interface ConfigCartaoLista {
  chave: ChaveListaPrev;
  titulo: string;
  rotuloBotao: string;
  placeholder: string;
  genero: 'm' | 'f';
  duasColunas?: boolean;
  travarEmUso?: boolean;
}

const CARTAO_BENEFICIOS: ConfigCartaoLista = {
  chave: 'beneficios',
  titulo: 'Benefícios',
  rotuloBotao: 'Benefício',
  placeholder: 'Nome do benefício',
  genero: 'm',
};

const CARTAO_CATEGORIAS: ConfigCartaoLista = {
  chave: 'categorias',
  titulo: 'Categorias',
  rotuloBotao: 'Categoria',
  placeholder: 'Nome da categoria',
  genero: 'f',
};

const CARTAO_PROVAS: ConfigCartaoLista = {
  chave: 'provas',
  titulo: 'Provas',
  rotuloBotao: 'Prova',
  placeholder: 'Nome da prova',
  genero: 'f',
  duasColunas: true,
  travarEmUso: true,
};

function comparadorPrev(
  a: ConfiguracaoPrevEditavel,
  b: ConfiguracaoPrevEditavel,
): boolean {
  return !configuracaoPrevAlterada(a, b);
}

export interface PropriedadesVisaoConfiguracaoPrevidenciario {
  tituloModulo: string;
  dadosIniciais: ConfiguracaoPrevEditavel;
  podeEditar: boolean;
  aoVoltar: () => void;
  aoSalvar: (
    cfg: ConfiguracaoPrevEditavel,
  ) => Promise<ConfiguracaoPrevEditavel>;
}

export function VisaoConfiguracaoPrevidenciario({
  tituloModulo,
  dadosIniciais,
  podeEditar,
  aoVoltar,
  aoSalvar,
}: PropriedadesVisaoConfiguracaoPrevidenciario) {
  const edicao = useModoEdicao(dadosIniciais, { comparador: comparadorPrev });

  const contadorNovo = useRef(0);
  const chaveFocoPendente = useRef<string | null>(null);
  const refsInputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const chave = chaveFocoPendente.current;
    if (!chave) return;
    chaveFocoPendente.current = null;
    requestAnimationFrame(() => {
      refsInputs.current[chave]?.focus();
    });
  }, [edicao.rascunho]);

  const cfg = edicao.editando ? edicao.rascunho : dadosIniciais;
  const classeCartao = edicao.editando
    ? 'border-primaria ring-1 ring-primaria/20'
    : undefined;

  function limparErroChave(chaveErro: string, lista: ChaveListaPrev) {
    edicao.limparErro(chaveErro, lista);
  }

  function limparErrosLista(lista: ChaveListaPrev) {
    edicao.definirErros((atual) => {
      const prox: Record<string, string> = {};
      for (const [k, v] of Object.entries(atual)) {
        if (k !== lista && !k.startsWith(`${lista}.`)) {
          prox[k] = v;
        }
      }
      return prox;
    });
  }

  function adicionarItem(lista: ChaveListaPrev) {
    contadorNovo.current += 1;
    const novaChave = `${lista}:novo:${contadorNovo.current}`;
    const novo: ItemConfigPrev = {
      chave: novaChave,
      rotulo: '',
      ativo: true,
      emUso: false,
    };
    chaveFocoPendente.current = novaChave;
    edicao.atualizar((atual) => ({
      ...atual,
      [lista]: ordenarInativosNoFim([...atual[lista], novo]),
    }));
    limparErrosLista(lista);
  }

  function alterarRotulo(
    lista: ChaveListaPrev,
    indice: number,
    rotulo: string,
  ) {
    edicao.atualizar((atual) => ({
      ...atual,
      [lista]: atual[lista].map((item, i) =>
        i === indice ? { ...item, rotulo } : item,
      ),
    }));
    limparErroChave(`${lista}.${indice}.rotulo`, lista);
  }

  function alternarAtivo(
    lista: ChaveListaPrev,
    indice: number,
    ativo: boolean,
  ) {
    edicao.atualizar((atual) => {
      const atualizada = atual[lista].map((item, i) =>
        i === indice ? { ...item, ativo } : item,
      );
      return {
        ...atual,
        [lista]: ordenarInativosNoFim(atualizada),
      };
    });
    limparErrosLista(lista);
  }

  function removerItem(lista: ChaveListaPrev, indice: number) {
    edicao.atualizar((atual) => ({
      ...atual,
      [lista]: atual[lista].filter((_, i) => i !== indice),
    }));
    limparErrosLista(lista);
  }

  async function salvar() {
    const errosLocais = validarConfiguracaoPrev(edicao.rascunho);
    if (Object.keys(errosLocais).length > 0) {
      edicao.definirErros(errosLocais);
      return;
    }

    await edicao.executarSalvamento(async (rascunho) => aoSalvar(rascunho));
  }

  function renderizarCartao(spec: ConfigCartaoLista) {
    const itens = cfg[spec.chave];
    const qtdAtivos = contarAtivos(itens);
    const erroLista = edicao.erros[spec.chave];

    return (
      <Cartao className={`flex flex-col ${classeCartao ?? ''}`}>
        <CabecalhoCartao
          titulo={
            <span className="inline-flex items-center gap-2">
              <span>{spec.titulo}</span>
              <Selo tom="neutro" semIcone>
                {formatarContagemAtivos(qtdAtivos, spec.genero)}
              </Selo>
            </span>
          }
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={edicao.salvando}
                onClick={() => adicionarItem(spec.chave)}
              >
                {spec.rotuloBotao}
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao className="flex-1">
          {itens.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum item</p>
          ) : edicao.editando ? (
            <div
              className={
                spec.duasColunas
                  ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
                  : 'space-y-2.5'
              }
            >
              {itens.map((item, i) => {
                const somenteLeitura = Boolean(spec.travarEmUso && item.emUso);
                const erroCampo = edicao.erros[`${spec.chave}.${i}.rotulo`];
                return (
                  <div
                    key={item.chave}
                    className={`flex items-start gap-2.5 rounded-lg border border-borda px-3 py-2.5 transition-colors ${
                      item.ativo
                        ? 'bg-superficie'
                        : 'bg-superficie-elevada/50 opacity-70'
                    }`}
                  >
                    <Campo
                      aria-label={`${spec.rotuloBotao} ${i + 1}`}
                      caixa="livre"
                      maxCaracteres={80}
                      placeholder={spec.placeholder}
                      className="min-w-0 flex-1"
                      inputClassName={item.ativo ? undefined : 'text-texto-suave'}
                      valor={item.rotulo}
                      readOnly={somenteLeitura}
                      disabled={edicao.salvando || somenteLeitura}
                      inputRef={(el) => {
                        refsInputs.current[item.chave] = el;
                      }}
                      aoMudar={(v) => alterarRotulo(spec.chave, i, v)}
                      erro={erroCampo}
                    />
                    <div className="flex shrink-0 items-center gap-2 pt-1.5">
                      <Alternador
                        ariaLabel={`${spec.genero === 'm' ? 'Ativo' : 'Ativa'}: ${item.rotulo || `${spec.rotuloBotao} ${i + 1}`}`}
                        ligado={item.ativo}
                        desabilitado={edicao.salvando}
                        aoMudar={(v) => alternarAtivo(spec.chave, i, v)}
                      />
                      <div className="flex h-8 w-8 items-center justify-center">
                        {item.emUso ? (
                          <Dica rotulo="Em uso">Em uso</Dica>
                        ) : (
                          <Botao
                            variante="fantasma"
                            tamanho="sm"
                            icone="trash"
                            apenasIcone
                            aria-label={`Remover ${item.rotulo || spec.rotuloBotao}`}
                            disabled={edicao.salvando}
                            onClick={() => removerItem(spec.chave, i)}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <ul
              className={
                spec.duasColunas
                  ? 'grid grid-cols-1 gap-2 md:grid-cols-2'
                  : 'space-y-2'
              }
            >
              {itens.map((item) => (
                <li
                  key={item.chave}
                  className={`flex items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm ${
                    item.ativo
                      ? 'bg-superficie text-texto'
                      : 'bg-superficie-elevada/50 text-texto-suave opacity-70'
                  }`}
                >
                  <span className="min-w-0 truncate">
                    {item.rotulo || '—'}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.emUso && (
                      <Selo tom="neutro" semIcone>
                        Em uso
                      </Selo>
                    )}
                    <Selo tom={item.ativo ? 'sucesso' : 'neutro'} semIcone>
                      {item.ativo
                        ? spec.genero === 'm'
                          ? 'Ativo'
                          : 'Ativa'
                        : spec.genero === 'm'
                          ? 'Inativo'
                          : 'Inativa'}
                    </Selo>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
        {erroLista && (
          <RodapeCartao>
            <p role="alert" className="text-sm text-perigo">
              {erroLista}
            </p>
          </RodapeCartao>
        )}
      </Cartao>
    );
  }

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', tituloModulo, 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={aoVoltar}>
              Voltar
            </Botao>
            <BotaoEditarPagina
              podeEditar={podeEditar}
              editando={edicao.editando}
              outroEmEdicao={edicao.outroEmEdicao}
              aoEditar={edicao.editar}
            />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {renderizarCartao(CARTAO_BENEFICIOS)}
        {renderizarCartao(CARTAO_CATEGORIAS)}
      </div>

      {renderizarCartao(CARTAO_PROVAS)}

      <RodapeEdicaoPagina
        editando={edicao.editando}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
      />
    </div>
  );
}

export default function TelaConfiguracaoPrevidenciario() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('previdenciario:config:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoPrevEditavel | null>(
    null,
  );
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  async function carregar() {
    definirErroCarga(null);
    try {
      const dados = await obterConfiguracaoPrev();
      definirOriginal(dados);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!original) {
    return <EstadoCarregando />;
  }

  const tituloModulo =
    config.escritorio.rotulos.previdenciario ?? 'Previdenciário';

  return (
    <VisaoConfiguracaoPrevidenciario
      tituloModulo={tituloModulo}
      dadosIniciais={original}
      podeEditar={podeEditar}
      aoVoltar={() => irPara('/previdenciario')}
      aoSalvar={async (cfg) => {
        const salvo = await salvarConfiguracaoPrev(cfg);
        definirOriginal(salvo);
        await recarregarSessao();
        notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
        return salvo;
      }}
    />
  );
}
