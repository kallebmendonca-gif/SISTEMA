import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { AreaTexto, Botao, CartaoAlto, Icone, Selo, juntarClasses } from '../../../../design-system';
import type { TomLingueta } from '../../../../design-system';
import {
  camposDoItem,
  conferirNoTexto,
  motivoDivergencia,
  prepararTexto,
  rotuloCampo,
  valorCampo,
} from '../servicos/camposConferencia';
import { useTextoDocumentos } from '../servicos/useTextoDocumentos';
import type { CadastroApp, ItemChecklistApp, OrigemAcervo, SituacaoItemValidacao, VersaoAnteriorCadastroApp } from '../tipos';
import { Acervo } from './Acervo';
import { SenhaGovCadastro } from './SenhaGovCadastro';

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

type ItemDaTrilha = Pick<ItemChecklistApp, 'id' | 'situacao' | 'rotulo' | 'documentos' | 'campos'>;

/** a ordem da trilha: os passos na ordem do checklist e, por último, o que é decidido no Cadastro */
function ordemDaTrilha<T extends ItemDaTrilha>(itens: T[]): T[] {
  return [...itens.filter((i) => !vaiParaCadastro(i)), ...itens.filter(vaiParaCadastro)];
}

/** o próximo item pendente depois do atual, na ordem da trilha (dá a volta); sem nenhum, a etapa final */
export function proximaEtapa(itens: ItemDaTrilha[], atual: string): string {
  const trilha = ordemDaTrilha(itens);
  const i = trilha.findIndex((x) => x.id === atual);
  const ordem = [...trilha.slice(i + 1), ...trilha.slice(0, Math.max(i, 0))];
  return ordem.find((x) => x.situacao === 'pendente')?.id ?? FINAL;
}

const GOV = new Set(['govNivel', 'govSenha']);

/** etapa sem documento que confere dados do cadastro: é decidida na etapa final, junto do cadastro */
export function vaiParaCadastro(item: Pick<ItemChecklistApp, 'id' | 'rotulo' | 'documentos' | 'campos'>): boolean {
  const campos = camposDoItem(item);
  return item.documentos.length === 0 && campos.length > 0 && campos.every((c) => !GOV.has(c));
}

/** consulta: sem documento e sem dado do cadastro (SIGESS, CNIS, CadÚnico…) */
const consulta = (item: Pick<ItemChecklistApp, 'id' | 'rotulo' | 'documentos' | 'campos'>) =>
  item.documentos.length === 0 && camposDoItem(item).length === 0;

export interface PassoConferencia<T> {
  rotulo: string;
  itens: T[];
}

/** os passos da trilha: consultas seguidas viram um passo só; as que vão para o cadastro saem da trilha */
export function passosDaTrilha<T extends Pick<ItemChecklistApp, 'id' | 'rotulo' | 'documentos' | 'campos'>>(itens: T[]): PassoConferencia<T>[] {
  const passos: PassoConferencia<T>[] = [];
  for (const item of itens) {
    if (vaiParaCadastro(item)) continue;
    const ultimo = passos[passos.length - 1];
    if (consulta(item) && ultimo && ultimo.itens.every(consulta)) {
      ultimo.itens.push(item);
      ultimo.rotulo = 'Consultas';
    } else passos.push({ rotulo: item.rotulo, itens: [item] });
  }
  return passos;
}

