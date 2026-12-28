import { CartaoEditavel, Selecao, TituloSecao } from '../../../../design-system';
import type { EdicaoCartao } from '../../../../design-system';
import { FORMAS_MANUAIS, RECEBIMENTO_AUTOMATICO, nomeConta, opcoesCategorias } from '../servicos/codigosFinanceiro';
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
  /** o que o escritório recebe ou o que ele paga à equipe */
  parte: 'entra' | 'sai';
  cartao: EdicaoCartao;
  erros: Record<string, string>;
  atualizar: (mudar: (atual: ConfiguracaoFinanceiro) => ConfiguracaoFinanceiro) => void;
  limparErro: (campo: string) => void;
}

type Mapa = 'contaPorForma' | 'categoriaPorModulo' | 'categoriaPorParte' | 'categoriaPorFolha';

/** para onde vai, sozinho, o que o escritório recebe e o que ele tem a pagar */
export function LancamentosAutomaticos({ cfg, parte, cartao, erros, atualizar, limparErro }: PropriedadesLancamentosAutomaticos) {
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

  const editando = cartao.editando;
  const salvando = Boolean(cartao.salvando);
  const secao = (titulo: string, linhas: Linha[]) => (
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
  const daForma = (f: { id: string; nome: string }) => doMapa('contaPorForma', f.id, f.nome, contas);
  const deUm = (campo: 'categoriaComissoes' | 'categoriaTarifa' | 'centroSede', rotulo: string, opcoes: Linha['opcoes']): Linha => ({
    campo,
    rotulo,
    valor: cfg[campo],
    opcoes,
    mudar: (a, v) => ({ ...a, [campo]: v || null }),
  });

  return parte === 'entra' ? (
    <CartaoEditavel {...cartao} titulo="Recebimentos" classNameCorpo="grid gap-x-12 gap-y-6 xl:grid-cols-2">
      {secao('Recebimento automático', [
        daForma(RECEBIMENTO_AUTOMATICO),
        ...(cfg.categoriaTarifa !== undefined ? [deUm('categoriaTarifa', 'Categoria da tarifa', gastos)] : []),
      ])}
      {secao('Recebimento manual', FORMAS_MANUAIS.map(daForma))}
      {secao('Categoria dos honorários', cfg.modulosRecebimento.map((m) => doMapa('categoriaPorModulo', m.id, m.nome, receitas)))}
      {secao('Categoria dos demais valores', cfg.partesRecebimento.map((p) => doMapa('categoriaPorParte', p.id, p.nome, receitas, 'A mesma dos honorários')))}
    </CartaoEditavel>
  ) : (
    <CartaoEditavel {...cartao} titulo="Pagamentos à equipe" classNameCorpo="grid gap-x-12 gap-y-6 xl:grid-cols-2">
      {secao('Categoria do gasto', [
        deUm('categoriaComissoes', 'Comissões', gastos),
        ...cfg.partesFolha.map((p) => doMapa('categoriaPorFolha', p.id, p.nome, gastos)),
      ])}
      {secao('Centro de custo', [deUm('centroSede', 'Colaboradores sem região', ativas(cfg.centros))])}
    </CartaoEditavel>
  );
}
