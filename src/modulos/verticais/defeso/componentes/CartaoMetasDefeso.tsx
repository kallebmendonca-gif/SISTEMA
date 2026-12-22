import { useEffect, useState } from 'react';
import {
  Alternador,
  CabecalhoCartao,
  Campo,
  CampoLeitura,
  Cartao,
  CorpoCartao,
  ListaCamposLeitura,
  Selecao,
  Selo,
  TabelaLivre,
} from '../../../../design-system';
import { formatarDataBr } from '../../../../design-system/utilitarios/mascaras';
import type { Unidade } from '../../../../nucleo/tipos';
import { rotuloCiclo } from '../servicos/codigosDefeso';
import type { CicloEditavel, ConfiguracaoDefesoEditavel, LimitesMetasEditaveis, MetaRegiaoEditavel } from '../tipos';

const LIMITES: Array<{ chave: keyof LimitesMetasEditaveis; campo: string; rotulo: string; sufixo: string }> = [
  { chave: 'noRitmo', campo: 'no_ritmo', rotulo: 'No ritmo', sufixo: '% da meta ou mais' },
  { chave: 'atencao', campo: 'atencao', rotulo: 'Atenção', sufixo: '% da meta ou mais' },
  { chave: 'semanas', campo: 'semanas', rotulo: 'Média recente', sufixo: 'semanas' },
];

const numero = (v: string) => (Number(v) || 0).toLocaleString('pt-BR');
const digitos = (v: string) => v.replace(/\D/g, '').slice(0, 6);

