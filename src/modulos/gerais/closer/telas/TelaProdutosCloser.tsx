import { useEffect, useState } from 'react';
import {
  Botao,
  CadastroMesa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  Dinheiro,
  Icone,
  MesaFormulario,
  Selecao,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { CAMINHO_PADRAO, OPCOES_CAMINHO, ROTULO_ETAPA, servicoVendasApi, type CaminhoVenda, type EtapaVenda } from '../servicos/servicoVendasApi';
import { servicoMetasApi } from '../servicos/servicoMetasApi';
import type { SetorProduto } from '../../../../nucleo/tipos';
import {
  formatarNumeroParaCampoMoeda,
  parsearMoedaBrl,
} from '../../rh/servicos/regrasEquipe';
import {
  MOTIVO_DIVERSO,
  ROTULO_SETOR_PRODUTO,
  servicoProdutosApi,
  type MotivoEditavel,
  type ProdutoEditavel,
} from '../servicos/servicoProdutosApi';

interface ConfigCloser {
  produtos: Array<ProdutoEditavel & { chave: string }>;
  motivos: MotivoEditavel[];
  /** marcos da barra de meta, em % */
  marcos: string[];
  /** dias desde a assinatura para a venda chegar ao setor */
  prazo: string;
  caminho: CaminhoVenda;
}
const VAZIO: ConfigCloser = { produtos: [], motivos: [], marcos: [], prazo: '', caminho: CAMINHO_PADRAO };

/** cada momento em que a venda muda de mãos, na ordem em que acontece */
const MOMENTOS: Array<{ id: keyof CaminhoVenda; quando: string; icone: string }> = [
  { id: 'venda', quando: 'Venda registrada', icone: 'handshake' },
  { id: 'pasta_completa', quando: 'Pasta completa', icone: 'folder' },
  { id: 'devolvida', quando: 'Devolvida pelo setor', icone: 'rotate-ccw' },
  { id: 'encaminhada', quando: 'Encaminhada a outro setor', icone: 'arrow-left-right' },
  { id: 'alternativa', quando: 'Não foi possível: segue a alternativa do contrato', icone: 'ban' },
  { id: 'encaminhada_falta', quando: 'Encaminhada, com documento faltando', icone: 'file-plus' },
];

async function lerConfig(marcos: number[], prazo: number): Promise<ConfigCloser> {
  const [produtos, motivos, { caminho }] = await Promise.all([servicoProdutosApi.listar(), servicoProdutosApi.listarMotivos(), servicoVendasApi.obterCaminho()]);
  return {
    caminho,
    produtos: produtos.map((p) => ({ ...p, chave: p.id, valor: formatarNumeroParaCampoMoeda(p.valor) })),
    motivos,
    marcos: marcos.map(String),
    prazo: String(prazo),
  };
}

const CARTOES = {
  produtos: { titulo: 'Produtos', erros: /^produtos/ },
  motivos: { titulo: 'Motivos de desqualificação', erros: /^motivos/ },
  marcos: { titulo: 'Marcos da meta', erros: /^marcos/ },
  prazo: { titulo: 'Prazo do pós-venda', erros: /^prazo/ },
  caminho: { titulo: 'Caminho da venda', erros: /^caminho/ },
};

type Secao = 'produtos' | 'motivos' | 'caminho' | 'metas';

const GRUPOS: Array<GrupoMesa<Secao>> = [
  {
    titulo: 'Cadastros',
    secoes: [
      { id: 'produtos', rotulo: 'Produtos', icone: 'handshake' },
      { id: 'motivos', rotulo: 'Motivos de desqualificação', icone: 'ban' },
    ],
  },
  {
    titulo: 'Regras',
    secoes: [
      { id: 'caminho', rotulo: 'Caminho da venda', icone: 'arrow-left-right' },
      { id: 'metas', rotulo: 'Meta e prazo', icone: 'target' },
    ],
  },
];

/** Configurações do Canal Closer: produtos (nome, valor, setor), caminho da venda, motivos de desqualificação, marcos da meta e prazo do pós-venda. */
export default function TelaProdutosCloser() {
  const { voltar } = useNavegacao();
  const { config } = useConfiguracao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('closer:produto:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfigCloser | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const edicao = useModoEdicao(original ?? VAZIO);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(await lerConfig(config.closer.marcos, config.closer.prazoPosVenda));
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  const { produtos, motivos, marcos: marcosVisiveis, prazo, caminho } = edicao.editando ? edicao.rascunho : (original ?? VAZIO);

  async function salvar(mudanca: (a: ConfigCloser) => ConfigCloser = (a) => a): Promise<boolean> {
    const novo = mudanca(edicao.rascunho);
    const faltas: Record<string, string> = {};
    novo.produtos.forEach((p, i) => {
      if (p.nome.trim().length < 2)
        faltas[`produtos.${i}.nome`] = 'De 2 a 60 caracteres.';
      if (!(parsearMoedaBrl(p.valor) > 0))
        faltas[`produtos.${i}.valor`] = 'Informe o valor.';
    });
    novo.motivos.forEach((m, i) => {
      if (m.rotulo.trim().length < 2) faltas[`motivos.${i}.rotulo`] = 'De 2 a 80 caracteres.';
    });
    const marcos = novo.marcos.map((m) => Number(m.trim()));
    marcos.forEach((m, i) => {
      if (!Number.isInteger(m) || m < 1 || m > 300) faltas[`marcos.${i}`] = 'De 1 a 300.';
      else if (i > 0 && m <= marcos[i - 1]) faltas[`marcos.${i}`] = 'Maior que o anterior.';
    });
    if (!marcos.length) faltas.marcos = 'Informe um marco.';
    const dias = Number(novo.prazo.trim());
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) faltas.prazo = 'De 1 a 365 dias.';
    if (Object.keys(faltas).length) {
      edicao.definirErros(faltas);
      return false;
    }

    return edicao.executarSalvamento(async () => {
      await servicoProdutosApi.salvar(
        novo.produtos.map(({ chave: _chave, ...p }) => ({
          ...p,
          nome: p.nome.trim(),
          valor: parsearMoedaBrl(p.valor),
        })),
      );
      await servicoProdutosApi.salvarMotivos(novo.motivos.map((m) => ({ ...m, rotulo: m.rotulo.trim() })));
      const salvos = await servicoMetasApi.salvarMarcos(marcos);
      const prazoSalvo = await servicoVendasApi.salvarPrazo(dias);
      await servicoVendasApi.salvarCaminho(novo.caminho);
      await recarregarSessao();
      const recarregados = await lerConfig(salvos, prazoSalvo);
      definirOriginal(recarregados);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return recarregados;
    });
  }

  const comuns = { erros: edicao.erros, limparErro: edicao.limparErro };

  return (
    <PaginaConfiguracao
      trilha={['Canal Closer']}
      aoVoltar={voltar}
      grupos={GRUPOS}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {(secao) =>
        secao === 'produtos' ? (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Produtos"
            tipo="Produto"
            vazio="Nenhum produto"
            lista="produtos"
            nome={(p) => p.nome}
            itens={produtos}
            cartao={cartao('produtos')}
            mudarLista={(f) => edicao.atualizar((a) => ({ ...a, produtos: f(a.produtos) }))}
            novo={(chave) => ({ chave, nome: '', valor: '', setor: 'defeso' as SetorProduto, ativo: true })}
            linha={(p) => ({ icone: 'handshake', apoio: formatarMoedaBrl(parsearMoedaBrl(p.valor)) })}
            destaque={(p) => (
              <div className="mt-2">
                <p className="rotulo">Valor</p>
                <Dinheiro valor={parsearMoedaBrl(p.valor)} />
              </div>
            )}
            leitura={(p) => <CampoLeitura rotulo="Setor" valor={ROTULO_SETOR_PRODUTO[p.setor]} />}
            edicao={(p, ed) => (
              <>
                <Campo
                  rotulo="Nome"
                  obrigatorio
                  maxCaracteres={60}
                  autoFocus
                  disabled={ed.salvando}
                  valor={p.nome}
                  aoMudar={(nome) => ed.mudar({ nome })}
                  erro={ed.erro('nome')}
                />
                <Campo rotulo="Valor" obrigatorio tipo="moeda" disabled={ed.salvando} valor={p.valor} aoMudar={(valor) => ed.mudar({ valor })} erro={ed.erro('valor')} />
                <Selecao
                  rotulo="Setor"
                  obrigatorio
                  disabled={ed.salvando}
                  valor={p.setor}
                  aoMudar={(setor) => ed.mudar({ setor: setor as SetorProduto })}
                  opcoes={(Object.keys(ROTULO_SETOR_PRODUTO) as SetorProduto[]).map((s) => ({ valor: s, rotulo: ROTULO_SETOR_PRODUTO[s] }))}
                  erro={ed.erro('setor')}
                />
              </>
            )}
          />
        ) : secao === 'motivos' ? (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Motivos de desqualificação"
            tipo="Motivo"
            vazio="Nenhum motivo"
            lista="motivos"
            fixo={MOTIVO_DIVERSO.rotulo}
            itens={motivos}
            cartao={cartao('motivos')}
            mudarLista={(f) => edicao.atualizar((a) => ({ ...a, motivos: f(a.motivos) }))}
            novo={(chave) => ({ chave, rotulo: '', ativo: true })}
            remover={(chave) => salvar((a) => ({ ...a, motivos: a.motivos.filter((x) => x.chave !== chave) }))}
          />
        ) : secao === 'caminho' ? (
          <MesaFormulario>
            <CartaoEditavel {...cartao('caminho')} titulo="Caminho da venda">
              <ol className="closer-caminho">
                {MOMENTOS.map((m) => (
                  <li key={m.id}>
                    <span className="nova-bola">
                      <Icone nome={m.icone} tamanho={17} />
                    </span>
                    <p>{m.quando}</p>
                    <Icone nome="arrow-right" tamanho={16} />
                    {cartao('caminho').editando ? (
                      <Selecao
                        aria-label={`${m.quando}: vai para`}
                        disabled={edicao.salvando}
                        valor={caminho[m.id]}
                        aoMudar={(v) => {
                          edicao.atualizar((a) => ({ ...a, caminho: { ...a.caminho, [m.id]: v as EtapaVenda } }));
                          edicao.limparErro(`caminho.${m.id}`);
                        }}
                        opcoes={OPCOES_CAMINHO[m.id].map((e) => ({ valor: e, rotulo: ROTULO_ETAPA[e] }))}
                        erro={edicao.erros[`caminho.${m.id}`]}
                      />
                    ) : (
                      <strong>{ROTULO_ETAPA[caminho[m.id]]}</strong>
                    )}
                  </li>
                ))}
              </ol>
            </CartaoEditavel>
          </MesaFormulario>
        ) : (
          <MesaFormulario>
            <CartaoEditavel
              {...cartao('marcos')}
              titulo="Marcos da meta"
              acoesCabecalho={
                cartao('marcos').editando && marcosVisiveis.length < 6 ? (
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="plus"
                    disabled={edicao.salvando}
                    onClick={() => edicao.atualizar((atual) => ({ ...atual, marcos: [...atual.marcos, ''] }))}
                  >
                    Marco
                  </Botao>
                ) : undefined
              }
            >
              {cartao('marcos').editando ? (
                <div className="flex flex-wrap items-start gap-3">
                  {marcosVisiveis.map((m, i) => (
                    <div key={i} className="flex items-start gap-1">
                      <Campo
                        aria-label={`Marco ${i + 1} (%)`}
                        tipo="numero"
                        className="w-24"
                        disabled={edicao.salvando}
                        valor={m}
                        aoMudar={(v) => {
                          edicao.atualizar((atual) => ({ ...atual, marcos: atual.marcos.map((x, k) => (k === i ? v : x)) }));
                          edicao.limparErro(`marcos.${i}`, 'marcos');
                        }}
                        erro={edicao.erros[`marcos.${i}`]}
                      />
                      {marcosVisiveis.length > 1 && (
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="trash"
                          apenasIcone
                          aria-label={`Remover marco ${m || i + 1}`}
                          disabled={edicao.salvando}
                          onClick={() => edicao.atualizar((atual) => ({ ...atual, marcos: atual.marcos.filter((_, k) => k !== i) }))}
                        />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm tabular-nums text-texto">{marcosVisiveis.map((m) => `${m}%`).join(' · ')}</p>
              )}
              {edicao.erros.marcos && (
                <p role="alert" className="mt-2 text-sm text-perigo">
                  {edicao.erros.marcos}
                </p>
              )}
            </CartaoEditavel>
            <CartaoEditavel {...cartao('prazo')} titulo="Prazo do pós-venda">
              {cartao('prazo').editando ? (
                <Campo
                  rotulo="Dias desde a assinatura"
                  tipo="numero"
                  className="w-48"
                  disabled={edicao.salvando}
                  valor={prazo}
                  aoMudar={(v) => {
                    edicao.atualizar((atual) => ({ ...atual, prazo: v }));
                    edicao.limparErro('prazo');
                  }}
                  erro={edicao.erros.prazo}
                />
              ) : (
                <CampoLeitura rotulo="Dias desde a assinatura" valor={prazo} tabular />
              )}
            </CartaoEditavel>
          </MesaFormulario>
        )
      }
    </PaginaConfiguracao>
  );
}