/** a situação de um passo com vários itens: reprovado se algum foi; aprovado só com todos */
export function situacaoDoPasso(itens: Pick<ItemChecklistApp, 'situacao'>[]): SituacaoItemValidacao {
  if (itens.some((i) => i.situacao === 'reprovado')) return 'reprovado';
  return itens.length > 0 && itens.every((i) => i.situacao === 'aprovado') ? 'aprovado' : 'pendente';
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
  /** os dados do cadastro que nenhuma etapa mostra: vão no cartão da etapa que confere o cadastro */
  dadosDoCadastro?: string[];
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
  dadosDoCadastro = [],
}: PropriedadesConferenciaGuiada) {
  const etapaInicial = () =>
    ordemDaTrilha(itens).find((i) => i.situacao === 'pendente')?.id ?? (desabilitado ? (itens[0]?.id ?? FINAL) : FINAL);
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

  const passos = useMemo(() => passosDaTrilha(itens), [itens]);
  const noCadastro = useMemo(() => itens.filter(vaiParaCadastro), [itens]);
  const atual = itens.find((i) => i.id === etapa);
  // um item que vai para o cadastro abre a etapa final
  const item = atual && !vaiParaCadastro(atual) ? atual : null;
  const grupo = item ? (passos.find((p) => p.itens.some((i) => i.id === item.id))?.itens ?? [item]) : [];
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
      // no Cadastro (a última) aprovar não leva a outra etapa
      if (!vaiParaCadastro(alvo)) definirEtapa(proximaEtapa(novos, alvo.id));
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
    if (desabilitado || !atual) return;
    function aoTeclar(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[role="dialog"]')) return;
      const tecla = e.key.toLowerCase();
      if (tecla === 'a') {
        e.preventDefault();
        marcar(atual!, 'aprovado');
      } else if (tecla === 'r') {
        e.preventDefault();
        marcar(atual!, 'reprovado');
      }
    }
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  });

  const cartao = (alvo: ItemChecklistApp) => (
    <CartaoEtapa
      key={alvo.id}
      item={alvo}
      // a primeira etapa que vai para o cadastro leva também o resto dos dados dele
      campos={
        alvo.id === noCadastro[0]?.id
          ? [...new Set([...dadosDoCadastro, ...camposDoItem(alvo)])].sort((a, b) => Number(a === 'endereco') - Number(b === 'endereco'))
          : camposDoItem(alvo)
      }
      cadastro={cadastro}
      erro={erros[alvo.id]}
      desabilitado={desabilitado}
      motivoRef={alvo.id === atual?.id ? motivoRef : undefined}
      // os atalhos A/R valem para a etapa em que se está
      atalhos={alvo.id === atual?.id}
      aoMarcar={(situacao) => marcar(alvo, situacao)}
      // no Cadastro não há etapa depois: sem Seguir
      aoSeguir={vaiParaCadastro(alvo) ? undefined : () => definirEtapa(proximaEtapa(itens, alvo.id))}
      aoMudarMotivo={(motivo) => trocar(alvo.id, { motivo })}
      aoSairDoMotivo={() => {
        if ((alvo.motivo ?? '').trim().length < MOTIVO_MINIMO) definirErros((e) => ({ ...e, [alvo.id]: 'Escreva o motivo.' }));
      }}
    />
  );

  return (
    <div className="space-y-4">
      {/* trilha: todos os itens com a situação; o clique leva a qualquer um */}
      <nav aria-label="Itens da conferência" className="flex items-start overflow-x-auto px-1 pt-1 pb-0.5">
        {passos.map((p, n) => {
          const ativo = p.itens.some((i) => i.id === item?.id);
          return (
            <PassoTrilha
              key={p.itens[0].id}
              numero={n + 1}
              rotulo={p.rotulo}
              situacao={situacaoDoPasso(p.itens)}
              ativo={ativo}
              erro={p.itens.some((i) => erros[i.id])}
              // o passo abre no primeiro item ainda pendente dele
              aoClicar={() => definirEtapa((p.itens.find((i) => i.situacao === 'pendente') ?? p.itens[0]).id)}
            />
          );
        })}
        <PassoTrilha
          numero={passos.length + 1}
          rotulo={rotuloFinal}
          situacao={noCadastro.length > 0 ? situacaoDoPasso(noCadastro) : undefined}
          ativo={!item}
          erro={noCadastro.some((i) => erros[i.id])}
          ultimo
          aoClicar={() => definirEtapa(FINAL)}
        />
      </nav>

      {!item ? (
        <div className="space-y-4">
          {final}
          {noCadastro.length > 0 && <div className="space-y-3">{noCadastro.map(cartao)}</div>}
        </div>
      ) : grupo.length > 1 ? (
        // consultas seguidas: uma tela só, os cartões lado a lado
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-3">
          {grupo.map(cartao)}
        </div>
      ) : (
        <div
          className={juntarClasses(
            'grid grid-cols-1 items-start gap-4',
            item.documentos.length > 0 && '@3xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]',
          )}
        >
          {item.documentos.length > 0 && (
            <Acervo origem={origemAcervo} documentos={item.documentos} enxuto />
          )}

          <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-borda p-4 @3xl:sticky @3xl:top-[calc(var(--spacing-topo)+1rem)]">
            <h3 className="text-base font-semibold leading-snug">{item.rotulo}</h3>
            <ReprovadoAntes anteriores={cadastro.anteriores} id={item.id} />

            {/* sem documento não há o que comparar campo a campo: os dados, lado a lado; a decisão é do item */}
            {campos.length > 0 && item.documentos.length === 0 && (
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-x-6 gap-y-3 rounded-xl border border-borda px-4 py-3">
                {campos.map((campo) => {
                  const valor = valorCampo(cadastro, campo);
                  return (
                    <div key={campo} className="min-w-0">
                      <dt className="text-xs text-texto-suave">{rotuloCampo(campo)}</dt>
                      <dd className={juntarClasses('mt-0.5 break-words text-sm font-medium', !valor && 'text-texto-suave')}>
                        {campo === 'govSenha' ? <SenhaGovCadastro cadastro={cadastro} /> : valor?.trim() ? valor : '—'}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}

            {campos.length > 0 && item.documentos.length > 0 && (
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
                        {noDocumento === 'ausente' && (
                          <span title="Não encontrado no documento" aria-label="Não encontrado no documento" className="shrink-0 text-alerta">
                            <Icone nome="alert-triangle" tamanho={14} />
                          </span>
                        )}
                      </dd>
                      <ParConferencia
                        rotulo={rotuloCampo(campo)}
                        confere={!diverge && (item.situacao === 'aprovado' || noDocumento === 'confere')}
                        confirmado={!diverge && item.situacao === 'aprovado'}
                        diverge={diverge}
                        desabilitado={desabilitado}
                        aoAlternar={() => alternarCampo(item, campo)}
                      />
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
              <DecisaoEtapa
                item={item}
                atalhos
                aoMarcar={(situacao) => marcar(item, situacao)}
                aoSeguir={() => definirEtapa(proximaEtapa(itens, item.id))}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}

/** as reprovações deste item nas versões anteriores: ficam na etapa que originou a devolução */
export function reprovacoesAnteriores(anteriores: VersaoAnteriorCadastroApp[] | undefined, id: string) {
  return (anteriores ?? []).flatMap((a) => (a.reprovados ?? []).filter((r) => r.id === id).map((r) => ({ versao: a.versao, motivo: r.motivo })));
}

function ReprovadoAntes({ anteriores, id }: { anteriores?: VersaoAnteriorCadastroApp[]; id: string }) {
  const lista = reprovacoesAnteriores(anteriores, id);
  if (lista.length === 0) return null;
  return (
    <ul className="space-y-1.5">
      {lista.map((r) => (
        <li key={r.versao} className="flex items-start gap-2 rounded-xl bg-superficie-elevada/60 px-3 py-2 text-sm">
          <Selo tom="neutro">v{r.versao}</Selo>
          <span className="min-w-0 break-words text-texto-suave">{r.motivo || 'Reprovado'}</span>
        </li>
      ))}
    </ul>
  );
}

const LINGUETA: Record<SituacaoItemValidacao, TomLingueta> = { pendente: 'primaria', aprovado: 'sucesso', reprovado: 'perigo' };

/** uma etapa sem documento no cartão do sistema: título e dados no alto, a decisão embaixo; a lingueta diz a situação */
function CartaoEtapa({
  item,
  campos,
  cadastro,
  erro,
  desabilitado,
  motivoRef,
  atalhos,
  aoMarcar,
  aoSeguir,
  aoMudarMotivo,
  aoSairDoMotivo,
}: {
  item: ItemChecklistApp;
  campos: string[];
  cadastro: CadastroApp;
  erro?: string;
  desabilitado?: boolean;
  motivoRef?: Ref<HTMLTextAreaElement>;
  atalhos: boolean;
  aoMarcar: (situacao: Exclude<SituacaoItemValidacao, 'pendente'>) => void;
  aoSeguir?: () => void;
  aoMudarMotivo: (motivo: string) => void;
  aoSairDoMotivo: () => void;
}) {
  return (
    <CartaoAlto lingueta={LINGUETA[item.situacao]}>
      <div className="space-y-4">
        <h3 className="text-base font-semibold leading-snug">{item.rotulo}</h3>
            <ReprovadoAntes anteriores={cadastro.anteriores} id={item.id} />
        {campos.length > 0 && (
          <dl className={juntarClasses('grid grid-cols-1 gap-x-6 gap-y-3', campos.length > 3 && 'sm:grid-cols-2 @5xl:grid-cols-3')}>
            {campos.map((campo) => {
              const valor = valorCampo(cadastro, campo);
              return (
                <div key={campo} className={juntarClasses('min-w-0', campo === 'endereco' && campos.length > 3 && 'sm:col-span-2')}>
                  <dt className="text-xs text-texto-suave">{rotuloCampo(campo)}</dt>
                  <dd className={juntarClasses('mt-0.5 break-words text-sm font-medium', !valor && 'text-texto-suave')}>
                    {campo === 'govSenha' ? <SenhaGovCadastro cadastro={cadastro} /> : valor?.trim() ? valor : '—'}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
        {item.situacao === 'reprovado' &&
          (desabilitado ? (
            item.motivo && <p className="rounded-xl bg-perigo-suave/50 px-3 py-2 text-sm text-perigo">{item.motivo}</p>
          ) : (
            <div onBlur={aoSairDoMotivo}>
              <AreaTexto
                id={`motivo-${item.id}`}
                rotulo="Motivo"
                obrigatorio
                linhas={2}
                textareaRef={motivoRef}
                valor={item.motivo ?? ''}
                erro={erro}
                aoMudar={aoMudarMotivo}
              />
            </div>
          ))}
        {item.situacao !== 'reprovado' && erro && <p className="text-xs text-perigo">{erro}</p>}
      </div>
      {!desabilitado && <DecisaoEtapa item={item} atalhos={atalhos} aoMarcar={aoMarcar} aoSeguir={aoSeguir} />}
    </CartaoAlto>
  );
}

/** a decisão de uma etapa, igual no painel do documento e nos cartões: só os botões que mudam algo */
function DecisaoEtapa({
  item,
  atalhos,
  aoMarcar,
  aoSeguir,
}: {
  item: ItemChecklistApp;
  atalhos: boolean;
  aoMarcar: (situacao: Exclude<SituacaoItemValidacao, 'pendente'>) => void;
  /** sem ele (a última etapa), não há Seguir: fica só o botão que muda a situação */
  aoSeguir?: () => void;
}) {
  const tecla = (t: string) => atalhos && <Tecla>{t}</Tecla>;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {item.situacao === 'reprovado' ? (
        <>
          <Botao variante={aoSeguir ? 'secundaria' : 'primaria'} icone="check" onClick={() => aoMarcar('aprovado')}>
            Aprovar {tecla('A')}
          </Botao>
          {aoSeguir && (
            <Botao variante="primaria" icone="arrow-right" disabled={(item.motivo ?? '').trim().length < MOTIVO_MINIMO} onClick={aoSeguir}>
              Seguir
            </Botao>
          )}
        </>
      ) : (
        <>
          <Botao variante="secundaria" icone="x" onClick={() => aoMarcar('reprovado')}>
            Reprovar {tecla('R')}
          </Botao>
          {(item.situacao !== 'aprovado' || aoSeguir) && (
            <Botao variante="primaria" icone="check" onClick={() => aoMarcar('aprovado')}>
              {item.situacao === 'aprovado' ? 'Seguir' : 'Aprovar'} {tecla('A')}
            </Botao>
          )}
        </>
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

function PassoTrilha({
  numero,
  rotulo,
  situacao,
  ativo,
  erro,
  ultimo,
  aoClicar,
}: {
  numero: number;
  rotulo: string;
  situacao?: SituacaoItemValidacao;
  ativo: boolean;
  erro?: boolean;
  ultimo?: boolean;
  aoClicar: () => void;
}) {
  const m = situacao && situacao !== 'pendente' ? MARCA[situacao] : null;
  return (
    <>
      <button
        type="button"
        onClick={aoClicar}
        aria-current={ativo ? 'step' : undefined}
        aria-label={`${numero}. ${rotulo}`}
        title={rotulo}
        className="group flex w-16 shrink-0 flex-col items-center gap-1.5 cursor-pointer"
      >
        <span
          className={juntarClasses(
            'flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-all',
            m ? m.classe : 'border border-borda-forte text-texto-suave group-hover:text-texto',
            ativo && 'ring-2 ring-texto ring-offset-2 ring-offset-superficie',
            erro && 'ring-2 ring-perigo ring-offset-2 ring-offset-superficie',
          )}
        >
          {m ? <Icone nome={m.icone} tamanho={14} /> : numero}
        </span>
        <span className={juntarClasses('w-full truncate text-center text-[11px] leading-tight', ativo ? 'font-semibold text-texto' : 'text-texto-suave group-hover:text-texto')}>
          {rotuloCurto(rotulo)}
        </span>
      </button>
      {!ultimo && <span aria-hidden className="mt-4 h-px min-w-3 flex-1 bg-borda-forte" />}
    </>
  );
}

/** palavras que não dizem o que a etapa é ("Sem pendência no SIGESS" → Pendência) */
const VAZIAS = new Set(['sem', 'com', 'de', 'da', 'do', 'das', 'dos', 'o', 'a', 'os', 'as', 'no', 'na', 'em', 'e']);

/** rótulo da régua: a primeira palavra ("Documento de identificação" → Documento; "Conta gov.br prata ou ouro" → Gov.br) */
export function rotuloCurto(rotulo: string): string {
  const texto = rotulo.trim();
  if (/gov\.?br/i.test(texto)) return 'Gov.br';
  const palavras = texto.split(/\s+/);
  const primeira = palavras.find((p) => !VAZIAS.has(p.toLowerCase())) ?? palavras[0] ?? texto;
  return primeira.charAt(0).toUpperCase() + primeira.slice(1);
}

/** ✓ e ✕ juntos à direita: confere (o documento confirmou, ou o item foi aprovado) ou diverge */
function ParConferencia({
  rotulo,
  confere,
  confirmado,
  diverge,
  desabilitado,
  aoAlternar,
}: {
  rotulo: string;
  confere: boolean;
  confirmado: boolean;
  diverge: boolean;
  desabilitado?: boolean;
  aoAlternar: () => void;
}) {
  const base = 'flex h-7 w-7 items-center justify-center rounded-full border transition-colors';
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-pressed={confere}
        aria-label={`${rotulo} confere`}
        title="Confere com o documento"
        disabled={desabilitado || !diverge}
        onClick={aoAlternar}
        className={juntarClasses(
          base,
          confirmado
            ? 'border-sucesso bg-sucesso text-white'
            : confere
              ? 'border-sucesso text-sucesso'
              : 'border-borda text-texto-suave enabled:hover:border-sucesso enabled:hover:text-sucesso',
          diverge && !desabilitado && 'cursor-pointer',
        )}
      >
        <Icone nome="check" tamanho={14} />
      </button>
      <button
        type="button"
        aria-pressed={diverge}
        aria-label={`${rotulo} diverge`}
        title="Diverge do documento"
        disabled={desabilitado}
        onClick={aoAlternar}
        className={juntarClasses(
          base,
          diverge ? 'border-perigo bg-perigo text-white' : 'border-borda text-texto-suave enabled:hover:border-perigo enabled:hover:text-perigo',
          !desabilitado && 'cursor-pointer',
        )}
      >
        <Icone nome="x" tamanho={14} />
      </button>
    </div>
  );
}
