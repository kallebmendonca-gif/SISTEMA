import { useState } from 'react';
import { AreaTexto, BotaoMarcar, CaixaItem, GradeCaixas, MarcaSituacao } from '../../../../design-system';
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

  // uma caixa por item; o reprovado ocupa a linha toda para o motivo
  return (
    <GradeCaixas>
      {itens.map((item) => {
        const reprovado = item.situacao === 'reprovado';
        const m = MARCAS[item.situacao];
        return (
          <CaixaItem
            key={item.id}
            titulo={item.rotulo}
            destacada={reprovado}
            selecionada={ativo === item.id}
            aoAbrir={
              item.documentos.length > 0 && aoVerDocumentos
                ? () => {
                    definirAtivo(item.id);
                    aoVerDocumentos(item.documentos);
                  }
                : undefined
            }
            situacao={<MarcaSituacao tom={m.tom} rotulo={m.rotulo} />}
            acoes={
              desabilitado ? undefined : (
                <>
                  <BotaoMarcar rotulo="Aprovar" icone="check" tom="sucesso" ativo={item.situacao === 'aprovado'} aoClicar={() => marcar(item, 'aprovado')} />
                  <BotaoMarcar rotulo="Reprovar" icone="x" tom="perigo" ativo={reprovado} aoClicar={() => marcar(item, 'reprovado')} />
                </>
              )
            }
          >
            {reprovado && desabilitado && item.motivo && <p className="text-sm">{item.motivo}</p>}
            {reprovado && !desabilitado && (
              <div onBlur={() => aoSairMotivo(item)}>
                <AreaTexto
                  id={`motivo-${item.id}`}
                  rotulo="Motivo"
                  obrigatorio
                  linhas={2}
                  valor={item.motivo ?? ''}
                  erro={erros[item.id]}
                  aoMudar={(motivo) => aoMudar(itens.map((i) => (i.id === item.id ? { ...i, motivo } : i)))}
                />
              </div>
            )}
            {!reprovado && erros[item.id] && <p className="text-xs text-perigo">{erros[item.id]}</p>}
          </CaixaItem>
        );
      })}
    </GradeCaixas>
  );
}

const MARCAS: Record<SituacaoItemValidacao, { rotulo: string; tom: 'sucesso' | 'perigo' | 'pendente' }> = {
  aprovado: { rotulo: 'Aprovado', tom: 'sucesso' },
  reprovado: { rotulo: 'Reprovado', tom: 'perigo' },
  pendente: { rotulo: 'Pendente', tom: 'pendente' },
};
