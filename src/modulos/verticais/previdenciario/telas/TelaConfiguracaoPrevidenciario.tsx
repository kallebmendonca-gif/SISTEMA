import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  Modal,
  RodapeCartao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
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

export default function TelaConfiguracaoPrevidenciario() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoPrevEditavel | null>(null);
  const [cfg, definirCfg] = useState<ConfiguracaoPrevEditavel | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [confirmarSaida, definirConfirmarSaida] = useState(false);

  const contadorNovo = useRef(0);
  const chaveFocoPendente = useRef<string | null>(null);
  const refsInputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function carregar() {
    definirErroCarga(null);
    try {
      const dados = await obterConfiguracaoPrev();
      definirOriginal(dados);
      definirCfg(dados);
      definirErros({});
      definirErroGeral(null);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  const mudou = Boolean(cfg && original && configuracaoPrevAlterada(cfg, original));

  useEffect(() => {
    if (!mudou) return;
    const lidarBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', lidarBeforeUnload);
    return () => window.removeEventListener('beforeunload', lidarBeforeUnload);
  }, [mudou]);

  useEffect(() => {
    const chave = chaveFocoPendente.current;
    if (!chave) return;
    chaveFocoPendente.current = null;
    requestAnimationFrame(() => {
      refsInputs.current[chave]?.focus();
    });
  }, [cfg]);

  if (erroCarga) {
    return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  }
  if (!cfg || !original) {
    return <EstadoCarregando />;
  }

  const tituloModulo = config.escritorio.rotulos.previdenciario ?? 'Previdenciário';

  function limparErroChave(chaveErro: string, lista: ChaveListaPrev) {
    definirErros((atual) => {
      if (!atual[chaveErro] && !atual[lista]) return atual;
      const prox = { ...atual };
      delete prox[chaveErro];
      delete prox[lista];
      return prox;
    });
  }

  function limparErrosLista(lista: ChaveListaPrev) {
    definirErros((atual) => {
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
    if (!cfg) return;
    contadorNovo.current += 1;
    const novaChave = `${lista}:novo:${contadorNovo.current}`;
    const novo: ItemConfigPrev = {
      chave: novaChave,
      rotulo: '',
      ativo: true,
      emUso: false,
    };
    chaveFocoPendente.current = novaChave;
    definirCfg({
      ...cfg,
      [lista]: ordenarInativosNoFim([...cfg[lista], novo]),
    });
    limparErrosLista(lista);
  }

  function alterarRotulo(lista: ChaveListaPrev, indice: number, rotulo: string) {
    if (!cfg) return;
    definirCfg({
      ...cfg,
      [lista]: cfg[lista].map((item, i) => (i === indice ? { ...item, rotulo } : item)),
    });
    limparErroChave(`${lista}.${indice}.rotulo`, lista);
  }

  function alternarAtivo(lista: ChaveListaPrev, indice: number, ativo: boolean) {
    if (!cfg) return;
    const atualizada = cfg[lista].map((item, i) =>
      i === indice ? { ...item, ativo } : item,
    );
    definirCfg({
      ...cfg,
      [lista]: ordenarInativosNoFim(atualizada),
    });
    limparErrosLista(lista);
  }

  function removerItem(lista: ChaveListaPrev, indice: number) {
    if (!cfg) return;
    definirCfg({
      ...cfg,
      [lista]: cfg[lista].filter((_, i) => i !== indice),
    });
    limparErrosLista(lista);
  }

  async function salvar() {
    if (!cfg) return;
    const errosLocais = validarConfiguracaoPrev(cfg);
    if (Object.keys(errosLocais).length > 0) {
      definirErros(errosLocais);
      return;
    }

    definirSalvando(true);
    definirErroGeral(null);
    definirErros({});
    try {
      const salvo = await salvarConfiguracaoPrev(cfg);
      definirOriginal(salvo);
      definirCfg(salvo);
      await recarregarSessao();
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
    } catch (e) {
      if (e instanceof ErroApi && e.campos) {
        definirErros(e.campos);
      }
      definirErroGeral(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      definirSalvando(false);
    }
  }

  function lidarVoltar() {
    if (mudou) {
      definirConfirmarSaida(true);
      return;
    }
    irPara('/previdenciario');
  }

  function renderizarCartao(spec: ConfigCartaoLista) {
    const itens = cfg![spec.chave];
    const qtdAtivos = contarAtivos(itens);
    const erroLista = erros[spec.chave];

    return (
      <Cartao className="flex flex-col">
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
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              disabled={salvando}
              onClick={() => adicionarItem(spec.chave)}
            >
              {spec.rotuloBotao}
            </Botao>
          }
        />
        <CorpoCartao className="flex-1">
          {itens.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum item</p>
          ) : (
            <div
              className={
                spec.duasColunas
                  ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
                  : 'space-y-2.5'
              }
            >
              {itens.map((item, i) => {
                const somenteLeitura = Boolean(spec.travarEmUso && item.emUso);
                const erroCampo = erros[`${spec.chave}.${i}.rotulo`];
                return (
                  <div
                    key={item.chave}
                    className={`flex items-start gap-2.5 rounded-lg border border-borda px-3 py-2.5 transition-colors ${
                      item.ativo ? 'bg-superficie' : 'bg-superficie-elevada/50 opacity-70'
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
                      disabled={salvando || somenteLeitura}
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
                        desabilitado={salvando}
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
                            disabled={salvando}
                            onClick={() => removerItem(spec.chave, i)}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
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
          <Botao variante="secundaria" icone="arrow-left" onClick={lidarVoltar}>
            Voltar
          </Botao>
        }
      />

      {erroGeral && (
        <p role="alert" className="text-sm text-perigo">
          {erroGeral}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {renderizarCartao(CARTAO_BENEFICIOS)}
        {renderizarCartao(CARTAO_CATEGORIAS)}
      </div>

      {renderizarCartao(CARTAO_PROVAS)}

      <div className="flex items-center justify-end border-t border-borda pt-4">
        <Botao
          variante="primaria"
          icone="save"
          disabled={!mudou || salvando}
          carregando={salvando}
          onClick={() => void salvar()}
        >
          Salvar
        </Botao>
      </div>

      <Modal
        aberto={confirmarSaida}
        aoFechar={() => definirConfirmarSaida(false)}
        titulo="Alterações não salvas"
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirConfirmarSaida(false)}>
              Continuar editando
            </Botao>
            <Botao
              variante="perigo"
              onClick={() => {
                definirConfirmarSaida(false);
                irPara('/previdenciario');
              }}
            >
              Sair sem salvar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">
          As alterações feitas ainda não foram salvas.
        </p>
      </Modal>
    </div>
  );
}
