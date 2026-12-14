import { useEffect, useRef, useState } from 'react';
import {
  Botao,
  BotaoEditarPagina,
  CabecalhoPagina,
  CartaoListaEditavel,
  EstadoCarregando,
  EstadoErro,
  RodapeEdicaoPagina,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  CATEGORIAS_LANCAMENTO,
  ORDEM_CATEGORIAS,
} from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { CategoriaLancamento, ConfiguracaoFinanceiro } from '../tipos';

const CONFIG_VAZIA: ConfiguracaoFinanceiro = {
  subcategorias: [],
};

export default function TelaConfiguracaoFinanceiro() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('financeiro:config:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoFinanceiro | null>(
    null,
  );
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const edicao = useModoEdicao(original ?? CONFIG_VAZIA);

  const seq = useRef(0);

  async function carregar() {
    definirErroCarga(null);
    try {
      const dados = await servicoFinanceiroApi.obterConfiguracao();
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
  if (!original) return <EstadoCarregando />;

  const cfg = edicao.editando ? edicao.rascunho : original;

  function adicionarSubcategoria(categoria: CategoriaLancamento) {
    seq.current += 1;
    const chave = `sub-nova-${seq.current}`;
    edicao.atualizar((atual) => ({
      subcategorias: [
        ...atual.subcategorias,
        { chave, categoria, rotulo: '', ativo: true, emUso: false },
      ],
    }));
  }

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const salvo = await servicoFinanceiroApi.salvarConfiguracao(rascunho);
      definirOriginal(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvo;
    });
  }

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Financeiro', 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao
              variante="secundaria"
              icone="arrow-left"
              onClick={() => irPara('/financeiro')}
            >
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
        {ORDEM_CATEGORIAS.map((cat) => {
          const itens = cfg.subcategorias
            .map((sub, indiceGlobal) => ({ sub, indiceGlobal }))
            .filter(({ sub }) => sub.categoria === cat);
          const global = (i: number) => itens[i].indiceGlobal;

          return (
            <CartaoListaEditavel
              key={cat}
              titulo={CATEGORIAS_LANCAMENTO[cat].rotulo}
              rotuloItem="Subcategoria"
              genero="f"
              placeholder="Nome da subcategoria"
              itens={itens.map(({ sub }) => sub)}
              editando={edicao.editando}
              salvando={edicao.salvando}
              erroItem={(i) => edicao.erros[`subcategorias.${global(i)}.rotulo`]}
              aoAdicionar={() => adicionarSubcategoria(cat)}
              aoMudarRotulo={(i, v) => {
                edicao.atualizar((atual) => ({
                  subcategorias: atual.subcategorias.map((x, idx) => (idx === global(i) ? { ...x, rotulo: v } : x)),
                }));
                edicao.limparErro(`subcategorias.${global(i)}.rotulo`);
              }}
              aoMudarAtivo={(i, v) =>
                edicao.atualizar((atual) => ({
                  subcategorias: atual.subcategorias.map((x, idx) => (idx === global(i) ? { ...x, ativo: v } : x)),
                }))
              }
              aoRemover={(i) =>
                edicao.atualizar((atual) => ({
                  subcategorias: atual.subcategorias.filter((_, idx) => idx !== global(i)),
                }))
              }
            />
          );
        })}
      </div>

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
