import { useEffect, useRef, useState } from 'react';
import { Botao, BotaoArquivos, Icone, Modal, Selecao, tamanhoLegivel, useAviso, Bloco, Mensagem } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { extensaoArquivo, sugerirTipoDocumento } from '../servicos/acervoRemoto';
import { servicoClientes } from '../servicos/provedorClientes';
import type { DocumentoParaEnviar, TipoDocumento } from '../tipos';

const MAX_ARQUIVOS = 12;
const LIMITE_BYTES = 300 * 1024 * 1024;
const EXTENSOES = ['pdf', 'jpg', 'png', 'webp', 'heic', 'mp4', 'mov', 'm4a', 'mp3', 'ogg', 'opus', 'doc', 'docx', 'xls', 'xlsx', 'txt'];
const ACEITA = ['jpeg', ...EXTENSOES].map((e) => `.${e}`).join(',');
const PADRAO_SUBPASTA = /^[A-Z0-9]+(?:(?: | - )[A-Z0-9]+)*$/;

function faltaArquivo(f: File): string | undefined {
  if (!EXTENSOES.includes(extensaoArquivo(f.name))) return 'Formato não aceito.';
  if (f.size === 0) return 'Arquivo vazio.';
  if (f.size > LIMITE_BYTES) return 'Passa de 300 MB.';
  return undefined;
}

export interface PropriedadesModalEnviarDocumentos {
  clienteId: string;
  /** null: o servidor de arquivos só grava na pasta principal */
  subpastas: string[] | null;
  subpastaInicial: string;
  /** os que foram soltos na pasta: já entram na lista */
  arquivosIniciais?: File[];
  aoFechar: () => void;
  aoEnviar: () => void;
}

