import { useEffect, useState } from 'react';
import {
  CadastroMesa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  MesaFormulario,
  ordenarInativosNoFim,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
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

type SecaoPrev = ChaveListaPrev | 'prazos';

const GRUPOS: Array<GrupoMesa<SecaoPrev>> = [
  {
    titulo: 'Cadastros',
    secoes: [
      { id: 'beneficios', rotulo: 'Benefícios', icone: 'award' },
      { id: 'categorias', rotulo: 'Categorias', icone: 'layers' },
      { id: 'provas', rotulo: 'Provas', icone: 'file-check' },
    ],
  },
  { titulo: 'Regras', secoes: [{ id: 'prazos', rotulo: 'Prazos', icone: 'clock' }] },
];

const LISTAS: Record<ChaveListaPrev, { titulo: string; tipo: string; genero: 'm' | 'f'; vazio: string; travarEmUso?: boolean }> = {
  beneficios: { titulo: 'Benefícios', tipo: 'Benefício', genero: 'm', vazio: 'Nenhum benefício' },
  categorias: { titulo: 'Categorias', tipo: 'Categoria', genero: 'f', vazio: 'Nenhuma categoria' },
  provas: { titulo: 'Provas', tipo: 'Prova', genero: 'f', vazio: 'Nenhuma prova', travarEmUso: true },
};

const CARTOES = {
  prazos: { titulo: 'Prazos', erros: /^prazo_/ },
  beneficios: { titulo: 'Benefícios', erros: /^beneficios/ },
  categorias: { titulo: 'Categorias', erros: /^categorias/ },
  provas: { titulo: 'Provas', erros: /^provas/ },
};

const iguais = (a: ConfiguracaoPrevEditavel, b: ConfiguracaoPrevEditavel) => !configuracaoPrevAlterada(a, b);

export interface PropriedadesVisaoConfiguracaoPrevidenciario {
  secao?: SecaoPrev;
  dadosIniciais: ConfiguracaoPrevEditavel;
  podeEditar: boolean;
  aoSalvar: (cfg: ConfiguracaoPrevEditavel) => Promise<ConfiguracaoPrevEditavel>;
}

export function VisaoConfiguracaoPrevidenciario({ secao = 'beneficios', dadosIniciais, podeEditar, aoSalvar }: PropriedadesVisaoConfiguracaoPrevidenciario) {
  const edicao = useModoEdicao(dadosIniciais, { comparador: iguais });
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });
  const cfg = edicao.editando ? edicao.rascunho : dadosIniciais;

  async function salvar(mudanca: (a: ConfiguracaoPrevEditavel) => ConfiguracaoPrevEditavel = (a) => a): Promise<boolean> {
    const novo = mudanca(edicao.rascunho);
    const erros = validarConfiguracaoPrev(novo);
    if (Object.keys(erros).length > 0) {
      edicao.definirErros(erros);
      return false;
    }
    return edicao.executarSalvamento(() => aoSalvar(novo));
  }

  if (secao === 'prazos') {
    return (
      <MesaFormulario>
        <CartaoEditavel {...cartao('prazos')} titulo="Prazos">
          {cartao('prazos').editando ? (
            <div className="space-y-4">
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
            <div className="flex items-start gap-2">
              <Campo
                rotulo="Exigência"
                tipo="numero"
                className="w-24"
                disabled={edicao.salvando}
                valor={cfg.prazoExigenciaDias}
                aoMudar={(v) => {
                  edicao.atualizar((atual) => ({ ...atual, prazoExigenciaDias: v.replace(/\D/g, '').slice(0, 3) }));
                  edicao.limparErro('prazo_exigencia_dias');
                }}
                erro={edicao.erros.prazo_exigencia_dias}
              />
              <span className="whitespace-nowrap pt-8 text-sm text-texto-suave">dias da exigência</span>
            </div>
            </div>
          ) : (
            <div className="space-y-4">
              <CampoLeitura rotulo="Requerimento" valor={cfg.prazoRequerimentoHoras ? `${cfg.prazoRequerimentoHoras} horas da aprovação` : null} />
              <CampoLeitura rotulo="Exigência" valor={cfg.prazoExigenciaDias ? `${cfg.prazoExigenciaDias} dias da exigência` : null} />
            </div>
          )}
        </CartaoEditavel>
      </MesaFormulario>
    );
  }

  // os desativados vão para o fim: é a ordem em que a API devolve os erros
  const mudarLista = (fazer: (l: ItemConfigPrev[]) => ItemConfigPrev[]) =>
    edicao.atualizar((atual) => ({ ...atual, [secao]: ordenarInativosNoFim(fazer(atual[secao])) }));

  return (
    <CadastroMesa
      key={secao}
      {...LISTAS[secao]}
      lista={secao}
      itens={cfg[secao]}
      cartao={cartao(secao)}
      erros={edicao.erros}
      limparErro={edicao.limparErro}
      mudarLista={mudarLista}
      novo={(chave) => ({ chave, rotulo: '', ativo: true, emUso: false })}
      remover={(chave) => salvar((a) => ({ ...a, [secao]: a[secao].filter((x) => x.chave !== chave) }))}
    />
  );
}

export default function TelaConfiguracaoPrevidenciario() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('previdenciario:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<ConfiguracaoPrevEditavel | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(await obterConfiguracaoPrev());
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  return (
    <PaginaConfiguracao
      trilha={[config.escritorio.rotulos.previdenciario ?? 'Previdenciário']}
      aoVoltar={() => irPara('/previdenciario')}
      grupos={GRUPOS}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {(secao) => (
        <VisaoConfiguracaoPrevidenciario
          secao={secao}
          dadosIniciais={original!}
          podeEditar={podeEditar}
          aoSalvar={async (cfg) => {
            const salvo = await salvarConfiguracaoPrev(cfg);
            definirOriginal(salvo);
            await recarregarSessao();
            notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
            return salvo;
          }}
        />
      )}
    </PaginaConfiguracao>
  );
}
