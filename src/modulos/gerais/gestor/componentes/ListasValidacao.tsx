import { useCallback, useEffect, useState } from 'react';
import { CadastroMesa, CampoLeitura, Chaves, EstadoCarregando, EstadoErro, Opcao, useAviso, useModoEdicao } from '../../../../design-system';
import { CAMPOS_CONFERENCIA, camposDoItem, rotuloCampo } from '../../clientes/servicos/camposConferencia';
import { servicoClientes } from '../../clientes/servicos/provedorClientes';
import type { ModuloValidacao } from '../../clientes/tipos';

const MODULOS: Array<{ id: ModuloValidacao; rotulo: string }> = [
  { id: 'defeso', rotulo: 'Defeso' },
  { id: 'previdenciario', rotulo: 'Previdenciário' },
];

interface ItemValidacao {
  chave: string;
  id?: string;
  rotulo: string;
  documentos: string[];
  campos?: string[];
}

const camposDe = (i: ItemValidacao) => camposDoItem({ ...i, id: i.id ?? i.chave });

/** o que se confere em cada cadastro, na ordem da conferência */
export function ListasValidacao({ podeEditar }: { podeEditar: boolean }) {
  const [modulo, definirModulo] = useState<ModuloValidacao>('defeso');
  return <Lista key={modulo} modulo={modulo} podeEditar={podeEditar} aoMudarModulo={definirModulo} />;
}

function Lista({ modulo, podeEditar, aoMudarModulo }: { modulo: ModuloValidacao; podeEditar: boolean; aoMudarModulo: (m: ModuloValidacao) => void }) {
  const { notificar } = useAviso();
  const [salvos, definirSalvos] = useState<ItemValidacao[] | null>(null);
  const [documentos, definirDocumentos] = useState<string[]>([]);
  const [erro, definirErro] = useState<string | null>(null);
  const edicao = useModoEdicao<ItemValidacao[]>(salvos ?? []);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const r = await servicoClientes.obterListaValidacao(modulo);
      definirSalvos(r.itens.map((i) => ({ ...i, chave: i.id })));
      definirDocumentos(r.documentos);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [modulo]);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!salvos) return <EstadoCarregando />;

  const salvar = (mudanca: (l: ItemValidacao[]) => ItemValidacao[] = (l) => l) =>
    edicao.executarSalvamento(async (rascunho) => {
      const r = await servicoClientes.salvarListaValidacao(
        modulo,
        mudanca(rascunho).map((i) => ({ ...(i.id ? { id: i.id } : {}), rotulo: i.rotulo.trim(), documentos: i.documentos, campos: camposDe(i) })),
      );
      const novos = r.itens.map((i) => ({ ...i, chave: i.id }));
      definirSalvos(novos);
      definirDocumentos(r.documentos);
      notificar({ tom: 'sucesso', titulo: 'Lista salva' });
      return novos;
    });

  return (
    <CadastroMesa<ItemValidacao>
      titulo="Listas de validação"
      tipo="Item"
      vazio="Nenhum item"
      lista="itens"
      ordenavel
      limite={30}
      itens={edicao.editando ? edicao.rascunho : salvos}
      filtro={
        <Chaves
          rotulo="Módulo"
          opcoes={MODULOS}
          valor={modulo}
          // com um item em edição, o módulo fica onde está
          aoMudar={(m) => !edicao.editando && aoMudarModulo(m)}
        />
      }
      cartao={{ ...edicao, podeEditar, aoEditar: edicao.editar, aoCancelar: edicao.cancelar, aoSalvar: async () => void (await salvar()) }}
      erros={edicao.erros}
      limparErro={edicao.limparErro}
      mudarLista={(f) => edicao.atualizar(f)}
      novo={(chave) => ({ chave, rotulo: '', documentos: [] })}
      remover={(chave) => salvar((l) => l.filter((i) => i.chave !== chave))}
      linha={(i, n) => ({ marca: String(n + 1), apoio: i.documentos.join(', ') || undefined })}
      leitura={(i) => (
        <>
          <CampoLeitura rotulo="Documentos" valor={i.documentos.join(' · ') || '—'} />
          <CampoLeitura rotulo="Campos" valor={camposDe(i).map(rotuloCampo).join(' · ') || '—'} />
        </>
      )}
      edicao={(i, ed) => (
        <>
          {documentos.length > 0 && (
            <Marcaveis
              rotulo="Documentos"
              opcoes={documentos.map((d) => ({ id: d, rotulo: d }))}
              marcados={i.documentos}
              desabilitado={ed.salvando}
              erro={ed.erro('documentos')}
              aoMudar={(docs) => ed.mudar({ documentos: docs })}
            />
          )}
          <Marcaveis
            rotulo="Campos"
            opcoes={CAMPOS_CONFERENCIA.map((c) => ({ id: c.id, rotulo: c.rotulo }))}
            marcados={camposDe(i)}
            desabilitado={ed.salvando}
            erro={ed.erro('campos')}
            aoMudar={(campos) => ed.mudar({ campos })}
          />
        </>
      )}
    />
  );
}

function Marcaveis({
  rotulo,
  opcoes,
  marcados,
  desabilitado,
  erro,
  aoMudar,
}: {
  rotulo: string;
  opcoes: Array<{ id: string; rotulo: string }>;
  marcados: string[];
  desabilitado?: boolean;
  erro?: string;
  aoMudar: (marcados: string[]) => void;
}) {
  return (
    <div className="space-y-1.5" role="group" aria-label={rotulo}>
      <p className="text-xs font-medium text-texto-suave">{rotulo}</p>
      <div className="flex flex-wrap gap-1.5">
        {opcoes.map((o) => {
          const marcado = marcados.includes(o.id);
          return (
            <Opcao
              key={o.id}
              forma="pilula"
              selecionada={marcado}
              disabled={desabilitado}
              // na ordem das opções, não na dos cliques
              onClick={() => aoMudar(opcoes.map((x) => x.id).filter((x) => (x === o.id ? !marcado : marcados.includes(x))))}
            >
              {o.rotulo}
            </Opcao>
          );
        })}
      </div>
      {erro && <p className="text-xs text-perigo">{erro}</p>}
    </div>
  );
}
