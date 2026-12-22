import { Botao, CabecalhoCartao, Cartao, CorpoCartao, useAviso, Bloco } from '../../../../design-system';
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
              Página pública, sem login, sempre com a versão publicada.
            </p>
            <Bloco como="p" suave className="truncate font-mono select-all">
              {link}
            </Bloco>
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
