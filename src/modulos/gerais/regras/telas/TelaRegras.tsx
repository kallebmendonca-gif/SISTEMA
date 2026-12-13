import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import { servicoRegrasApi, type ItemRegra, type ResumoVersao, type VersaoRegras } from '../servicos/servicoRegrasApi';

type Rascunho = { chave: number; titulo: string; texto: string };

let proximaChave = 1;
const paraRascunho = (itens: ItemRegra[]): Rascunho[] =>
  itens.map((i) => ({ chave: proximaChave++, titulo: i.titulo ?? '', texto: i.texto }));

export default function TelaRegras() {
  const podeEditar = usePermissao('regras:regulamento:editar');
  const { notificar } = useAviso();

  const [atual, definirAtual] = useState<VersaoRegras | null>(null);
  const [versoes, definirVersoes] = useState<ResumoVersao[]>([]);
  const [vista, definirVista] = useState<VersaoRegras | null>(null);
  const [carregado, definirCarregado] = useState(false);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [rascunho, definirRascunho] = useState<Rascunho[] | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [publicando, definirPublicando] = useState(false);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoRegrasApi.obter();
      definirAtual(r.versao);
      definirVersoes(r.versoes);
      definirVista(r.versao);
      definirCarregado(true);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  async function verVersao(numero: number) {
    if (numero === atual?.numero) return definirVista(atual);
    try {
      definirVista(await servicoRegrasApi.obterVersao(numero));
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao carregar' });
    }
  }

  async function publicar() {
    if (!rascunho) return;
    definirPublicando(true);
    try {
      const numero = await servicoRegrasApi.publicar(rascunho.map(({ titulo, texto }) => ({ titulo, texto })));
      notificar({ tom: 'sucesso', titulo: `Versão ${numero} publicada` });
      definirRascunho(null);
      definirErros({});
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao publicar' });
    } finally {
      definirPublicando(false);
    }
  }

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!carregado) return <EstadoCarregando variante="ficha" />;

  // edição: a lista inteira vira a próxima versão
  if (rascunho) {
    const mudarItem = (i: number, m: Partial<Rascunho>) => {
      definirRascunho(rascunho.map((r, n) => (n === i ? { ...r, ...m } : r)));
      definirErros((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !k.startsWith(`itens.${i}.`))));
    };
    const mover = (i: number, d: -1 | 1) => {
      const l = [...rascunho];
      [l[i], l[i + d]] = [l[i + d], l[i]];
      definirRascunho(l);
      definirErros({});
    };
    return (
      <div className="space-y-4">
        <CabecalhoPagina
          titulo="Regras"
          trilha={['Início', 'Regras', 'Editar']}
          acoes={
            <div className="flex items-center gap-2">
              <Botao
                variante="secundaria"
                disabled={publicando}
                onClick={() => {
                  definirRascunho(null);
                  definirErros({});
                }}
              >
                Cancelar
              </Botao>
              <Botao icone="check" carregando={publicando} disabled={publicando || !rascunho.length} onClick={() => void publicar()}>
                Publicar
              </Botao>
            </div>
          }
        />
        <ol className="space-y-3">
          {rascunho.map((r, i) => (
            <li key={r.chave}>
              <Cartao>
                <CorpoCartao className="flex gap-3">
                  <span className="mt-7 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-superficie-elevada text-sm font-semibold text-primaria tabular-nums">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-3">
                    <Campo
                      rotulo="Título"
                      caixa="livre"
                      maxCaracteres={120}
                      disabled={publicando}
                      valor={r.titulo}
                      aoMudar={(v) => mudarItem(i, { titulo: v })}
                      erro={erros[`itens.${i}.titulo`]}
                    />
                    <AreaTexto
                      rotulo="Regra"
                      obrigatorio
                      caixa="livre"
                      linhas={3}
                      maxCaracteres={3000}
                      disabled={publicando}
                      valor={r.texto}
                      aoMudar={(v) => mudarItem(i, { texto: v })}
                      erro={erros[`itens.${i}.texto`]}
                    />
                  </div>
                  <div className="mt-6 flex shrink-0 flex-col gap-1">
                    <Botao variante="fantasma" tamanho="sm" apenasIcone icone="chevron-up" aria-label="Subir"
                      disabled={publicando || i === 0} onClick={() => mover(i, -1)} />
                    <Botao variante="fantasma" tamanho="sm" apenasIcone icone="chevron-down" aria-label="Descer"
                      disabled={publicando || i === rascunho.length - 1} onClick={() => mover(i, 1)} />
                    <Botao variante="fantasma" tamanho="sm" apenasIcone icone="trash" aria-label="Remover"
                      disabled={publicando} onClick={() => {
                        definirRascunho(rascunho.filter((_, n) => n !== i));
                        definirErros({});
                      }} />
                  </div>
                </CorpoCartao>
              </Cartao>
            </li>
          ))}
        </ol>
        <Botao
          variante="secundaria"
          icone="plus"
          disabled={publicando}
          onClick={() => definirRascunho([...rascunho, { chave: proximaChave++, titulo: '', texto: '' }])}
        >
          Adicionar regra
        </Botao>
      </div>
    );
  }

  const antiga = vista && atual && vista.numero !== atual.numero;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Regras"
        acoes={
          <div className="flex items-center gap-2">
            {versoes.length > 1 && vista && (
              <Selecao
                aria-label="Versão"
                valor={String(vista.numero)}
                aoMudar={(v) => void verVersao(Number(v))}
                opcoes={versoes.map((v) => ({
                  valor: String(v.numero),
                  rotulo: `Versão ${v.numero}${v.numero === atual?.numero ? ' · atual' : ''}`,
                }))}
              />
            )}
            {podeEditar && atual && (
              <Botao icone="edit" onClick={() => definirRascunho(paraRascunho(atual.itens))}>
                Editar
              </Botao>
            )}
          </div>
        }
      />

      {!vista ? (
        <EstadoVazio
          icone="book-open"
          titulo="Nenhuma regra publicada"
          acao={
            podeEditar ? (
              <Botao icone="plus" onClick={() => definirRascunho([{ chave: proximaChave++, titulo: '', texto: '' }])}>
                Escrever regras
              </Botao>
            ) : undefined
          }
        />
      ) : (
        <Cartao>
          <CorpoCartao className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-texto-suave">
              <Selo tom={antiga ? 'alerta' : 'neutro'} semIcone>
                Versão {vista.numero}
                {antiga ? ' · anterior' : ''}
              </Selo>
              <span className="tabular-nums">
                {formatarDataHoraBr(vista.publicadoEm)}
                {vista.publicadoPor ? ` · ${vista.publicadoPor}` : ''}
              </span>
            </div>
            <ol className="divide-y divide-borda">
              {vista.itens.map((r, i) => (
                <li key={i} className="flex gap-4 py-3 text-sm leading-relaxed">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-superficie-elevada font-semibold text-primaria tabular-nums">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    {r.titulo && <p className="font-medium text-texto">{r.titulo}</p>}
                    <p className="whitespace-pre-line text-texto">{r.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </CorpoCartao>
        </Cartao>
      )}
    </div>
  );
}
