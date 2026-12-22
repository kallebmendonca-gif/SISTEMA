import { Bloco, Botao, formatarMoedaBrl, Tabela } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import type { FichaCobranca, ServicoCobranca, TituloCobranca } from '../servicos/servicoCobrancaApi';

interface Grupo {
  chave: string;
  titulo: string;
  detalhe: string;
  servico: ServicoCobranca | null;
  titulos: TituloCobranca[];
}

/** os títulos de cada serviço juntos: quem tem cobrança primeiro; acordos e avulsos no fim */
export function agruparPorServico(ficha: Pick<FichaCobranca, 'servicos' | 'titulos'>): Grupo[] {
  const doServico = ficha.servicos.map((s) => ({
    chave: s.id,
    titulo: s.titulo,
    // o nome do módulo só quando o título do serviço já não o diz
    detalhe: [s.titulo.startsWith(s.moduloNome) ? '' : s.moduloNome, s.numero ?? ''].filter(Boolean).join(' · '),
    servico: s,
    titulos: ficha.titulos.filter((t) => t.servicoId === s.id),
  }));
  const soltos = ficha.titulos.filter((t) => !t.servicoId);
  const outros = [
    { chave: 'acordos', titulo: 'Acordos', titulos: soltos.filter((t) => t.doAcordo) },
    { chave: 'avulsos', titulo: 'Títulos avulsos', titulos: soltos.filter((t) => !t.doAcordo) },
  ].map((g) => ({ ...g, detalhe: '', servico: null }));
  return [
    ...doServico.filter((g) => g.titulos.length > 0),
    ...outros.filter((g) => g.titulos.length > 0),
    ...doServico.filter((g) => g.titulos.length === 0),
  ];
}

/** "Defeso 2024-2025 · parcela 1" dentro do Defeso 2024-2025 é só "Parcela 1" */
export function descricaoNoServico(descricao: string, servico: string): string {
  const inicio = `${servico} · `;
  if (!descricao.startsWith(inicio)) return descricao;
  const resto = descricao.slice(inicio.length);
  return resto.charAt(0).toLocaleUpperCase('pt-BR') + resto.slice(1);
}

export function ServicosDaFicha({
  ficha,
  colunas,
  selecionaveis,
  selecionados,
  aoMudarSelecao,
  aoAbrirTitulo,
  aoIncluirParcelas,
  aoExcluirServico,
}: {
  ficha: FichaCobranca;
  colunas: ColunaTabela<TituloCobranca>[];
  selecionaveis: TituloCobranca[];
  selecionados: string[];
  aoMudarSelecao: (ids: string[]) => void;
  aoAbrirTitulo: (t: TituloCobranca) => void;
  aoIncluirParcelas: (s: ServicoCobranca) => void;
  aoExcluirServico: (s: ServicoCobranca) => void;
}) {
  return (
    <ul className="space-y-3">
      {agruparPorServico(ficha).map((g) => {
        const deve = g.titulos.reduce((a, t) => a + (t.acordoId ? 0 : (t.saldo ?? 0)), 0);
        const pago = g.titulos.reduce((a, t) => a + t.pago, 0);
        const s = g.servico;
        return (
          <Bloco key={g.chave} como="li" disposicao="livre" className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2.5">
              <div className="min-w-0">
                <p className="font-semibold text-texto">{g.titulo}</p>
                {g.detalhe && <p className="text-xs text-texto-suave">{g.detalhe}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {g.titulos.length > 0 ? (
                  <span className="text-sm tabular-nums text-texto-suave">
                    Pago {formatarMoedaBrl(pago)} · Deve <span className="font-semibold text-texto">{formatarMoedaBrl(deve)}</span>
                  </span>
                ) : (
                  <span className="text-sm text-texto-suave">Sem cobrança</span>
                )}
                {s?.podeParcelas && (
                  <Botao variante="secundaria" tamanho="sm" icone="plus" onClick={() => aoIncluirParcelas(s)}>
                    Parcelas
                  </Botao>
                )}
                {s?.podeExcluir && (
                  <Botao variante="fantasma" tamanho="sm" icone="trash" apenasIcone aria-label={`Excluir ${s.titulo}`} onClick={() => aoExcluirServico(s)} />
                )}
              </div>
            </div>
            {g.titulos.length > 0 && (
              <Tabela
                className="rounded-none border-0 border-t"
                contagem={false}
                compacta
                itensPorPagina={12}
                dados={g.titulos.map((t) => ({ ...t, descricao: descricaoNoServico(t.descricao, g.titulo) }))}
                colunas={colunas}
                obterChave={(t) => t.id}
                selecionavel={g.titulos.some((t) => selecionaveis.includes(t))}
                selecionados={selecionados}
                aoMudarSelecao={(ids) => aoMudarSelecao(ids.filter((id) => selecionaveis.some((t) => t.id === id)))}
                aoClicarLinha={(t) => aoAbrirTitulo(ficha.titulos.find((x) => x.id === t.id) ?? t)}
              />
            )}
          </Bloco>
        );
      })}
    </ul>
  );
}
