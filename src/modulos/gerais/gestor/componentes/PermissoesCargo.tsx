import { useMemo } from 'react';
import { Alternador, Bloco, Caixa, Dica, Selecao } from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import type { EscopoPermissao } from '../../../../nucleo/tipos';
import {
  alternarSecao,
  DESCRICAO_ESCOPO_PERMISSAO,
  escopoPadraoPermitidoParaUsuario,
  escoposPermitidosParaUsuario,
  ROTULO_ESCOPO_PERMISSAO,
  secaoLigada,
} from '../servicos/regrasGestor';
import type { GrupoCatalogoPermissoes } from '../servicos/regrasGestor';

export type PermissoesMarcadas = Record<string, EscopoPermissao>;
const ALCANCES = ['proprios', 'minhas-unidades', 'todas'] as const;

/** o que o cargo pode, módulo a módulo; só os módulos em que ele pode algo */
export function PermissoesLeitura({ catalogo, marcadas }: { catalogo: GrupoCatalogoPermissoes[]; marcadas: PermissoesMarcadas }) {
  const grupos = catalogo
    .map((g) => ({ ...g, permissoes: g.permissoes.filter((p) => marcadas[p.chave]) }))
    .filter((g) => g.permissoes.length > 0);
  if (!grupos.length) return <p className="text-sm text-texto-suave">Nenhuma permissão</p>;
  return (
    <div className="gap-8 [columns:17rem]">
      {grupos.map((g) => (
        <section key={g.moduloId} className="mb-4 break-inside-avoid">
          <h4 className="mb-1 text-sm font-semibold">{g.moduloNome}</h4>
          <ul className="divide-y divide-borda/60">
            {g.permissoes.map((p) => (
              <li key={p.chave} className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
                <span>{p.rotulo}</span>
                <span className="shrink-0 text-xs text-texto-suave">{ROTULO_ESCOPO_PERMISSAO[marcadas[p.chave]]}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** marcar o que o cargo pode e o alcance de cada permissão, só até onde vai quem está dando */
export function PermissoesEdicao({
  catalogo,
  marcadas,
  desabilitado,
  erro,
  aoMudar,
}: {
  catalogo: GrupoCatalogoPermissoes[];
  marcadas: PermissoesMarcadas;
  desabilitado: boolean;
  erro?: string;
  aoMudar: (marcadas: PermissoesMarcadas) => void;
}) {
  const usuario = useUsuarioAtual();
  const alcances = useMemo(
    () => new Map(catalogo.flatMap((g) => [g.chaveEntrada, ...g.permissoes.map((p) => p.chave)]).map((c) => [c, escoposPermitidosParaUsuario(usuario, c)])),
    [catalogo, usuario],
  );
  const permitidos = (chave: string) => alcances.get(chave) ?? [];

  function alternar(chave: string, marcar: boolean) {
    const proximas = { ...marcadas };
    if (marcar) proximas[chave] = escopoPadraoPermitidoParaUsuario(usuario, chave);
    else delete proximas[chave];
    aoMudar(proximas);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium">Permissões</p>
          <Dica rotulo="Alcance das permissões">
            <ul className="space-y-1.5">
              {ALCANCES.map((e) => (
                <li key={e}>
                  <span className="font-semibold">{ROTULO_ESCOPO_PERMISSAO[e]}:</span> {DESCRICAO_ESCOPO_PERMISSAO[e]}
                </li>
              ))}
            </ul>
          </Dica>
        </div>
        {/* o mesmo alcance em todas as marcadas, onde quem edita pode dar esse alcance */}
        <Selecao
          aria-label="Alcance de todas as marcadas"
          placeholder="Alcance de todas"
          className="w-full sm:w-52"
          valor=""
          disabled={desabilitado || Object.keys(marcadas).length === 0}
          opcoes={ALCANCES.map((e) => ({ valor: e, rotulo: ROTULO_ESCOPO_PERMISSAO[e] }))}
          aoMudar={(v) =>
            v &&
            aoMudar(
              Object.fromEntries(Object.entries(marcadas).map(([c, e]) => [c, permitidos(c).includes(v as EscopoPermissao) ? (v as EscopoPermissao) : e])),
            )
          }
        />
      </div>
      {erro && (
        <p role="alert" className="text-xs text-perigo">
          {erro}
        </p>
      )}
      {catalogo.map((g) => (
        <Bloco key={g.moduloId} disposicao="pilha" suave>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">{g.moduloNome}</p>
            {!g.paraTodos && (
              <Alternador
                ariaLabel={`Mostrar ${g.moduloNome} no menu`}
                ligado={secaoLigada(marcadas, g)}
                desabilitado={desabilitado || permitidos(g.chaveEntrada).length === 0}
                aoMudar={(ligar) => aoMudar(alternarSecao(marcadas, g, ligar, escopoPadraoPermitidoParaUsuario(usuario, g.chaveEntrada)))}
              />
            )}
          </div>
          {(g.paraTodos || g.permissoes.some((p) => marcadas[p.chave])) && (
            <div className="divide-y divide-borda/60">
              {g.permissoes.map((p) => {
                const escopo = marcadas[p.chave];
                const travado = desabilitado || permitidos(p.chave).length === 0;
                const opcoes = escopo && !permitidos(p.chave).includes(escopo) ? [...permitidos(p.chave), escopo] : permitidos(p.chave);
                return (
                  <div key={p.chave} className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <Caixa rotulo={p.rotulo} marcado={Boolean(escopo)} desabilitado={travado} aoMudar={(v) => alternar(p.chave, v)} />
                    {escopo && (
                      <Selecao
                        aria-label={`Alcance de ${p.rotulo}`}
                        title={DESCRICAO_ESCOPO_PERMISSAO[escopo]}
                        className="w-full shrink-0 sm:w-44"
                        valor={escopo}
                        disabled={travado}
                        opcoes={opcoes.map((e) => ({ valor: e, rotulo: ROTULO_ESCOPO_PERMISSAO[e] }))}
                        aoMudar={(v) => aoMudar({ ...marcadas, [p.chave]: v as EscopoPermissao })}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Bloco>
      ))}
    </div>
  );
}
