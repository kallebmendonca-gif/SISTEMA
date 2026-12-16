import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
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
  EstadoVazio,
  ListaCamposLeitura,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { servicoVendasApi } from '../servicos/servicoVendasApi';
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
  produtos: ProdutoEditavel[];
  motivos: MotivoEditavel[];
  /** marcos da barra de meta, em % */
  marcos: string[];
  /** dias desde a assinatura para a venda chegar ao setor */
  prazo: string;
}
const VAZIO: ConfigCloser = { produtos: [], motivos: [], marcos: [], prazo: '' };

async function lerConfig(marcos: number[], prazo: number): Promise<ConfigCloser> {
  const [produtos, motivos] = await Promise.all([servicoProdutosApi.listar(), servicoProdutosApi.listarMotivos()]);
  return {
    produtos: produtos.map((p) => ({ ...p, valor: formatarNumeroParaCampoMoeda(p.valor) })),
    motivos,
    marcos: marcos.map(String),
    prazo: String(prazo),
  };
}

/** Configurações do Canal Closer: produtos (nome, valor, setor), motivos de desqualificação, marcos da meta e prazo do pós-venda. */
export default function TelaProdutosCloser() {
  const { voltar } = useNavegacao();
  const { config } = useConfiguracao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('closer:produto:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfigCloser | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const edicao = useModoEdicao(original ?? VAZIO);
  const contadorNovo = useRef(0);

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

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!original) return <EstadoCarregando />;

  const { produtos, motivos, marcos: marcosVisiveis, prazo } = edicao.editando ? edicao.rascunho : original;

  const mudar = (i: number, m: Partial<ProdutoEditavel>) => {
    edicao.atualizar((atual) => ({
      ...atual,
      produtos: atual.produtos.map((p, k) => (k === i ? { ...p, ...m } : p)),
    }));
    edicao.limparErro(...Object.keys(m).map((c) => `produtos.${i}.${c}`));
  };
  const mudarMotivo = (i: number, m: Partial<MotivoEditavel>) => {
    edicao.atualizar((atual) => ({
      ...atual,
      motivos: atual.motivos.map((x, k) => (k === i ? { ...x, ...m } : x)),
    }));
    edicao.limparErro(`motivos.${i}.rotulo`, 'motivos');
  };

  async function salvar() {
    const faltas: Record<string, string> = {};
    edicao.rascunho.produtos.forEach((p, i) => {
      if (p.nome.trim().length < 2)
        faltas[`produtos.${i}.nome`] = 'De 2 a 60 caracteres.';
      if (!(parsearMoedaBrl(p.valor) > 0))
        faltas[`produtos.${i}.valor`] = 'Informe o valor.';
    });
    edicao.rascunho.motivos.forEach((m, i) => {
      if (m.rotulo.trim().length < 2) faltas[`motivos.${i}.rotulo`] = 'De 2 a 80 caracteres.';
    });
    const marcos = edicao.rascunho.marcos.map((m) => Number(m.trim()));
    marcos.forEach((m, i) => {
      if (!Number.isInteger(m) || m < 1 || m > 300) faltas[`marcos.${i}`] = 'De 1 a 300.';
      else if (i > 0 && m <= marcos[i - 1]) faltas[`marcos.${i}`] = 'Maior que o anterior.';
    });
    if (!marcos.length) faltas.marcos = 'Informe um marco.';
    const dias = Number(edicao.rascunho.prazo.trim());
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) faltas.prazo = 'De 1 a 365 dias.';
    if (Object.keys(faltas).length) {
      edicao.definirErros(faltas);
      return;
    }

    await edicao.executarSalvamento(async (rascunho) => {
      await servicoProdutosApi.salvar(
        rascunho.produtos.map((p) => ({
          ...p,
          nome: p.nome.trim(),
          valor: parsearMoedaBrl(p.valor),
        })),
      );
      await servicoProdutosApi.salvarMotivos(rascunho.motivos.map((m) => ({ ...m, rotulo: m.rotulo.trim() })));
      const salvos = await servicoMetasApi.salvarMarcos(marcos);
      const prazoSalvo = await servicoVendasApi.salvarPrazo(dias);
      await recarregarSessao();
      const recarregados = await lerConfig(salvos, prazoSalvo);
      definirOriginal(recarregados);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return recarregados;
    });
  }

  const novo = () =>
    edicao.atualizar((atual) => ({
      ...atual,
      produtos: [...atual.produtos, { nome: '', valor: '', setor: 'defeso', ativo: true }],
    }));

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Canal Closer · Configuração"
        trilha={['Início', 'Canal Closer', 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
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

      <Cartao
        className={
          edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined
        }
      >
        <CabecalhoCartao
          titulo="Produtos"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                onClick={novo}
                disabled={edicao.salvando}
              >
                Produto
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {produtos.length === 0 ? (
            <EstadoVazio icone="handshake" titulo="Nenhum produto" />
          ) : edicao.editando ? (
            <div className="divide-y divide-borda">
              {produtos.map((p, i) => (
                <div
                  key={p.id ?? `novo-${i}`}
                  className={`grid grid-cols-1 items-start gap-3 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] ${
                    p.ativo ? '' : 'opacity-60'
                  }`}
                >
                  <Campo
                    rotulo="Nome"
                    obrigatorio
                    caixa="livre"
                    maxCaracteres={60}
                    disabled={edicao.salvando}
                    valor={p.nome}
                    aoMudar={(nome) => mudar(i, { nome })}
                    erro={edicao.erros[`produtos.${i}.nome`]}
                  />
                  <Campo
                    rotulo="Valor"
                    obrigatorio
                    tipo="moeda"
                    disabled={edicao.salvando}
                    valor={p.valor}
                    aoMudar={(valor) => mudar(i, { valor })}
                    erro={edicao.erros[`produtos.${i}.valor`]}
                  />
                  <Selecao
                    rotulo="Setor"
                    obrigatorio
                    disabled={edicao.salvando}
                    valor={p.setor}
                    aoMudar={(setor) =>
                      mudar(i, { setor: setor as SetorProduto })
                    }
                    opcoes={(
                      Object.keys(ROTULO_SETOR_PRODUTO) as SetorProduto[]
                    ).map((s) => ({
                      valor: s,
                      rotulo: ROTULO_SETOR_PRODUTO[s],
                    }))}
                    erro={edicao.erros[`produtos.${i}.setor`]}
                  />
                  <div className="flex h-full items-end pb-2">
                    <Alternador
                      rotulo="Ativo"
                      ligado={p.ativo}
                      desabilitado={edicao.salvando}
                      aoMudar={(ativo) => mudar(i, { ativo })}
                    />
                  </div>
                  <div className="flex h-full items-end pb-1">
                    {!p.id && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label="Remover produto"
                        disabled={edicao.salvando}
                        onClick={() =>
                          edicao.atualizar((atual) => ({
                            ...atual,
                            produtos: atual.produtos.filter((_, k) => k !== i),
                          }))
                        }
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-borda">
              {produtos.map((p, i) => (
                <li
                  key={p.id ?? `leitura-${i}`}
                  className={`py-3 first:pt-0 last:pb-0 ${p.ativo ? '' : 'opacity-60'}`}
                >
                  <ListaCamposLeitura colunas={4}>
                    <CampoLeitura rotulo="Nome" valor={p.nome} destaque />
                    <CampoLeitura
                      rotulo="Valor"
                      valor={formatarMoedaBrl(parsearMoedaBrl(p.valor))}
                      tabular
                    />
                    <CampoLeitura
                      rotulo="Setor"
                      valor={ROTULO_SETOR_PRODUTO[p.setor]}
                    />
                    <CampoLeitura
                      rotulo="Situação"
                      valor={
                        <Selo tom={p.ativo ? 'sucesso' : 'neutro'} semIcone>
                          {p.ativo ? 'Ativo' : 'Inativo'}
                        </Selo>
                      }
                    />
                  </ListaCamposLeitura>
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
      </Cartao>

      <CartaoListaEditavel
        titulo="Motivos de desqualificação"
        rotuloItem="Motivo"
        itens={motivos}
        editando={edicao.editando}
        salvando={edicao.salvando}
        erroItem={(i) => edicao.erros[`motivos.${i}.rotulo`]}
        erroLista={edicao.erros.motivos}
        itemFixo={MOTIVO_DIVERSO.rotulo}
        aoAdicionar={() =>
          edicao.atualizar((atual) => ({
            ...atual,
            motivos: [...atual.motivos, { chave: `novo:${++contadorNovo.current}`, rotulo: '', ativo: true }],
          }))
        }
        aoMudarRotulo={(i, rotulo) => mudarMotivo(i, { rotulo })}
        aoMudarAtivo={(i, ativo) => mudarMotivo(i, { ativo })}
        aoRemover={(i) =>
          edicao.atualizar((atual) => ({ ...atual, motivos: atual.motivos.filter((_, k) => k !== i) }))
        }
      />

      <Cartao className={edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined}>
        <CabecalhoCartao
          titulo="Marcos da meta"
          acoes={
            edicao.editando && marcosVisiveis.length < 6 ? (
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
        />
        <CorpoCartao>
          {edicao.editando ? (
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
                      onClick={() =>
                        edicao.atualizar((atual) => ({ ...atual, marcos: atual.marcos.filter((_, k) => k !== i) }))
                      }
                    />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {marcosVisiveis.map((m) => (
                <Selo key={m} tom="neutro" semIcone>
                  {m}%
                </Selo>
              ))}
            </div>
          )}
          {edicao.erros.marcos && (
            <p role="alert" className="mt-2 text-sm text-perigo">
              {edicao.erros.marcos}
            </p>
          )}
        </CorpoCartao>
      </Cartao>

      <Cartao className={edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined}>
        <CabecalhoCartao titulo="Prazo do pós-venda" />
        <CorpoCartao>
          {edicao.editando ? (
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
            <p className="text-sm text-texto">{prazo} dias</p>
          )}
        </CorpoCartao>
      </Cartao>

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
