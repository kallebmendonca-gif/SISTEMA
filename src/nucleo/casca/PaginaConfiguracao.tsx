import type { ReactNode } from 'react';
import { CabecalhoPagina, EstadoCarregando, EstadoErro, Mesa } from '../../design-system';
import type { GrupoMesa } from '../../design-system';
import { useNavegacao } from '../navegacao';

export interface PropriedadesPaginaConfiguracao<Id extends string> {
  titulo?: string;
  /** o módulo, sem a própria Configuração */
  trilha: string[];
  aoVoltar?: () => void;
  /** o que vale para todas as seções, como a base que se configura */
  seletores?: ReactNode;
  grupos: Array<GrupoMesa<Id>>;
  /** ainda buscando, ou o que deu errado: a página já aparece com as seções */
  carregando?: boolean;
  erro?: string | null;
  aoTentarNovamente?: () => void;
  children: (secao: Id) => ReactNode;
}

/** A Configuração de um módulo: as seções à esquerda e a aberta na mesa. */
export function PaginaConfiguracao<Id extends string>({
  titulo = 'Configuração',
  trilha,
  aoVoltar,
  seletores,
  grupos,
  carregando,
  erro,
  aoTentarNovamente,
  children,
}: PropriedadesPaginaConfiguracao<Id>) {
  const { irPara, caminhoAtual, buscaAtual } = useNavegacao();
  const secoes = grupos.flatMap((g) => g.secoes);
  // a seção fica no endereço: atualizar a página ou mandar o link abre a mesma
  const parametros = new URLSearchParams(buscaAtual);
  const ativa = (secoes.find((s) => s.id === parametros.get('secao')) ?? secoes[0])?.id;
  if (!ativa) return null;

  const escolher = (id: Id) => {
    if (id === ativa) return;
    parametros.set('secao', id);
    irPara(`${caminhoAtual}?${parametros}`, { substituir: true });
  };

  return (
    <>
      <CabecalhoPagina titulo={titulo} trilha={['Início', ...trilha, titulo]} aoVoltar={aoVoltar} seletores={seletores} />
      <Mesa rotulo={titulo} grupos={grupos} ativa={ativa} aoEscolher={escolher}>
        {erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={aoTentarNovamente} />
        ) : carregando ? (
          <EstadoCarregando />
        ) : (
          children(ativa)
        )}
      </Mesa>
    </>
  );
}
