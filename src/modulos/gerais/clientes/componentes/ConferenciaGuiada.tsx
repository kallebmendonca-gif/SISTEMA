import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AreaTexto, Botao, Icone, juntarClasses } from '../../../../design-system';
import {
  camposDoItem,
  conferirNoTexto,
  motivoDivergencia,
  prepararTexto,
  rotuloCampo,
  valorCampo,
} from '../servicos/camposConferencia';
import { useTextoDocumentos } from '../servicos/useTextoDocumentos';
import type { CadastroApp, ItemChecklistApp, OrigemAcervo, SituacaoItemValidacao } from '../tipos';
import { Acervo } from './Acervo';

const MOTIVO_MINIMO = 3;
const FINAL = '__final';

/** campos que o motivo gerado cita ("Nascimento e Mãe divergem do documento" → nascimento, nomeMae) */
export function camposNoMotivo(motivo: string | null, campos: string[]): string[] {
  const texto = (motivo ?? '').trim();
  if (!/diverg(e|em) do documento$/.test(texto)) return [];
  const lista = texto.replace(/ diverg(e|em) do documento$/, '');
  const nomes = lista.split(/, | e /);
  return campos.filter((c) => nomes.includes(rotuloCampo(c)));
}

/** o próximo item pendente depois do atual (dá a volta); sem nenhum, a etapa final */
export function proximaEtapa(itens: Pick<ItemChecklistApp, 'id' | 'situacao'>[], atual: string): string {
  const i = itens.findIndex((x) => x.id === atual);
  const ordem = [...itens.slice(i + 1), ...itens.slice(0, Math.max(i, 0))];
  return ordem.find((x) => x.situacao === 'pendente')?.id ?? FINAL;
}

export interface PropriedadesConferenciaGuiada {
  cadastro: CadastroApp;
  itens: ItemChecklistApp[];
  aoMudar: (itens: ItemChecklistApp[]) => void;
  erros?: Record<string, string>;
  desabilitado?: boolean;
  origemAcervo: OrigemAcervo;
  /** a última etapa: o serviço e o resto do cadastro */
  rotuloFinal: string;
  final: ReactNode;
}

