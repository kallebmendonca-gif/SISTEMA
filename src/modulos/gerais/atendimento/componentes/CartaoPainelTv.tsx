import { useState } from 'react';
import {
  Botao,
  BotaoArquivos,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  Icone,
  Modal,
  useAviso,
  Bloco,
} from '../../../../design-system';
import { linkPainel } from '../../../publico/painel/servicoPainel';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { ConfiguracaoAtendimento } from '../tipos';

/** o link da TV da base, ou os vídeos, que são de todas: cada ação vale na hora */
export function CartaoPainelTv({ parte, configuracao, aoMudar }: { parte: 'link' | 'videos'; configuracao: ConfiguracaoAtendimento; aoMudar: (c: ConfiguracaoAtendimento) => void }) {
  const { notificar } = useAviso();
  const [ocupado, definirOcupado] = useState<'video' | 'link' | null>(null);
  const [trocando, definirTrocando] = useState(false);
  const [removendo, definirRemovendo] = useState<{ id: string; rotulo: string } | null>(null);
  const { base, painel, limiteVideoBytes } = configuracao;
  const link = linkPainel(painel.token);

  async function fazer(tipo: 'video' | 'link', acao: () => Promise<void>) {
    definirOcupado(tipo);
    try {
      await acao();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível concluir' });
    }
    definirOcupado(null);
  }

  const enviar = (arquivos: File[]) =>
    fazer('video', async () => {
      const grande = arquivos.find((a) => a.size > limiteVideoBytes);
      if (grande) throw new Error(`${grande.name} passa de ${Math.floor(limiteVideoBytes / 1024 / 1024)} MB`);
      for (const a of arquivos) aoMudar(await servicoAtendimentoApi.enviarVideo(a, base));
      notificar({ tom: 'sucesso', titulo: arquivos.length > 1 ? 'Vídeos enviados' : 'Vídeo enviado' });
    });

  return (
    <Cartao>
      <CabecalhoCartao
        titulo={parte === 'link' ? 'Link da TV' : 'Vídeos'}
        acoes={
          parte === 'videos' && <BotaoArquivos variante="secundaria" tamanho="sm" icone="upload" aceita="video/mp4,video/webm" carregando={ocupado === 'video'} aoEscolher={(a) => void enviar(a)}>
            Enviar vídeo
          </BotaoArquivos>
        }
      />
      <CorpoCartao className="space-y-4">
        {parte === 'link' ? (
        <div className="flex flex-wrap items-center gap-2">
          <Bloco como="p" suave className="min-w-0 flex-1 basis-72 select-all break-all font-mono">{link}</Bloco>
          <Botao
            variante="secundaria"
            icone="copy"
            onClick={() =>
              void navigator.clipboard
                .writeText(link)
                .then(() => notificar({ tom: 'sucesso', titulo: 'Link copiado' }))
                .catch(() => notificar({ tom: 'perigo', titulo: 'Não foi possível copiar' }))
            }
          >
            Copiar
          </Botao>
          <Botao variante="secundaria" icone="external-link" onClick={() => window.open(link, '_blank', 'noopener')}>
            Abrir
          </Botao>
          <Botao variante="fantasma" icone="refresh" onClick={() => definirTrocando(true)}>
            Trocar link
          </Botao>
        </div>
        ) : painel.videos.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhum vídeo</p>
        ) : (
          <ul className="space-y-2">
            {painel.videos.map((v) => (
              <Bloco key={v.id} como="li" className="flex items-center gap-3">
                <Icone nome="video" tamanho={16} className="shrink-0 text-texto-suave" />
                <a href={v.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium underline-offset-4 hover:underline">
                  {v.rotulo}
                </a>
                <Botao variante="fantasma" tamanho="sm" icone="trash" apenasIcone aria-label={`Remover ${v.rotulo}`} disabled={ocupado !== null} onClick={() => definirRemovendo(v)} />
              </Bloco>
            ))}
          </ul>
        )}
      </CorpoCartao>

      <Modal
        aberto={trocando}
        aoFechar={() => definirTrocando(false)}
        titulo="Trocar o link da TV?"
        tamanho="sm"
        rodape={
          <Botao
            variante="perigo"
            carregando={ocupado === 'link'}
            onClick={() =>
              void fazer('link', async () => {
                const { token } = await servicoAtendimentoApi.gerarNovoLink(base);
                aoMudar({ ...configuracao, painel: { ...painel, token } });
                definirTrocando(false);
              })
            }
          >
            Trocar link
          </Botao>
        }
      >
        <p className="text-sm">A TV que está com o link atual para de atualizar.</p>
      </Modal>
      <Modal
        aberto={removendo !== null}
        aoFechar={() => definirRemovendo(null)}
        titulo="Remover o vídeo?"
        tamanho="sm"
        rodape={
          <Botao
            variante="perigo"
            carregando={ocupado === 'video'}
            onClick={() =>
              void fazer('video', async () => {
                aoMudar(await servicoAtendimentoApi.removerVideo(removendo!.id, base));
                definirRemovendo(null);
              })
            }
          >
            Remover
          </Botao>
        }
      >
        <p className="text-sm font-medium">{removendo?.rotulo}</p>
      </Modal>
    </Cartao>
  );
}
