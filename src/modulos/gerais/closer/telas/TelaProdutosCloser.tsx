import { useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Selecao,
  useAviso,
} from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { SetorProduto } from '../../../../nucleo/tipos';
import { formatarNumeroParaCampoMoeda, parsearMoedaBrl } from '../../rh/servicos/regrasEquipe';
import { ROTULO_SETOR_PRODUTO, servicoProdutosApi, type ProdutoEditavel } from '../servicos/servicoProdutosApi';

/** Produtos que o closer vende: nome, valor, setor que atende. Nada é gravado até Salvar. */
export default function TelaProdutosCloser() {
  const { voltar } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ProdutoEditavel[] | null>(null);
  const [produtos, definirProdutos] = useState<ProdutoEditavel[] | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  async function carregar() {
    definirErroCarga(null);
    try {
      const lista = (await servicoProdutosApi.listar()).map((p) => ({ ...p, valor: formatarNumeroParaCampoMoeda(p.valor) }));
      definirOriginal(lista);
      definirProdutos(lista);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!produtos || !original) return <EstadoCarregando />;

  const mudou = JSON.stringify(produtos) !== JSON.stringify(original);

  const mudar = (i: number, m: Partial<ProdutoEditavel>) => {
    definirProdutos(produtos.map((p, k) => (k === i ? { ...p, ...m } : p)));
    definirErros((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !Object.keys(m).some((c) => k === `produtos.${i}.${c}`))));
  };

  async function salvar() {
    if (!produtos) return;
    const faltas: Record<string, string> = {};
    produtos.forEach((p, i) => {
      if (p.nome.trim().length < 2) faltas[`produtos.${i}.nome`] = 'De 2 a 60 caracteres.';
      if (!(parsearMoedaBrl(p.valor) > 0)) faltas[`produtos.${i}.valor`] = 'Informe o valor.';
    });
    definirErros(faltas);
    if (Object.keys(faltas).length) return;
    definirSalvando(true);
    definirErroGeral(null);
    try {
      await servicoProdutosApi.salvar(produtos.map((p) => ({ ...p, nome: p.nome.trim(), valor: parsearMoedaBrl(p.valor) })));
      await recarregarSessao();
      notificar({ tom: 'sucesso', titulo: 'Produtos salvos' });
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      definirErroGeral(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      definirSalvando(false);
    }
  }

  const novo = () =>
    definirProdutos([...produtos, { nome: '', valor: '', setor: 'defeso', ativo: true }]);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Canal Closer · Produtos"
        trilha={['Início', 'Canal Closer', 'Produtos']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={() => (mudou ? definirProdutos(original) : voltar())}>
              {mudou ? 'Descartar' : 'Voltar'}
            </Botao>
            <Botao onClick={() => void salvar()} disabled={!mudou || salvando} carregando={salvando}>
              Salvar
            </Botao>
          </div>
        }
      />

      {erroGeral && <p className="text-sm text-perigo">{erroGeral}</p>}

      <Cartao>
        <CabecalhoCartao
          titulo="Produtos"
          acoes={
            <Botao variante="secundaria" tamanho="sm" icone="plus" onClick={novo} disabled={salvando}>
              Produto
            </Botao>
          }
        />
        <CorpoCartao>
          {produtos.length === 0 ? (
            <EstadoVazio icone="handshake" titulo="Nenhum produto" />
          ) : (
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
                    disabled={salvando}
                    valor={p.nome}
                    aoMudar={(nome) => mudar(i, { nome })}
                    erro={erros[`produtos.${i}.nome`]}
                  />
                  <Campo
                    rotulo="Valor"
                    obrigatorio
                    tipo="moeda"
                    disabled={salvando}
                    valor={p.valor}
                    aoMudar={(valor) => mudar(i, { valor })}
                    erro={erros[`produtos.${i}.valor`]}
                  />
                  <Selecao
                    rotulo="Setor"
                    obrigatorio
                    disabled={salvando}
                    valor={p.setor}
                    aoMudar={(setor) => mudar(i, { setor: setor as SetorProduto })}
                    opcoes={(Object.keys(ROTULO_SETOR_PRODUTO) as SetorProduto[]).map((s) => ({
                      valor: s,
                      rotulo: ROTULO_SETOR_PRODUTO[s],
                    }))}
                    erro={erros[`produtos.${i}.setor`]}
                  />
                  <div className="flex h-full items-end pb-2">
                    <Alternador
                      rotulo="Ativo"
                      ligado={p.ativo}
                      desabilitado={salvando}
                      aoMudar={(ativo) => mudar(i, { ativo })}
                    />
                  </div>
                  <div className="flex h-full items-end pb-1">
                    {/* produto já salvo só se desativa: as vendas continuam apontando para ele */}
                    {!p.id && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label="Remover produto"
                        disabled={salvando}
                        onClick={() => definirProdutos(produtos.filter((_, k) => k !== i))}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CorpoCartao>
      </Cartao>
    </div>
  );
}