/** Conferência um item por vez: o documento ao lado dos campos que ele prova. */
export function ConferenciaGuiada({
  cadastro,
  itens,
  aoMudar,
  erros: errosEnvio = {},
  desabilitado,
  origemAcervo,
  rotuloFinal,
  final,
}: PropriedadesConferenciaGuiada) {
  const etapaInicial = () =>
    itens.find((i) => i.situacao === 'pendente')?.id ?? (desabilitado ? (itens[0]?.id ?? FINAL) : FINAL);
  const divergentesIniciais = () => Object.fromEntries(itens.map((i) => [i.id, camposNoMotivo(i.motivo, camposDoItem(i))]));
  const [etapa, definirEtapa] = useState<string>(etapaInicial);
  const [divergentes, definirDivergentes] = useState<Record<string, string[]>>(divergentesIniciais);
  // os itens podem chegar depois do primeiro desenho: aí a etapa começa no primeiro pendente
  const comecou = useRef(itens.length > 0);
  useEffect(() => {
    if (comecou.current || itens.length === 0) return;
    comecou.current = true;
    definirEtapa(etapaInicial());
    definirDivergentes(divergentesIniciais());
  }, [itens]); // eslint-disable-line react-hooks/exhaustive-deps
  const [errosLocais, definirErros] = useState<Record<string, string>>({});
  const erros = { ...errosEnvio, ...errosLocais };
  const motivoRef = useRef<HTMLTextAreaElement>(null);
  const [focarMotivo, definirFocarMotivo] = useState(0);

  const item = itens.find((i) => i.id === etapa) ?? null;
  const campos = useMemo(() => (item ? camposDoItem(item) : []), [item]);
  // o texto do documento (PDF pesquisável do APP): cada campo é procurado nele
  const { texto: textoDocumento } = useTextoDocumentos(origemAcervo, campos.length && item ? item.documentos : []);
  const documentoLido = useMemo(() => (textoDocumento ? prepararTexto(textoDocumento) : null), [textoDocumento]);

  useEffect(() => {
    if (focarMotivo) motivoRef.current?.focus();
  }, [focarMotivo]);

  function trocar(id: string, mudanca: Partial<ItemChecklistApp>) {
    aoMudar(itens.map((i) => (i.id === id ? { ...i, ...mudanca } : i)));
    definirErros(({ [id]: _, ...resto }) => resto);
  }

  function marcar(alvo: ItemChecklistApp, situacao: Exclude<SituacaoItemValidacao, 'pendente'>) {
    if (situacao === 'aprovado') {
      const novos = itens.map((i) => (i.id === alvo.id ? { ...i, situacao: 'aprovado' as const, motivo: null } : i));
      aoMudar(novos);
      definirDivergentes((d) => ({ ...d, [alvo.id]: [] }));
      definirErros(({ [alvo.id]: _, ...resto }) => resto);
      definirEtapa(proximaEtapa(novos, alvo.id));
      return;
    }
    trocar(alvo.id, { situacao: 'reprovado', motivo: alvo.motivo ?? '' });
    definirFocarMotivo((n) => n + 1);
  }

  /** marcar o campo que não confere: reprova o item e escreve o motivo (sem apagar o que foi escrito à mão) */
  function alternarCampo(alvo: ItemChecklistApp, campo: string) {
    const antes = divergentes[alvo.id] ?? [];
    const depois = antes.includes(campo) ? antes.filter((c) => c !== campo) : [...antes, campo];
    const ordenados = camposDoItem(alvo).filter((c) => depois.includes(c));
    const atual = (alvo.motivo ?? '').trim();
    const manual = atual.length > 0 && atual !== motivoDivergencia(antes);
    definirDivergentes((d) => ({ ...d, [alvo.id]: ordenados }));
    if (ordenados.length) trocar(alvo.id, { situacao: 'reprovado', motivo: manual ? alvo.motivo : motivoDivergencia(ordenados) });
    else if (!manual) trocar(alvo.id, { situacao: 'pendente', motivo: null });
  }

  // A aprova e segue, R reprova (fora de campos de texto e de diálogos)
  useEffect(() => {
    if (desabilitado || !item) return;
    function aoTeclar(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[role="dialog"]')) return;
      const tecla = e.key.toLowerCase();
      if (tecla === 'a') {
        e.preventDefault();
        marcar(item!, 'aprovado');
      } else if (tecla === 'r') {
        e.preventDefault();
        marcar(item!, 'reprovado');
      }
    }
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  });

  return (
    <div className="space-y-4">
      {/* trilha: todos os itens com a situação; o clique leva a qualquer um */}
      <nav aria-label="Itens da conferência" className="flex flex-wrap gap-1.5">
        {itens.map((i, n) => (
          <PassoTrilha
            key={i.id}
            numero={n + 1}
            rotulo={i.rotulo}
            situacao={i.situacao}
            ativo={i.id === etapa}
            erro={Boolean(erros[i.id])}
            aoClicar={() => definirEtapa(i.id)}
          />
        ))}
        <PassoTrilha numero={itens.length + 1} rotulo={rotuloFinal} ativo={etapa === FINAL} aoClicar={() => definirEtapa(FINAL)} />
      </nav>

      {!item ? (
        <div className="space-y-4">{final}</div>
      ) : (
        <div
          className={juntarClasses(
            'grid grid-cols-1 items-start gap-4',
            item.documentos.length > 0 && '@3xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]',
          )}
        >
          {item.documentos.length > 0 && (
            <Acervo origem={origemAcervo} documentos={item.documentos} enxuto />
          )}

          <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-borda p-4">
            <header className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold leading-snug">{item.rotulo}</h3>
              <SituacaoItem situacao={item.situacao} />
            </header>

            {campos.length > 0 && (
              <dl className="divide-y divide-borda rounded-xl border border-borda">
                {campos.map((campo) => {
                  const diverge = (divergentes[item.id] ?? []).includes(campo);
                  const valor = valorCampo(cadastro, campo);
                  const noDocumento = documentoLido ? conferirNoTexto(cadastro, campo, documentoLido) : null;
                  return (
                    <div key={campo} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
                      <dt className="text-xs text-texto-suave">{rotuloCampo(campo)}</dt>
                      <dd className={juntarClasses('flex min-w-0 items-center gap-1.5 break-words text-sm font-medium', diverge ? 'text-perigo' : 'text-texto', !valor && 'text-texto-suave')}>
                        <span className="min-w-0">{valor?.trim() ? valor : '—'}</span>
                        {noDocumento === 'confere' && (
                          <span title="Confere com o documento" aria-label="Confere com o documento" className="shrink-0 text-sucesso">
                            <Icone nome="check" tamanho={14} />
                          </span>
                        )}
                        {noDocumento === 'ausente' && (
                          <span title="Não encontrado no documento" aria-label="Não encontrado no documento" className="shrink-0 text-alerta">
                            <Icone nome="alert-triangle" tamanho={14} />
                          </span>
                        )}
                      </dd>
                      {desabilitado ? (
                        diverge ? <Icone nome="x" tamanho={16} className="text-perigo" /> : <span />
                      ) : (
                        <button
                          type="button"
                          aria-pressed={diverge}
                          aria-label={`${rotuloCampo(campo)} diverge`}
                          title="Diverge do documento"
                          onClick={() => alternarCampo(item, campo)}
                          className={juntarClasses(
                            'flex h-7 w-7 items-center justify-center rounded-full border transition-colors',
                            diverge
                              ? 'border-perigo bg-perigo text-white'
                              : item.situacao === 'aprovado'
                                ? 'border-sucesso/40 text-sucesso hover:border-perigo hover:text-perigo'
                                : 'border-borda text-texto-suave hover:border-perigo hover:text-perigo',
                          )}
                        >
                          <Icone nome={diverge || item.situacao !== 'aprovado' ? 'x' : 'check'} tamanho={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </dl>
            )}

            {item.situacao === 'reprovado' &&
              (desabilitado ? (
                item.motivo && <p className="rounded-xl bg-perigo-suave/50 px-3 py-2 text-sm text-perigo">{item.motivo}</p>
              ) : (
                <div
                  onBlur={() => {
                    if ((item.motivo ?? '').trim().length < MOTIVO_MINIMO) definirErros((e) => ({ ...e, [item.id]: 'Escreva o motivo.' }));
                  }}
                >
                  <AreaTexto
                    id={`motivo-${item.id}`}
                    rotulo="Motivo"
                    obrigatorio
                    linhas={2}
                    textareaRef={motivoRef}
                    valor={item.motivo ?? ''}
                    erro={erros[item.id]}
                    aoMudar={(motivo) => trocar(item.id, { motivo })}
                  />
                </div>
              ))}
            {item.situacao !== 'reprovado' && erros[item.id] && <p className="text-xs text-perigo">{erros[item.id]}</p>}

            {!desabilitado && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {item.situacao !== 'reprovado' && (
                  <Botao variante="secundaria" icone="x" onClick={() => marcar(item, 'reprovado')}>
                    Reprovar <Tecla>R</Tecla>
                  </Botao>
                )}
                {item.situacao === 'reprovado' && (
                  <Botao variante="secundaria" icone="check" onClick={() => marcar(item, 'aprovado')}>
                    Aprovar <Tecla>A</Tecla>
                  </Botao>
                )}
                {item.situacao === 'reprovado' ? (
                  <Botao
                    variante="primaria"
                    icone="arrow-right"
                    disabled={(item.motivo ?? '').trim().length < MOTIVO_MINIMO}
                    onClick={() => definirEtapa(proximaEtapa(itens, item.id))}
                  >
                    Seguir
                  </Botao>
                ) : (
                  <Botao variante="primaria" icone="check" onClick={() => marcar(item, 'aprovado')}>
                    {item.situacao === 'aprovado' ? 'Seguir' : 'Aprovar'} <Tecla>A</Tecla>
                  </Botao>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Tecla({ children }: { children: ReactNode }) {
  return (
    <kbd className="ml-1 rounded border border-current/30 px-1 font-sans text-[10px] leading-4 opacity-70">{children}</kbd>
  );
}

const MARCA: Record<SituacaoItemValidacao, { icone: string; classe: string; rotulo: string }> = {
  aprovado: { icone: 'check', classe: 'bg-sucesso text-white', rotulo: 'Aprovado' },
  reprovado: { icone: 'x', classe: 'bg-perigo text-white', rotulo: 'Reprovado' },
  pendente: { icone: '', classe: 'border border-dashed border-borda-forte text-texto-suave', rotulo: 'Pendente' },
};

function SituacaoItem({ situacao }: { situacao: SituacaoItemValidacao }) {
  const m = MARCA[situacao];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-texto-suave">
      <span className={juntarClasses('flex h-5 w-5 items-center justify-center rounded-full', m.classe)}>
        {m.icone && <Icone nome={m.icone} tamanho={12} />}
      </span>
      {m.rotulo}
    </span>
  );
}

function PassoTrilha({
  numero,
  rotulo,
  situacao,
  ativo,
  erro,
  aoClicar,
}: {
  numero: number;
  rotulo: string;
  situacao?: SituacaoItemValidacao;
  ativo: boolean;
  erro?: boolean;
  aoClicar: () => void;
}) {
  const m = situacao ? MARCA[situacao] : null;
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-current={ativo ? 'step' : undefined}
      title={rotulo}
      className={juntarClasses(
        'flex max-w-[20rem] items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs transition-colors',
        ativo ? 'border-texto bg-superficie-elevada font-semibold text-texto' : 'border-borda text-texto-suave hover:text-texto',
        erro && 'border-perigo',
      )}
    >
      <span
        className={juntarClasses(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] tabular-nums',
          m && situacao !== 'pendente' ? m.classe : 'border border-borda-forte',
        )}
      >
        {m && situacao !== 'pendente' ? <Icone nome={m.icone} tamanho={12} /> : numero}
      </span>
      <span className="truncate">{rotulo}</span>
    </button>
  );
}
