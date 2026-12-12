import { useState } from 'react';
import { AreaTexto, Icone, Selo } from '../../../../design-system';
import type { ItemChecklistApp, MarcacaoChecklist, SituacaoItemValidacao } from '../tipos';

const MOTIVO_MINIMO = 3;

/** o que vai para a API: aprovados e reprovados com motivo (reprovado sem motivo ainda não conta) */
export function marcacoesDe(itens: ItemChecklistApp[]): MarcacaoChecklist[] {
  const lista: MarcacaoChecklist[] = [];
  for (const i of itens) {
    if (i.situacao === 'aprovado') lista.push({ id: i.id, situacao: 'aprovado' });
    else if (i.situacao === 'reprovado' && (i.motivo ?? '').trim().length >= MOTIVO_MINIMO) {
      lista.push({ id: i.id, situacao: 'reprovado', motivo: (i.motivo ?? '').trim() });
    }
  }
  return lista;
}

/** linhas que vão para a devolutiva ("Vídeo: sem áudio") */
export function linhasReprovadas(itens: ItemChecklistApp[]): string[] {
  return itens
    .filter((i) => i.situacao === 'reprovado' && (i.motivo ?? '').trim().length >= MOTIVO_MINIMO)
    .map((i) => `${i.rotulo}: ${(i.motivo ?? '').trim()}`);
}

export interface PropriedadesConferenciaValidacao {
  itens: ItemChecklistApp[];
  aoMudar: (itens: ItemChecklistApp[]) => void;
  /** erros por item devolvidos pela API no envio */
  erros?: Record<string, string>;
  desabilitado?: boolean;
  /** item com documentos: pede ao acervo para mostrar o arquivo */
  aoVerDocumentos?: (documentos: string[]) => void;
}

export function ConferenciaValidacao({
  itens,
  aoMudar,
  erros: errosEnvio = {},
  desabilitado,
  aoVerDocumentos,
}: PropriedadesConferenciaValidacao) {
  const [errosLocais, definirErros] = useState<Record<string, string>>({});
  const erros = { ...errosEnvio, ...errosLocais };
  const [ativo, definirAtivo] = useState<string | null>(null);

  const aprovados = itens.filter((i) => i.situacao === 'aprovado').length;
  const reprovados = itens.filter((i) => i.situacao === 'reprovado').length;

  function marcar(item: ItemChecklistApp, situacao: Exclude<SituacaoItemValidacao, 'pendente'>) {
    const nova: SituacaoItemValidacao = item.situacao === situacao ? 'pendente' : situacao;
    const proximos = itens.map((i) =>
      i.id === item.id ? { ...i, situacao: nova, motivo: nova === 'reprovado' ? (i.motivo ?? '') : null } : i,
    );
    aoMudar(proximos);
    definirErros(({ [item.id]: _, ...resto }) => resto);
  }

  function aoSairMotivo(item: ItemChecklistApp) {
    if ((item.motivo ?? '').trim().length < MOTIVO_MINIMO) {
      definirErros((e) => ({ ...e, [item.id]: 'Escreva o motivo.' }));
      return;
    }
    definirErros(({ [item.id]: _, ...resto }) => resto);
  }

  if (itens.length === 0) {
    return <p className="text-sm text-texto-suave">Sem itens de conferência.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="tabular-nums text-texto">
          {aprovados} de {itens.length} aprovados
        </span>
        {reprovados > 0 && <Selo tom="perigo">{reprovados} {reprovados === 1 ? 'reprovado' : 'reprovados'}</Selo>}
      </div>
      <ul className="divide-y divide-borda rounded-padrao border border-borda">
        {itens.map((item) => {
          const temDocs = item.documentos.length > 0;
          return (
            <li
              key={item.id}
              className={`space-y-2 px-3 py-2.5 ${ativo === item.id ? 'bg-primaria/5' : ''} ${
                item.situacao === 'reprovado' ? 'bg-perigo-suave/30' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!temDocs || !aoVerDocumentos}
                  onClick={() => {
                    definirAtivo(item.id);
                    aoVerDocumentos?.(item.documentos);
                  }}
                  className={`flex min-w-0 items-center gap-1.5 text-left text-sm ${
                    temDocs && aoVerDocumentos ? 'cursor-pointer hover:text-primaria' : 'cursor-default'
                  } ${item.situacao === 'aprovado' ? 'text-texto-suave' : 'text-texto'}`}
                >
                  <span className="truncate font-medium">{item.rotulo}</span>
                  {temDocs && <Icone nome="link" tamanho={13} className="shrink-0 text-texto-suave" />}
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <BotaoSituacao
                    rotulo="Aprovar"
                    icone="check"
                    ativo={item.situacao === 'aprovado'}
                    tom="sucesso"
                    desabilitado={desabilitado}
                    aoClicar={() => marcar(item, 'aprovado')}
                  />
                  <BotaoSituacao
                    rotulo="Reprovar"
                    icone="x"
                    ativo={item.situacao === 'reprovado'}
                    tom="perigo"
                    desabilitado={desabilitado}
                    aoClicar={() => marcar(item, 'reprovado')}
                  />
                </div>
              </div>
              {item.situacao === 'reprovado' && (
                <div onBlur={() => aoSairMotivo(item)}>
                  <AreaTexto
                    id={`motivo-${item.id}`}
                    rotulo="Motivo"
                    obrigatorio
                    linhas={2}
                    valor={item.motivo ?? ''}
                    disabled={desabilitado}
                    erro={erros[item.id]}
                    aoMudar={(motivo) => aoMudar(itens.map((i) => (i.id === item.id ? { ...i, motivo } : i)))}
                  />
                </div>
              )}
              {item.situacao !== 'reprovado' && erros[item.id] && (
                <p className="text-xs text-perigo">{erros[item.id]}</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BotaoSituacao({
  rotulo,
  icone,
  ativo,
  tom,
  desabilitado,
  aoClicar,
}: {
  rotulo: string;
  icone: string;
  ativo: boolean;
  tom: 'sucesso' | 'perigo';
  desabilitado?: boolean;
  aoClicar: () => void;
}) {
  const cores = ativo
    ? tom === 'sucesso'
      ? 'border-sucesso bg-sucesso text-white'
      : 'border-perigo bg-perigo text-white'
    : tom === 'sucesso'
      ? 'border-borda text-texto-suave hover:border-sucesso hover:text-sucesso'
      : 'border-borda text-texto-suave hover:border-perigo hover:text-perigo';
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={ativo}
      disabled={desabilitado}
      onClick={aoClicar}
      className={`inline-flex h-7 items-center gap-1 rounded-padrao border px-2 text-xs font-medium transition-colors disabled:opacity-50 ${cores}`}
    >
      <Icone nome={icone} tamanho={13} />
      <span className="hidden sm:inline">{rotulo}</span>
    </button>
  );
}
