import { CabecalhoPagina } from '../../../../design-system';
import { CartaoAplicativoCampo } from '../componentes/CartaoAplicativoCampo';
import { CartaoLinkBaixarApp } from '../componentes/CartaoLinkBaixarApp';

/** O aplicativo de campo: versão (atualização obrigatória) e avisos da tela inicial. */
export default function TelaAplicativo() {
  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="APP" trilha={['Início', 'Gestão', 'APP']} />
      <CartaoLinkBaixarApp />
      <CartaoAplicativoCampo />
    </div>
  );
}
