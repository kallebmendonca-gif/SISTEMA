import { Botao, CabecalhoCartao, Cartao, CorpoCartao, useAviso } from '../../../../design-system';
import { QrCodeLink } from '../../../publico/baixar-app/QrCodeLink';
import { linkBaixarApp } from '../../../publico/baixar-app/servicoBaixarApp';

/** O link fixo da página pública para baixar o aplicativo: sempre leva à versão publicada. */
export function CartaoLinkBaixarApp() {
  const { notificar } = useAviso();
  const link = linkBaixarApp();

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      notificar({ tom: 'sucesso', titulo: 'Link copiado' });
    } catch {
      notificar({
        tom: 'perigo',
        titulo: 'Não foi possível copiar. Selecione o link e copie.',
      });
    }
  }

  return (
    <Cartao>
      <CabecalhoCartao titulo="Link para baixar" />
      <CorpoCartao>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <QrCodeLink link={link} tamanho={136} />
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-sm text-texto-suave">
              Página pública, sem login: mande por WhatsApp ou mostre o QR code. Ela sempre oferece o APK da
              versão publicada abaixo e explica como instalar.
            </p>
            <p className="rounded-padrao border border-borda bg-superficie-elevada px-3 py-2 font-mono text-sm break-all select-all">
              {link}
            </p>
            <div className="flex flex-wrap gap-2">
              <Botao variante="primaria" tamanho="sm" icone="copy" onClick={() => void copiar()}>
                Copiar link
              </Botao>
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="external-link"
                onClick={() => window.open(link, '_blank', 'noopener')}
              >
                Abrir a página
              </Botao>
            </div>
          </div>
        </div>
      </CorpoCartao>
    </Cartao>
  );
}
