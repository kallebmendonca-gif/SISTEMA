import { Botao, CabecalhoPagina } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { AbaFolhas } from '../componentes/AbaFolhas';
import { AbaPessoasDp } from '../componentes/AbaPessoasDp';

const ABAS = {
  folhas: 'Folha de pagamento',
  pessoas: 'Férias e afastamentos',
} as const;
type AbaDp = keyof typeof ABAS;

export default function TelaDp() {
  const { irPara, buscaAtual } = useNavegacao();
  const podeEditar = usePermissao('dp:folha:editar');
  const podeConfigurar = usePermissao('dp:config:editar');
  const daUrl = new URLSearchParams(buscaAtual).get('aba');
  const aba: AbaDp = daUrl && daUrl in ABAS ? (daUrl as AbaDp) : 'folhas';

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo={ABAS[aba]}
        trilha={['Início', 'Administrativo', 'Departamento Pessoal', ABAS[aba]]}
        acoes={
          podeConfigurar ? (
            <Botao
              variante="secundaria"
              icone="settings"
              apenasIcone
              aria-label="Configuração"
              title="Configuração"
              onClick={() => irPara('/dp/configuracao')}
            />
          ) : undefined
        }
      />
      {aba === 'folhas' ? <AbaFolhas podeEditar={podeEditar} /> : <AbaPessoasDp podeEditar={podeEditar} />}
    </div>
  );
}
