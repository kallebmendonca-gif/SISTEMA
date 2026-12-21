import { useEffect, useRef, useState } from 'react';
import {
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  CampoLeitura,
  Cartao,
  CartaoListaEditavel,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  RodapeEdicaoPagina,
  ordenarInativosNoFim,
  useAviso,
  useModoEdicao,
  Coluna,
  Colunas,
} from '../../../../design-system';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  configuracaoPrevAlterada,
  obterConfiguracaoPrev,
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
  const cfg = edicao.editando ? edicao.rascunho : dadosIniciais;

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
    return (
      <CartaoListaEditavel
        titulo={spec.titulo}
        rotuloItem={spec.rotuloBotao}
        genero={spec.genero}
        placeholder={spec.placeholder}
        itens={cfg[spec.chave]}
        editando={edicao.editando}
        salvando={edicao.salvando}
        duasColunas={spec.duasColunas}
        travarEmUso={spec.travarEmUso}
        erroItem={(i) => edicao.erros[`${spec.chave}.${i}.rotulo`]}
        erroLista={edicao.erros[spec.chave]}
        aoAdicionar={() => adicionarItem(spec.chave)}
        aoMudarRotulo={(i, v) => alterarRotulo(spec.chave, i, v)}
        aoMudarAtivo={(i, v) => alternarAtivo(spec.chave, i, v)}
        aoRemover={(i) => removerItem(spec.chave, i)}
      />
    );
  }

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', tituloModulo, 'Configuração']}
        aoVoltar={aoVoltar}
        acoes={
          <BotaoEditarPagina
            podeEditar={podeEditar}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            aoEditar={edicao.editar}
          />
        }
      />

      <Cartao className={edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined}>
        <CabecalhoCartao titulo="Prazos" />
        <CorpoCartao>
          {edicao.editando ? (
            <div className="flex items-start gap-2">
              <Campo
                rotulo="Requerimento"
                tipo="numero"
                className="w-24"
                disabled={edicao.salvando}
                valor={cfg.prazoRequerimentoHoras}
                aoMudar={(v) => {
                  edicao.atualizar((atual) => ({ ...atual, prazoRequerimentoHoras: v.replace(/\D/g, '').slice(0, 3) }));
                  edicao.limparErro('prazo_requerimento_horas');
                }}
                erro={edicao.erros.prazo_requerimento_horas}
              />
              <span className="whitespace-nowrap pt-8 text-sm text-texto-suave">horas da aprovação</span>
            </div>
          ) : (
            <CampoLeitura
              rotulo="Requerimento"
              valor={cfg.prazoRequerimentoHoras ? `${cfg.prazoRequerimentoHoras} horas da aprovação` : null}
            />
          )}
        </CorpoCartao>
      </Cartao>

      <Colunas aPartirDe="xl">
        <Coluna>
          {renderizarCartao(CARTAO_BENEFICIOS)}
        </Coluna>
        <Coluna>
          {renderizarCartao(CARTAO_CATEGORIAS)}
        </Coluna>
      </Colunas>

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
