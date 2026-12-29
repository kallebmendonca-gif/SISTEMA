import { useEffect, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { AreaTexto, Botao, ItemConferencia, ListaDados, Selo, juntarClasses } from '../../../../design-system';
import { camposDoItem, linhasCampo, rotuloCampo, valorCampo } from '../servicos/camposConferencia';
import { ESTILO_NIVEL_GOV } from '../servicos/codigosClientes';
import { MOTIVO_MINIMO } from '../servicos/marcacoesChecklist';
import type { CadastroApp, ItemChecklistApp, OrigemAcervo, SituacaoItemValidacao, VersaoAnteriorCadastroApp } from '../tipos';
import { Acervo, type PropriedadesAcervo } from './Acervo';
import { SenhaGovCadastro } from './SenhaGovCadastro';

const FINAL = '__final';

type ItemDaTrilha = Pick<ItemChecklistApp, 'id' | 'situacao' | 'rotulo' | 'documentos' | 'campos'>;

/** a ordem da trilha: os passos na ordem do checklist e, por último, o que é decidido no Cadastro */
function ordemDaTrilha<T extends ItemDaTrilha>(itens: T[]): T[] {
  return [...passosDaTrilha(itens).flatMap((p) => p.itens), ...itens.filter(vaiParaCadastro)];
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

/** os passos da trilha: o que se confere sem documento (conta gov.br e consultas) vira um passo, e tudo o que
 *  tem documento, outro, cada um no lugar do primeiro item dele; os que vão para o cadastro saem da trilha */
export function passosDaTrilha<T extends Pick<ItemChecklistApp, 'id' | 'rotulo' | 'documentos' | 'campos'>>(itens: T[]): PassoConferencia<T>[] {
  const passos: PassoConferencia<T>[] = [];
  const grupos = new Map<'consultas' | 'documentos', PassoConferencia<T>>();
  for (const item of itens) {
    if (vaiParaCadastro(item)) continue;
    const tipo = item.documentos.length > 0 ? 'documentos' : 'consultas';
    const grupo = grupos.get(tipo);
    if (grupo) {
      grupo.itens.push(item);
      grupo.rotulo = tipo === 'documentos' ? 'Documentos' : 'Consultas';
    } else {
      const novo = { rotulo: item.rotulo, itens: [item] };
      grupos.set(tipo, novo);
      passos.push(novo);
    }
  }
  return passos;
}

export interface PropriedadesConferenciaGuiada {
  cadastro: CadastroApp;
  itens: ItemChecklistApp[];
  aoMudar: (itens: ItemChecklistApp[]) => void;
  erros?: Record<string, string>;
  desabilitado?: boolean;
  origemAcervo: OrigemAcervo;
  enquadre?: PropriedadesAcervo['enquadre'];
  /** embaixo da lista: o serviço pedido e o que não se decide */
  children?: ReactNode;
  /** os dados do cadastro que nenhuma etapa mostra: vão no cartão da etapa que confere o cadastro */
  dadosDoCadastro?: string[];
  /** as ações do cadastro inteiro, no pé da lista */
  acoes?: ReactNode;
  /** muda a cada pedido de abrir a foto */
  pedidoFoto?: number;
}

/** quem é a pessoa: o documento que fica à vista enquanto se conferem os dados e as consultas */
const IDENTIFICACAO = { documentos: ['RG', 'CIN', 'CNH'], pedido: 1 };
/** o acesso aos portais; quem é a pessoa já está no alto da ficha e nos dados pessoais */
const CAMPOS_DA_CONSULTA = ['govSenha'];
const ROTULO_CURTO: Record<string, string> = { govNivel: 'Nível', govSenha: 'Senha' };
/** primeiro o que se compara com o documento de identificação; depois o que só o cadastro diz */
const ORDEM_DO_DOCUMENTO = [
  'nome', 'cpf', 'rg', 'nascimento', 'naturalidade', 'nomeMae', 'nomePai',
  'sexo', 'estadoCivil', 'escolaridade', 'telefone', 'email', 'endereco', 'localidade', 'govNivel', 'govSenha',
];

/** A lista do que se confere, com um item aberto por vez, e os documentos sempre à vista ao lado. */
export function ConferenciaGuiada({
  cadastro,
  itens,
  aoMudar,
  erros: errosEnvio = {},
  desabilitado,
  origemAcervo,
  enquadre,
  children,
  dadosDoCadastro = [],
  acoes,
  pedidoFoto = 0,
}: PropriedadesConferenciaGuiada) {
  const etapaInicial = () =>
    ordemDaTrilha(itens).find((i) => i.situacao === 'pendente')?.id ?? (desabilitado ? (itens[0]?.id ?? FINAL) : FINAL);
  const [etapa, definirEtapa] = useState<string>(etapaInicial);
  // os itens podem chegar depois do primeiro desenho: aí a etapa começa no primeiro pendente
  const comecou = useRef(itens.length > 0);
  useEffect(() => {
    if (comecou.current || itens.length === 0) return;
    comecou.current = true;
    definirEtapa(etapaInicial());
  }, [itens]); // eslint-disable-line react-hooks/exhaustive-deps
  const [errosLocais, definirErros] = useState<Record<string, string>>({});
  const erros = { ...errosEnvio, ...errosLocais };
  const motivoRef = useRef<HTMLTextAreaElement>(null);
  const [focarMotivo, definirFocarMotivo] = useState(0);

  const atual = itens.find((i) => i.id === etapa);
  const noCadastro = itens.filter(vaiParaCadastro);
  const grupos = [
    ...passosDaTrilha(itens).map((p) => ({ rotulo: p.itens[0].documentos.length > 0 ? 'Documentos' : 'Consultas', itens: p.itens })),
    ...(noCadastro.length > 0 ? [{ rotulo: 'Cadastro', itens: noCadastro }] : []),
  ];

  useEffect(() => {
    const foto = pedidoFoto && itens.find((i) => i.documentos.some((d) => d.toUpperCase().startsWith('FOTO')));
    if (foto) definirEtapa(foto.id);
  }, [pedidoFoto]); // eslint-disable-line react-hooks/exhaustive-deps

  // o item que abre fora da tela é trazido para ela (menos o primeiro, ao abrir a página)
  const lista = useRef<HTMLDivElement>(null);
  const etapaVista = useRef(etapa);
  useEffect(() => {
    if (etapaVista.current === etapa) return;
    etapaVista.current = etapa;
    lista.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' });
  }, [etapa]);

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
      definirErros(({ [alvo.id]: _, ...resto }) => resto);
      definirEtapa(proximaEtapa(novos, alvo.id));
      return;
    }
    trocar(alvo.id, { situacao: 'reprovado', motivo: alvo.motivo ?? '' });
    definirFocarMotivo((n) => n + 1);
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

  /** o documento fala por si; a consulta leva só a senha do portal; o primeiro do cadastro leva o resto dos dados dele */
  function camposDe(alvo: ItemChecklistApp): string[] {
    if (alvo.documentos.length > 0) return [];
    if (consulta(alvo)) return CAMPOS_DA_CONSULTA;
    if (alvo.id !== noCadastro[0]?.id) return camposDoItem(alvo);
    return ORDEM_DO_DOCUMENTO.filter((c) => dadosDoCadastro.includes(c) || camposDoItem(alvo).includes(c));
  }

  const conferidos = itens.filter((i) => i.situacao !== 'pendente').length;
  const comDocumento = Boolean(atual && atual.documentos.length > 0);

  return (
    <div className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-start">
      <div ref={lista} className="lg:w-96 lg:shrink-0">
        <div className="flex flex-col gap-4 rounded-lg bg-superficie p-3">
          <div className="flex items-baseline justify-between gap-3 px-3 pt-1">
            <h2 className="font-titulo text-base font-semibold">Conferência</h2>
            <span className="text-sm tabular-nums text-texto-suave">
              {conferidos} de {itens.length}
            </span>
          </div>
          <div className="conferencia-gomos px-3" aria-hidden="true">
            {ordemDaTrilha(itens).map((i) => (
              <i key={i.id} data-situacao={i.situacao} />
            ))}
          </div>
          {grupos.map((g) => (
            <div key={g.rotulo} role="group" aria-label={g.rotulo}>
              <p className="px-3 pb-1 text-xs text-texto-suave">{g.rotulo}</p>
              <div className="space-y-0.5">
                {g.itens.map((alvo) => (
                  <CartaoEtapa
                    key={alvo.id}
                    item={alvo}
                    ativo={alvo.id === atual?.id}
                    aoSelecionar={() => definirEtapa(alvo.id)}
                    campos={camposDe(alvo)}
                    cadastro={cadastro}
                    erro={erros[alvo.id]}
                    desabilitado={desabilitado}
                    motivoRef={alvo.id === atual?.id ? motivoRef : undefined}
                    aoMarcar={(situacao) => marcar(alvo, situacao)}
                    aoSeguir={() => definirEtapa(proximaEtapa(itens, alvo.id))}
                    aoMudarMotivo={(motivo) => trocar(alvo.id, { motivo })}
                    aoSairDoMotivo={() => {
                      if ((alvo.motivo ?? '').trim().length < MOTIVO_MINIMO) definirErros((e) => ({ ...e, [alvo.id]: 'Escreva o motivo.' }));
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
          {children}
          <div data-acoes-validacao="true" className="flex flex-wrap items-center gap-2 px-3 pb-1 *:flex-1 empty:hidden">
            {acoes}
          </div>
        </div>
      </div>
      {/* no celular o documento vem antes da lista só quando é ele que se confere */}
      <div className={juntarClasses('min-w-0 flex-1 lg:sticky lg:top-[calc(var(--spacing-topo)+1rem)]', comDocumento && 'max-lg:order-first')}>
        <Acervo
          origem={origemAcervo}
          documentos={comDocumento ? atual!.documentos : null}
          focar={comDocumento ? null : IDENTIFICACAO}
          enxuto
          enquadre={enquadre}
        />
      </div>
    </div>
  );
}

/** o valor de um campo do cadastro: a senha escondida, o nível gov.br com a cor dele */
function ValorDoCadastro({ cadastro, campo }: { cadastro: CadastroApp; campo: string }) {
  if (campo === 'govSenha') return <SenhaGovCadastro cadastro={cadastro} />;
  const nivel = campo === 'govNivel' ? ESTILO_NIVEL_GOV[cadastro.govNivel as keyof typeof ESTILO_NIVEL_GOV] : undefined;
  if (nivel) return <Selo tom={nivel.tom}>{nivel.rotulo}</Selo>;
  const valor = valorCampo(cadastro, campo);
  return valor?.trim() ? <>{valor}</> : <span className="text-texto-suave">—</span>;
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
        <li key={r.versao} className="flex items-start gap-2 rounded-padrao bg-superficie-elevada/60 px-3 py-2 text-sm">
          <Selo tom="neutro">Versão {r.versao}</Selo>
          <span className="min-w-0 break-words text-texto-suave">{r.motivo || 'Reprovado'}</span>
        </li>
      ))}
    </ul>
  );
}

/** um item da conferência: recolhido, só a situação e o nome (e o que deu errado); aberto, os dados e a decisão */
function CartaoEtapa({
  item,
  campos,
  cadastro,
  ativo,
  aoSelecionar,
  erro,
  desabilitado,
  motivoRef,
  aoMarcar,
  aoSeguir,
  aoMudarMotivo,
  aoSairDoMotivo,
}: {
  item: ItemChecklistApp;
  campos: string[];
  cadastro: CadastroApp;
  ativo: boolean;
  aoSelecionar: () => void;
  erro?: string;
  desabilitado?: boolean;
  motivoRef?: Ref<HTMLTextAreaElement>;
  aoMarcar: (situacao: Exclude<SituacaoItemValidacao, 'pendente'>) => void;
  aoSeguir: () => void;
  aoMudarMotivo: (motivo: string) => void;
  aoSairDoMotivo: () => void;
}) {
  const editando = ativo && !desabilitado;
  return (
    <ItemConferencia
      titulo={item.rotulo}
      situacao={item.situacao}
      ativo={ativo}
      aoSelecionar={ativo ? undefined : aoSelecionar}
      acoes={editando && <DecisaoEtapa item={item} aoMarcar={aoMarcar} aoSeguir={aoSeguir} />}
    >
      {ativo && campos.length > 0 && (
        <ListaDados
          dados={campos.map((campo) => ({
            rotulo: ROTULO_CURTO[campo] ?? rotuloCampo(campo),
            valor: ['telefone', 'endereco'].includes(campo) ? linhasCampo(cadastro, campo) : <ValorDoCadastro cadastro={cadastro} campo={campo} />,
          }))}
        />
      )}
      <ReprovadoAntes anteriores={cadastro.anteriores} id={item.id} />
      {item.situacao === 'reprovado' && editando && (
        <div onBlur={aoSairDoMotivo}>
          <AreaTexto
            id={`motivo-${item.id}`}
            aria-label={`Motivo: ${item.rotulo}`}
            placeholder="Motivo"
            obrigatorio
            linhas={2}
            textareaRef={motivoRef}
            valor={item.motivo ?? ''}
            erro={erro}
            aoMudar={aoMudarMotivo}
          />
        </div>
      )}
      {item.situacao === 'reprovado' && !editando && item.motivo && <p className="pl-7.5 text-xs text-perigo">{item.motivo}</p>}
      {!(item.situacao === 'reprovado' && editando) && erro && <p className="pl-7.5 text-xs text-perigo">{erro}</p>}
    </ItemConferencia>
  );
}

/** a decisão do item aberto: só os botões que mudam algo */
function DecisaoEtapa({
  item,
  aoMarcar,
  aoSeguir,
}: {
  item: ItemChecklistApp;
  aoMarcar: (situacao: Exclude<SituacaoItemValidacao, 'pendente'>) => void;
  aoSeguir: () => void;
}) {
  if (item.situacao === 'reprovado') {
    return (
      <>
        <Botao variante="secundaria" icone="check" onClick={() => aoMarcar('aprovado')}>
          Aprovar <Tecla>A</Tecla>
        </Botao>
        <Botao variante="primaria" icone="arrow-right" disabled={(item.motivo ?? '').trim().length < MOTIVO_MINIMO} onClick={aoSeguir}>
          Seguir
        </Botao>
      </>
    );
  }
  return (
    <>
      <Botao variante="secundaria" icone="x" onClick={() => aoMarcar('reprovado')}>
        Reprovar <Tecla>R</Tecla>
      </Botao>
      <Botao variante="primaria" icone="check" onClick={() => aoMarcar('aprovado')}>
        {item.situacao === 'aprovado' ? 'Seguir' : 'Aprovar'} <Tecla>A</Tecla>
      </Botao>
    </>
  );
}

function Tecla({ children }: { children: ReactNode }) {
  return (
    <kbd className="ml-1 hidden rounded-sm lg:inline border border-current/30 px-1 font-sans text-xs leading-4 opacity-70">{children}</kbd>
  );
}
