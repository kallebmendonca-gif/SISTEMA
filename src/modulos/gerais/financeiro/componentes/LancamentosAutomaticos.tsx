import { CartaoEditavel, Coluna, Colunas, Selecao, TituloSecao } from '../../../../design-system';
import type { EdicaoCartao } from '../../../../design-system';
import { FORMAS_RECEBIMENTO, nomeConta, opcoesCategorias } from '../servicos/codigosFinanceiro';
import type { ConfiguracaoFinanceiro } from '../tipos';

interface Linha {
  /** o campo no servidor, também o do erro */
  campo: string;
  rotulo: string;
  valor: string | null | undefined;
  /** o que vale sem escolha; sem isto, falta definir */
  semEscolha?: string;
  opcoes: Array<{ valor: string; rotulo: string }>;
  mudar: (cfg: ConfiguracaoFinanceiro, v: string) => ConfiguracaoFinanceiro;
}

export interface PropriedadesLancamentosAutomaticos {
  cfg: ConfiguracaoFinanceiro;
  entra: EdicaoCartao;
  sai: EdicaoCartao;
  erros: Record<string, string>;
  atualizar: (mudar: (atual: ConfiguracaoFinanceiro) => ConfiguracaoFinanceiro) => void;
  limparErro: (campo: string) => void;
}

type Mapa = 'contaPorForma' | 'categoriaPorModulo' | 'categoriaPorParte' | 'categoriaPorFolha';

/** para onde vai, sozinho, o que o escritório recebe e o que ele tem a pagar */
export function LancamentosAutomaticos({ cfg, entra, sai, erros, atualizar, limparErro }: PropriedadesLancamentosAutomaticos) {
  const ativas = (lista: Array<{ id?: string; rotulo: string; ativo: boolean }>) =>
    lista.filter((x) => x.id && x.ativo).map((x) => ({ valor: x.id!, rotulo: x.rotulo }));
  const receitas = opcoesCategorias(cfg, 'receita');
  const gastos = opcoesCategorias(cfg, 'despesa');
  const doMapa = (mapa: Mapa, id: string, rotulo: string, opcoes: Linha['opcoes'], semEscolha?: string): Linha => ({
    campo: `${mapa}.${id}`,
    rotulo,
    valor: cfg[mapa][id],
    semEscolha,
    opcoes,
    mudar: (a, v) => ({ ...a, [mapa]: { ...a[mapa], [id]: v } }),
  });
  // o escolhido que foi desativado sai das opções, mas continua com nome
  const nomeDe = (id: string) => {
    const categoria = cfg.categorias.find((c) => c.id === id);
    return categoria ? nomeConta(categoria) : [...cfg.contas, ...cfg.centros].find((x) => x.id === id)?.rotulo;
  };

  const secao = (titulo: string, linhas: Linha[], editando: boolean, salvando: boolean) => (
    <section className="space-y-1">
      <TituloSecao>{titulo}</TituloSecao>
      <dl>
        {linhas.map((l) => {
          const nome = l.valor ? nomeDe(l.valor) : undefined;
          return (
            <div key={l.campo} className="grid grid-cols-[minmax(0,4fr)_minmax(0,5fr)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3 py-1.5 text-sm">
              <dt className="break-words text-texto-suave">{l.rotulo}</dt>
              <dd className="min-w-0">
                {editando ? (
                  <Selecao
                    aria-label={`${titulo}: ${l.rotulo}`}
                    disabled={salvando}
                    valor={l.valor ?? ''}
                    aoMudar={(v) => {
                      atualizar((a) => l.mudar(a, v));
                      limparErro(l.campo);
                    }}
                    opcoes={[{ valor: '', rotulo: l.semEscolha ?? 'A definir' }, ...l.opcoes]}
                    erro={erros[l.campo]}
                  />
                ) : nome ? (
                  <span className="font-medium text-texto">{nome}</span>
                ) : (
                  <span className={l.semEscolha ? 'text-texto-suave' : 'font-semibold text-alerta'}>{l.semEscolha ?? 'A definir'}</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );

  const contas = ativas(cfg.contas);
  // o Asaas primeiro: é por onde quase tudo entra; as outras formas são o que veio por fora dele
  const formas = [
    doMapa('contaPorForma', 'asaas', 'Pelo Asaas', contas),
    ...Object.entries(FORMAS_RECEBIMENTO)
      .filter(([id]) => id !== 'asaas')
      .map(([id, nome]) => doMapa('contaPorForma', id, id === 'dinheiro' ? nome : `${nome} fora do Asaas`, contas)),
  ];
  const deUm = (campo: 'categoriaComissoes' | 'centroSede', rotulo: string, opcoes: Linha['opcoes']): Linha => ({
    campo,
    rotulo,
    valor: cfg[campo],
    opcoes,
    mudar: (a, v) => ({ ...a, [campo]: v || null }),
  });

  return (
    <Colunas>
      <Coluna>
        <CartaoEditavel {...entra} titulo="Quando o cliente paga" classNameCorpo="space-y-5">
          {secao('O dinheiro entra na conta', formas, entra.editando, Boolean(entra.salvando))}
          {secao(
            'Os honorários são',
            cfg.modulosRecebimento.map((m) => doMapa('categoriaPorModulo', m.id, m.nome, receitas)),
            entra.editando,
            Boolean(entra.salvando),
          )}
          {secao(
            'O que vem junto é',
            cfg.partesRecebimento.map((p) => doMapa('categoriaPorParte', p.id, p.nome, receitas, 'Igual aos honorários')),
            entra.editando,
            Boolean(entra.salvando),
          )}
        </CartaoEditavel>
      </Coluna>
      <Coluna>
        <CartaoEditavel {...sai} titulo="Quando o escritório paga a equipe" classNameCorpo="space-y-5">
          {secao(
            'O gasto é',
            [
              deUm('categoriaComissoes', 'Comissões', gastos),
              ...cfg.partesFolha.map((p) => doMapa('categoriaPorFolha', p.id, p.nome, gastos)),
            ],
            sai.editando,
            Boolean(sai.salvando),
          )}
          {secao('O centro de custo é', [deUm('centroSede', 'De quem não tem região', ativas(cfg.centros))], sai.editando, Boolean(sai.salvando))}
        </CartaoEditavel>
      </Coluna>
    </Colunas>
  );
}