/** Escolhe os arquivos, diz o tipo e a subpasta de cada um e sobe para a pasta do cliente. */
export function ModalEnviarDocumentos({ clienteId, subpastas, subpastaInicial, arquivosIniciais, aoFechar, aoEnviar }: PropriedadesModalEnviarDocumentos) {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const sequencia = useRef(0);
  const [tipos, definirTipos] = useState<TipoDocumento[] | null>(null);
  const [itens, definirItens] = useState<Array<DocumentoParaEnviar & { chave: number }>>([]);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [progresso, definirProgresso] = useState<string | null>(null);
  const enviando = progresso !== null;

  useEffect(() => {
    let vivo = true;
    servicoClientes
      .obterConfiguracao(config.escritorio.id)
      .then((r) => vivo && definirTipos(r.tiposDocumento.filter((t) => t.ativo)))
      .catch((e) => vivo && notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao carregar os tipos' }));
    return () => {
      vivo = false;
    };
  }, [config.escritorio.id, notificar]);

  const opcoesSubpasta = [...new Set((subpastas ?? []).map((s) => s.toUpperCase()).filter((s) => PADRAO_SUBPASTA.test(s)))].sort();
  const inicial = opcoesSubpasta.includes(subpastaInicial) ? subpastaInicial : '';

  function adicionar(arquivos: File[]) {
    const cabem = arquivos.slice(0, MAX_ARQUIVOS - itens.length);
    if (cabem.length < arquivos.length) notificar({ tom: 'alerta', titulo: `Até ${MAX_ARQUIVOS} arquivos por envio` });
    definirItens((atual) => [
      ...atual,
      ...cabem.map((arquivo) => ({
        chave: ++sequencia.current,
        arquivo,
        tipo: sugerirTipoDocumento(arquivo.name, tipos ?? []),
        subpasta: inicial,
      })),
    ]);
  }

  // espera os tipos: o nome do arquivo sugere o dele
  const soltos = useRef(arquivosIniciais ?? []);
  useEffect(() => {
    if (!tipos || !soltos.current.length) return;
    adicionar(soltos.current);
    soltos.current = [];
  }, [tipos]); // eslint-disable-line react-hooks/exhaustive-deps

  const mudar = (n: number, m: Partial<DocumentoParaEnviar>) => {
    definirItens((atual) => atual.map((x, i) => (i === n ? { ...x, ...m } : x)));
    definirErros({});
  };

  async function enviar() {
    const faltas: Record<string, string> = {};
    itens.forEach((x, n) => {
      if (!x.tipo) faltas[`arquivos.${n}.tipo`] = 'Escolha o tipo.';
      const f = faltaArquivo(x.arquivo);
      if (f) faltas[`arquivos.${n}.arquivo`] = f;
    });
    definirErros(faltas);
    if (Object.keys(faltas).length) return;
    definirProgresso('Preparando');
    try {
      const nomes = await servicoClientes.enviarDocumentos(clienteId, itens, (feitos, total) =>
        definirProgresso(feitos < total ? `Enviando ${feitos + 1} de ${total}` : 'Concluindo'),
      );
      notificar({ tom: 'sucesso', titulo: nomes.length === 1 ? `${nomes[0]} enviado` : `${nomes.length} documentos enviados` });
      aoEnviar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof ErroApi ? e.mensagem : 'Servidor de arquivos indisponível' });
      definirProgresso(null);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={() => !enviando && aoFechar()}
      titulo="Enviar documentos"
      tamanho="lg"
      rodape={
        <>
          <Botao variante="secundaria" disabled={enviando} onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao icone="upload" carregando={enviando} disabled={!itens.length} onClick={() => void enviar()}>
            {progresso ?? 'Enviar'}
          </Botao>
        </>
      }
    >
      <div className="space-y-3">
        {subpastaInicial && !inicial && <Mensagem tom="alerta">A pasta {subpastaInicial} não recebe envio por aqui. Os arquivos vão para a pasta do cliente.</Mensagem>}
        {itens.map((x, n) => (
          <Bloco key={x.chave} disposicao="pilha">
            <div className="flex items-center gap-2 text-sm">
              <Icone nome="file" tamanho={16} className="shrink-0 text-texto-suave" />
              <span className="min-w-0 flex-1 truncate text-texto" title={x.arquivo.name}>
                {x.arquivo.name} <span className="tabular-nums text-texto-suave">· {tamanhoLegivel(x.arquivo.size)}</span>
              </span>
              <Botao
                variante="fantasma"
                tamanho="sm"
                icone="x"
                apenasIcone
                aria-label={`Tirar ${x.arquivo.name}`}
                disabled={enviando}
                onClick={() => {
                  definirItens((atual) => atual.filter((_, i) => i !== n));
                  definirErros({});
                }}
              />
            </div>
            {erros[`arquivos.${n}.arquivo`] && <p className="text-xs text-perigo">{erros[`arquivos.${n}.arquivo`]}</p>}
            <div className={`grid grid-cols-1 gap-3 ${opcoesSubpasta.length ? 'sm:grid-cols-2' : ''}`}>
              <Selecao
                rotulo="Tipo"
                obrigatorio
                placeholder="Escolha"
                disabled={enviando}
                valor={x.tipo}
                aoMudar={(v) => mudar(n, { tipo: v })}
                opcoes={(tipos ?? []).map((t) => ({ valor: t.id!, rotulo: t.rotulo }))}
                erro={erros[`arquivos.${n}.tipo`]}
              />
              {opcoesSubpasta.length > 0 && (
                <Selecao
                  rotulo="Pasta"
                  disabled={enviando}
                  valor={x.subpasta}
                  aoMudar={(v) => mudar(n, { subpasta: v })}
                  opcoes={[{ valor: '', rotulo: 'Pasta do cliente' }, ...opcoesSubpasta.map((s) => ({ valor: s, rotulo: s }))]}
                  erro={erros[`arquivos.${n}.subpasta`]}
                />
              )}
            </div>
          </Bloco>
        ))}
        <BotaoArquivos
          variante="secundaria"
          icone="plus"
          aceita={ACEITA}
          disabled={enviando || !tipos || itens.length >= MAX_ARQUIVOS}
          aoEscolher={adicionar}
        >
          Escolher arquivos
        </BotaoArquivos>
      </div>
    </Modal>
  );
}
