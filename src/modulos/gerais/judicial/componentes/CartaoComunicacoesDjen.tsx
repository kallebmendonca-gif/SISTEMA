import { useCallback, useEffect, useState } from 'react';
import {
  Botao,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  formatarDataBr,
  Modal,
  useAviso,
  Bloco,
  BotaoLink,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { ComunicacaoDjen } from '../tipos';

const formatarCnj = (n: string) =>
  n.length === 20 ? `${n.slice(0, 7)}-${n.slice(7, 9)}.${n.slice(9, 13)}.${n.slice(13, 14)}.${n.slice(14, 16)}.${n.slice(16)}` : n;

/** As comunicações do Diário de Justiça Eletrônico Nacional que não casaram com nenhum processo. */
export function CartaoComunicacoesDjen() {
  const { notificar } = useAviso();
  const [itens, definirItens] = useState<ComunicacaoDjen[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [podeTratar, definirPodeTratar] = useState(false);
  const [vincular, definirVincular] = useState<ComunicacaoDjen | null>(null);
  const [numero, definirNumero] = useState('');
  const [erroNumero, definirErroNumero] = useState<string | undefined>();
  const [ocupado, definirOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const r = await servicoJudicialApi.listarComunicacoes();
      definirItens(r.comunicacoes);
      definirPodeTratar(r.podeTratar);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function tratar(id: string, acao: () => Promise<void>, mensagem: string) {
    definirOcupado(id);
    try {
      await acao();
      definirItens((x) => (x ?? []).filter((c) => c.id !== id));
      notificar({ tom: 'sucesso', titulo: mensagem });
      definirVincular(null);
    } catch (e) {
      if (e instanceof ErroApi && e.campos?.numero) definirErroNumero(e.campos.numero);
      else notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirOcupado(null);
    }
  }

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!itens) return <EstadoCarregando variante="linhas" quantidade={4} />;
  if (!itens.length) return <EstadoVazio icone="check-circle" titulo="Nenhuma publicação sem processo" />;
  return (
    <>
      <Cartao>
        <CorpoCartao>
          <ul className="space-y-2">
            {itens.map((c) => (
              <Bloco key={c.id} como="li" disposicao="pilha">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-texto">
                      {[c.tipo, c.orgao ?? c.tribunal].filter(Boolean).join(' · ')}
                    </p>
                    <p className="text-xs tabular-nums text-texto-suave">
                      {formatarDataBr(c.data)} · OAB {c.oab}
                      {c.numero ? ` · ${formatarCnj(c.numero)}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.link && (
                      <BotaoLink href={c.link} variante="secundaria" tamanho="sm" externo icone="external-link">Abrir</BotaoLink>
                    )}
                    {podeTratar && (
                      <>
                        <Botao
                          variante="secundaria"
                          tamanho="sm"
                          icone="link"
                          onClick={() => {
                            definirNumero(c.numero ? formatarCnj(c.numero) : '');
                            definirErroNumero(undefined);
                            definirVincular(c);
                          }}
                        >
                          Vincular
                        </Botao>
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          carregando={ocupado === c.id}
                          onClick={() => void tratar(c.id, () => servicoJudicialApi.descartarComunicacao(c.id), 'Publicação descartada')}
                        >
                          Descartar
                        </Botao>
                      </>
                    )}
                  </div>
                </div>
                {c.texto && <p className="line-clamp-3 whitespace-pre-line text-sm text-texto-suave">{c.texto}</p>}
              </Bloco>
            ))}
          </ul>
        </CorpoCartao>
      </Cartao>

      <Modal
        aberto={Boolean(vincular)}
        aoFechar={() => definirVincular(null)}
        titulo="Vincular ao processo"
        tamanho="sm"
        rodape={
          <>
            <Botao variante="secundaria" onClick={() => definirVincular(null)}>
              Cancelar
            </Botao>
            <Botao
              carregando={Boolean(vincular && ocupado === vincular.id)}
              onClick={() =>
                vincular &&
                void tratar(vincular.id, () => servicoJudicialApi.vincularComunicacao(vincular.id, numero), 'Publicação vinculada')
              }
            >
              Vincular
            </Botao>
          </>
        }
      >
        <Campo
          rotulo="Número do processo"
          caixa="livre"
          inputMode="numeric"
          maxCaracteres={25}
          valor={numero}
          aoMudar={(v) => {
            definirNumero(v);
            definirErroNumero(undefined);
          }}
          erro={erroNumero}
        />
      </Modal>
    </>
  );
}