/** Metas por região de um ciclo, dentro da Configuração do Defeso (salva junto com ela). */
export function CartaoMetasDefeso({
  cfg,
  cicloPadrao,
  unidades,
  editando,
  salvando,
  erros,
  aoMudarCiclo,
  aoMudarLimites,
  limparErro,
  className,
}: {
  cfg: ConfiguracaoDefesoEditavel;
  cicloPadrao: string;
  unidades: Unidade[];
  editando: boolean;
  salvando: boolean;
  erros: Record<string, string>;
  aoMudarCiclo: (id: string, m: Partial<CicloEditavel>) => void;
  aoMudarLimites: (m: Partial<LimitesMetasEditaveis>) => void;
  limparErro: (...chaves: string[]) => void;
  className?: string;
}) {
  const [escolhido, definirEscolhido] = useState('');
  const id = [escolhido, cicloPadrao].find((x) => cfg.ciclos.some((c) => c.id === x)) ?? cfg.ciclos[0]?.id ?? '';
  const i = cfg.ciclos.findIndex((c) => c.id === id);
  const ciclo = cfg.ciclos[i];

  // o erro pode estar em outro ciclo: abre o primeiro que tem
  useEffect(() => {
    const com = Object.keys(erros)
      .map((k) => /^ciclos\.(\d+)\.metas/.exec(k)?.[1])
      .filter((n): n is string => n !== undefined)
      .map(Number);
    if (com.length && !com.includes(i)) definirEscolhido(cfg.ciclos[com[0]]?.id ?? '');
  }, [erros]);

  if (!ciclo) return null;

  const daRegiao = (regiaoId: string) => ciclo.metas.find((m) => m.regiaoId === regiaoId);
  const soma = (k: 'meta' | 'saldoInicial') => ciclo.metas.reduce((n, m) => n + (Number(m[k]) || 0), 0).toLocaleString('pt-BR');
  const linhas = editando ? unidades : unidades.filter((u) => Number(daRegiao(u.id)?.meta) > 0 || Number(daRegiao(u.id)?.saldoInicial) > 0);

  function mudar(regiaoId: string, m: Partial<MetaRegiaoEditavel>) {
    const k = ciclo.metas.findIndex((x) => x.regiaoId === regiaoId);
    const metas =
      k >= 0
        ? ciclo.metas.map((x, n) => (n === k ? { ...x, ...m } : x))
        : [...ciclo.metas, { regiaoId, meta: '', saldoInicial: '', prazo: '', ...m }];
    aoMudarCiclo(ciclo.id, { metas });
    limparErro(`ciclos.${i}.metas`, ...['meta', 'saldo_inicial', 'prazo'].map((c) => `ciclos.${i}.metas.${k}.${c}`));
  }

  return (
    <Cartao className={className}>
      <CabecalhoCartao
        titulo="Metas"
        acoes={
          <div className="flex items-center gap-4">
            {editando ? (
              <Alternador
                ariaLabel={`Metas do ciclo ${rotuloCiclo(ciclo.id)} ligadas`}
                ligado={ciclo.metasAtivas}
                desabilitado={salvando}
                aoMudar={(metasAtivas) => {
                  aoMudarCiclo(ciclo.id, { metasAtivas });
                  limparErro(`ciclos.${i}.metas`);
                }}
              />
            ) : (
              <Selo tom={ciclo.metasAtivas ? 'sucesso' : 'neutro'}>{ciclo.metasAtivas ? 'Ligadas' : 'Desligadas'}</Selo>
            )}
            <Selecao
              aria-label="Ciclo das metas"
              className="w-36"
              valor={ciclo.id}
              aoMudar={definirEscolhido}
              opcoes={[...cfg.ciclos].sort((a, b) => b.id.localeCompare(a.id)).map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) }))}
            />
          </div>
        }
      />
      <CorpoCartao className="space-y-5">
        {editando ? (
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
            {LIMITES.map((l) => (
              <div key={l.chave} className="space-y-1.5">
                <span className="block text-sm font-medium text-texto">{l.rotulo}</span>
                <div className="flex items-start gap-2">
                  <Campo
                    aria-label={`${l.rotulo} · ${l.sufixo}`}
                    tipo="numero"
                    className="w-20"
                    disabled={salvando}
                    valor={cfg.metasLimites[l.chave]}
                    aoMudar={(v) => {
                      aoMudarLimites({ [l.chave]: v.replace(/\D/g, '').slice(0, 3) });
                      limparErro(`metas_limites.${l.campo}`);
                    }}
                    erro={erros[`metas_limites.${l.campo}`]}
                  />
                  <span className="whitespace-nowrap pt-2.5 text-sm text-texto-suave">{l.sufixo}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <ListaCamposLeitura colunas={3}>
            {LIMITES.map((l) => (
              <CampoLeitura
                key={l.chave}
                rotulo={l.rotulo}
                valor={`${cfg.metasLimites[l.chave]}${l.sufixo.startsWith('%') ? '' : ' '}${l.sufixo}`}
              />
            ))}
          </ListaCamposLeitura>
        )}

        {erros[`ciclos.${i}.metas`] && (
          <p role="alert" className="text-sm text-perigo">
            {erros[`ciclos.${i}.metas`]}
          </p>
        )}

        {linhas.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhuma meta</p>
        ) : (
          <TabelaLivre>
            <thead>
              <tr>
                <th>Região</th>
                <th className="text-right">Meta</th>
                <th className="text-right">Saldo inicial</th>
                <th>Prazo</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((u) => {
                const m = daRegiao(u.id);
                const erro = (c: string) => erros[`ciclos.${i}.metas.${ciclo.metas.findIndex((x) => x.regiaoId === u.id)}.${c}`];
                return editando ? (
                  <tr key={u.id} className="align-top">
                    <td className="pt-4 text-texto">{u.nome}</td>
                    <td>
                      <Campo
                        aria-label={`Meta ${u.nome}`}
                        tipo="numero"
                        className="ml-auto w-24"
                        disabled={salvando}
                        valor={m?.meta ?? ''}
                        aoMudar={(v) => mudar(u.id, { meta: digitos(v) })}
                        erro={erro('meta')}
                      />
                    </td>
                    <td>
                      <Campo
                        aria-label={`Saldo inicial ${u.nome}`}
                        tipo="numero"
                        className="ml-auto w-24"
                        disabled={salvando}
                        valor={m?.saldoInicial ?? ''}
                        aoMudar={(v) => mudar(u.id, { saldoInicial: digitos(v) })}
                        erro={erro('saldo_inicial')}
                      />
                    </td>
                    <td>
                      <Campo
                        aria-label={`Prazo ${u.nome}`}
                        tipo="data"
                        className="w-40"
                        disabled={salvando}
                        valor={m?.prazo ?? ''}
                        aoMudar={(prazo) => mudar(u.id, { prazo })}
                        erro={erro('prazo')}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={u.id}>
                    <td className="text-texto">{u.nome}</td>
                    <td className="text-right tabular-nums text-texto">{numero(m?.meta ?? '')}</td>
                    <td className="text-right tabular-nums text-texto">{numero(m?.saldoInicial ?? '')}</td>
                    <td className="whitespace-nowrap tabular-nums text-texto">{m?.prazo ? formatarDataBr(m.prazo) : '—'}</td>
                  </tr>
                );
              })}
              <tr className="font-semibold text-texto">
                <td>Total</td>
                <td className="text-right tabular-nums">{soma('meta')}</td>
                <td className="text-right tabular-nums">{soma('saldoInicial')}</td>
                <td />
              </tr>
            </tbody>
          </TabelaLivre>
        )}
      </CorpoCartao>
    </Cartao>
  );
}
